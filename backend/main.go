// API HTTP qui expose le catalogue (tables category et product) de la base
// Postgres du projet Supabase : lecture publique ; ajout de produits et gestion
// des catégories protégés par la clé API_KEY (products_write.go, categories_write.go).
package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Category struct {
	ID          int64     `json:"id"`
	Name        string    `json:"name"`
	Description *string   `json:"description"`
	CreatedAt   time.Time `json:"created_at"`
}

type Product struct {
	ID           int64     `json:"id"`
	Name         string    `json:"name"`
	Description  *string   `json:"description"`
	Price        float64   `json:"price"`
	Stock        int       `json:"stock"`
	CategoryID   *int64    `json:"category_id"`
	CategoryName *string   `json:"category_name"`
	CreatedAt    time.Time `json:"created_at"`
}

const productSelect = `
	select p.id, p.name, p.description, p.price::float8, p.stock,
	       p.category_id, c.name, p.created_at
	from public.product p
	left join public.category c on c.id = p.category_id`

type server struct {
	db *pgxpool.Pool
	// apiKey protège l'écriture (POST) ; vide, l'écriture est désactivée.
	apiKey string
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	// "backend healthcheck" : utilisé par le HEALTHCHECK de l'image Docker,
	// qui (image distroless) ne contient ni curl ni wget.
	if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
		os.Exit(healthcheck(port))
	}

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Fatal("DATABASE_URL n'est pas défini (voir .env.example)")
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := connect(ctx, dsn)
	if err != nil {
		log.Fatalf("connexion à la base impossible : %v", err)
	}
	defer db.Close()
	log.Println("connecté à la base Supabase")

	s := &server{db: db, apiKey: os.Getenv("API_KEY")}
	if s.apiKey == "" {
		log.Println("API_KEY non défini : écriture (POST /products) désactivée")
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", s.health)
	mux.HandleFunc("GET /categories", s.listCategories)
	mux.HandleFunc("GET /products", s.listProducts)
	mux.HandleFunc("GET /products/{id}", s.getProduct)
	mux.HandleFunc("POST /products", s.createProduct)
	mux.HandleFunc("PUT /products/{id}", s.updateProduct)
	mux.HandleFunc("DELETE /products/{id}", s.deleteProduct)
	mux.HandleFunc("POST /categories", s.createCategory)
	mux.HandleFunc("PUT /categories/{id}", s.updateCategory)
	mux.HandleFunc("DELETE /categories/{id}", s.deleteCategory)
	mux.HandleFunc("GET /customers", s.listCustomers)
	mux.HandleFunc("GET /orders", s.listOrders)
	mux.HandleFunc("POST /orders", s.createOrder)
	mux.HandleFunc("POST /orders/{id}/cancel", s.cancelOrder)

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           logRequests(mux),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		log.Printf("API à l'écoute sur http://localhost:%s", port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("serveur HTTP : %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("arrêt en cours…")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("arrêt du serveur : %v", err)
	}
}

// healthcheck interroge /health sur l'API locale : 0 si elle répond 200, 1 sinon.
func healthcheck(port string) int {
	client := http.Client{Timeout: 3 * time.Second}
	resp, err := client.Get("http://127.0.0.1:" + port + "/health")
	if err != nil {
		log.Print(err)
		return 1
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		log.Printf("statut %d", resp.StatusCode)
		return 1
	}
	return 0
}

// connect ouvre un pool de connexions et vérifie que la base répond.
func connect(ctx context.Context, dsn string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, err
	}
	// Pas de requêtes préparées nommées : compatible avec le pooler Supabase
	// en mode transaction (port 6543) comme en mode session (port 5432).
	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.MaxConns = 5

	pingCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	db, err := pgxpool.NewWithConfig(pingCtx, cfg)
	if err != nil {
		return nil, err
	}
	if err := db.Ping(pingCtx); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

func (s *server) health(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if err := s.db.Ping(ctx); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "ko", "database": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *server) listCategories(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(),
		`select id, name, description, created_at from public.category order by name`)
	if err != nil {
		serverError(w, err)
		return
	}
	categories, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Category, error) {
		var c Category
		err := row.Scan(&c.ID, &c.Name, &c.Description, &c.CreatedAt)
		return c, err
	})
	if err != nil {
		serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, categories)
}

// listProducts renvoie tous les produits, ou ceux d'une catégorie avec ?category_id=.
func (s *server) listProducts(w http.ResponseWriter, r *http.Request) {
	query := productSelect
	var args []any
	if v := r.URL.Query().Get("category_id"); v != "" {
		id, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "category_id invalide"})
			return
		}
		query += ` where p.category_id = $1`
		args = append(args, id)
	}
	query += ` order by p.id`

	rows, err := s.db.Query(r.Context(), query, args...)
	if err != nil {
		serverError(w, err)
		return
	}
	products, err := pgx.CollectRows(rows, scanProduct)
	if err != nil {
		serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, products)
}

func (s *server) getProduct(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "id invalide"})
		return
	}
	rows, err := s.db.Query(r.Context(), productSelect+` where p.id = $1`, id)
	if err != nil {
		serverError(w, err)
		return
	}
	product, err := pgx.CollectExactlyOneRow(rows, scanProduct)
	if errors.Is(err, pgx.ErrNoRows) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "produit introuvable"})
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, product)
}

func scanProduct(row pgx.CollectableRow) (Product, error) {
	var p Product
	err := row.Scan(&p.ID, &p.Name, &p.Description, &p.Price, &p.Stock,
		&p.CategoryID, &p.CategoryName, &p.CreatedAt)
	return p, err
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("encodage JSON : %v", err)
	}
}

func serverError(w http.ResponseWriter, err error) {
	log.Printf("erreur : %v", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "erreur interne"})
}

func logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		log.Printf("%s %s (%s)", r.Method, r.URL.Path, time.Since(start).Round(time.Millisecond))
	})
}
