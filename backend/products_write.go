// Écriture dans le catalogue : POST /products.
//
// L'écriture est protégée par une clé partagée (variable API_KEY) que le
// client envoie dans l'en-tête « Authorization: Bearer <clé> ». Sans API_KEY,
// l'écriture est désactivée ; la lecture (GET) reste publique.
package main

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const (
	maxNameLen        = 200
	maxDescriptionLen = 2000
	// price est un numeric(10,2) : au plus 8 chiffres avant la virgule.
	maxPrice = 99_999_999.99
	maxStock = math.MaxInt32
	// Taille maximale du corps JSON d'une requête d'écriture.
	maxBodyBytes = 64 << 10
)

// productInput est le corps JSON de POST /products. Les pointeurs distinguent
// un champ absent d'une valeur nulle ou zéro.
type productInput struct {
	Name        string   `json:"name"`
	Description *string  `json:"description"`
	Price       *float64 `json:"price"`
	Stock       *int64   `json:"stock"`
	CategoryID  *int64   `json:"category_id"`
}

// newProduct est un produit validé, prêt à être inséré.
type newProduct struct {
	Name        string
	Description *string
	Price       float64
	Stock       int64
	CategoryID  *int64
}

// validate nettoie et vérifie la saisie. Elle renvoie les erreurs par champ
// (clé = nom du champ JSON), vides si la saisie est valide.
func (in productInput) validate() (newProduct, map[string]string) {
	errs := map[string]string{}
	p := newProduct{CategoryID: in.CategoryID}

	p.Name = strings.TrimSpace(in.Name)
	switch {
	case p.Name == "":
		errs["name"] = "Le nom est obligatoire."
	case utf8.RuneCountInString(p.Name) > maxNameLen:
		errs["name"] = "Le nom ne doit pas dépasser 200 caractères."
	}

	if in.Description != nil {
		if d := strings.TrimSpace(*in.Description); d != "" {
			if utf8.RuneCountInString(d) > maxDescriptionLen {
				errs["description"] = "La description ne doit pas dépasser 2000 caractères."
			}
			p.Description = &d
		}
	}

	switch {
	case in.Price == nil:
		errs["price"] = "Le prix est obligatoire."
	case math.IsNaN(*in.Price) || *in.Price < 0:
		errs["price"] = "Le prix doit être positif ou nul."
	case *in.Price > maxPrice:
		errs["price"] = "Le prix ne doit pas dépasser 99 999 999,99 €."
	default:
		// Arrondi au centime, comme la colonne numeric(10,2).
		p.Price = math.Round(*in.Price*100) / 100
	}

	switch {
	case in.Stock == nil:
		errs["stock"] = "Le stock est obligatoire."
	case *in.Stock < 0:
		errs["stock"] = "Le stock doit être positif ou nul."
	case *in.Stock > maxStock:
		errs["stock"] = "Le stock est trop grand."
	default:
		p.Stock = *in.Stock
	}

	if in.CategoryID != nil && *in.CategoryID <= 0 {
		errs["category_id"] = "Catégorie invalide."
	}

	return p, errs
}

// authorizeWrite vérifie la clé d'écriture. Elle écrit la réponse d'erreur
// et renvoie false si la requête n'est pas autorisée.
func (s *server) authorizeWrite(w http.ResponseWriter, r *http.Request) bool {
	if s.apiKey == "" {
		writeJSON(w, http.StatusServiceUnavailable,
			map[string]string{"error": "écriture désactivée : API_KEY n'est pas configurée"})
		return false
	}
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	// Comparaison à temps constant : ne révèle pas la clé par le temps de réponse.
	if !ok || subtle.ConstantTimeCompare([]byte(token), []byte(s.apiKey)) != 1 {
		w.Header().Set("WWW-Authenticate", "Bearer")
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "clé d'API manquante ou invalide"})
		return false
	}
	return true
}

// invalid répond 400 avec les erreurs par champ.
func invalid(w http.ResponseWriter, fields map[string]string) {
	writeJSON(w, http.StatusBadRequest, map[string]any{"error": "données invalides", "fields": fields})
}

// createProduct ajoute un produit et le renvoie (201), avec le nom de sa catégorie.
func (s *server) createProduct(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	var in productInput
	if err := dec.Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "corps JSON invalide"})
		return
	}

	p, errs := in.validate()
	if len(errs) > 0 {
		invalid(w, errs)
		return
	}

	var id int64
	err := s.db.QueryRow(r.Context(),
		`insert into public.product (name, description, price, stock, category_id)
		 values ($1, $2, $3, $4, $5) returning id`,
		p.Name, p.Description, p.Price, p.Stock, p.CategoryID).Scan(&id)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" { // violation de clé étrangère
			invalid(w, map[string]string{"category_id": "Cette catégorie n'existe pas."})
			return
		}
		serverError(w, err)
		return
	}

	rows, err := s.db.Query(r.Context(), productSelect+` where p.id = $1`, id)
	if err != nil {
		serverError(w, err)
		return
	}
	product, err := pgx.CollectExactlyOneRow(rows, scanProduct)
	if err != nil {
		serverError(w, err)
		return
	}
	w.Header().Set("Location", "/products/"+strconv.FormatInt(product.ID, 10))
	writeJSON(w, http.StatusCreated, product)
}
