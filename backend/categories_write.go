// Gestion des catégories : POST, PUT et DELETE /categories.
//
// Comme pour les produits, l'écriture exige la clé API_KEY (voir
// authorizeWrite dans products_write.go).
package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const (
	maxCategoryNameLen        = 100
	maxCategoryDescriptionLen = 1000
)

// categoryInput est le corps JSON de POST et PUT /categories.
type categoryInput struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
}

// validate nettoie et vérifie la saisie ; les erreurs sont indexées par champ JSON.
func (in categoryInput) validate() (name string, description *string, errs map[string]string) {
	errs = map[string]string{}

	name = strings.TrimSpace(in.Name)
	switch {
	case name == "":
		errs["name"] = "Le nom est obligatoire."
	case utf8.RuneCountInString(name) > maxCategoryNameLen:
		errs["name"] = "Le nom ne doit pas dépasser 100 caractères."
	}

	if in.Description != nil {
		if d := strings.TrimSpace(*in.Description); d != "" {
			if utf8.RuneCountInString(d) > maxCategoryDescriptionLen {
				errs["description"] = "La description ne doit pas dépasser 1000 caractères."
			}
			description = &d
		}
	}
	return name, description, errs
}

// decodeCategory lit et valide le corps d'une requête ; elle écrit la réponse
// d'erreur et renvoie ok=false si le corps est invalide.
func decodeCategory(w http.ResponseWriter, r *http.Request) (name string, description *string, ok bool) {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	var in categoryInput
	if err := dec.Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "corps JSON invalide"})
		return "", nil, false
	}
	name, description, errs := in.validate()
	if len(errs) > 0 {
		invalid(w, errs)
		return "", nil, false
	}
	return name, description, true
}

// categoryID lit l'identifiant de l'URL ; elle répond 400 s'il est invalide.
func categoryID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "id invalide"})
		return 0, false
	}
	return id, true
}

// isUniqueViolation indique une violation de contrainte d'unicité (nom déjà pris).
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func duplicateName(w http.ResponseWriter) {
	writeJSON(w, http.StatusConflict, map[string]any{
		"error":  "nom déjà utilisé",
		"fields": map[string]string{"name": "Une catégorie porte déjà ce nom."},
	})
}

func scanCategory(row pgx.Row) (Category, error) {
	var c Category
	err := row.Scan(&c.ID, &c.Name, &c.Description, &c.CreatedAt)
	return c, err
}

// createCategory ajoute une catégorie (201).
func (s *server) createCategory(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	name, description, ok := decodeCategory(w, r)
	if !ok {
		return
	}
	c, err := scanCategory(s.db.QueryRow(r.Context(),
		`insert into public.category (name, description) values ($1, $2)
		 returning id, name, description, created_at`, name, description))
	if isUniqueViolation(err) {
		duplicateName(w)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	w.Header().Set("Location", "/categories/"+strconv.FormatInt(c.ID, 10))
	writeJSON(w, http.StatusCreated, c)
}

// updateCategory renomme une catégorie ou change sa description (200).
func (s *server) updateCategory(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	id, ok := categoryID(w, r)
	if !ok {
		return
	}
	name, description, ok := decodeCategory(w, r)
	if !ok {
		return
	}
	c, err := scanCategory(s.db.QueryRow(r.Context(),
		`update public.category set name = $2, description = $3 where id = $1
		 returning id, name, description, created_at`, id, name, description))
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "catégorie introuvable"})
	case isUniqueViolation(err):
		duplicateName(w)
	case err != nil:
		serverError(w, err)
	default:
		writeJSON(w, http.StatusOK, c)
	}
}

// deleteCategory supprime une catégorie (204). Ses produits ne sont pas
// supprimés : la clé étrangère (on delete set null) les laisse sans catégorie.
func (s *server) deleteCategory(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	id, ok := categoryID(w, r)
	if !ok {
		return
	}
	tag, err := s.db.Exec(r.Context(), `delete from public.category where id = $1`, id)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "catégorie introuvable"})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
