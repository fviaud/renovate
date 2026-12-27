package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func ptr[T any](v T) *T { return &v }

func TestValidate(t *testing.T) {
	valid := productInput{Name: "Lampe", Price: ptr(19.99), Stock: ptr(int64(3))}

	t.Run("saisie valide", func(t *testing.T) {
		in := valid
		in.Name = "  Lampe  "
		in.Description = ptr("  ")
		in.Price = ptr(19.999)
		p, errs := in.validate()
		if len(errs) != 0 {
			t.Fatalf("erreurs inattendues : %v", errs)
		}
		if p.Name != "Lampe" {
			t.Errorf("nom non nettoyé : %q", p.Name)
		}
		if p.Description != nil {
			t.Errorf("une description vide doit devenir nulle, obtenu %q", *p.Description)
		}
		if p.Price != 20 {
			t.Errorf("prix non arrondi au centime : %v", p.Price)
		}
	})

	cases := []struct {
		name  string
		edit  func(*productInput)
		field string
	}{
		{"nom vide", func(in *productInput) { in.Name = "   " }, "name"},
		{"nom trop long", func(in *productInput) { in.Name = strings.Repeat("é", 201) }, "name"},
		{"description trop longue", func(in *productInput) { in.Description = ptr(strings.Repeat("a", 2001)) }, "description"},
		{"prix absent", func(in *productInput) { in.Price = nil }, "price"},
		{"prix négatif", func(in *productInput) { in.Price = ptr(-1.0) }, "price"},
		{"prix trop grand", func(in *productInput) { in.Price = ptr(100_000_000.0) }, "price"},
		{"stock absent", func(in *productInput) { in.Stock = nil }, "stock"},
		{"stock négatif", func(in *productInput) { in.Stock = ptr(int64(-2)) }, "stock"},
		{"catégorie invalide", func(in *productInput) { in.CategoryID = ptr(int64(0)) }, "category_id"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			in := valid
			c.edit(&in)
			_, errs := in.validate()
			if _, ok := errs[c.field]; !ok || len(errs) != 1 {
				t.Errorf("attendu une seule erreur sur %q, obtenu %v", c.field, errs)
			}
		})
	}
}

// Ces cas s'arrêtent avant tout accès à la base : db peut rester nil.
func TestCreateProductRejects(t *testing.T) {
	body := `{"name":"Lampe","price":19.99,"stock":3}`
	cases := []struct {
		name   string
		apiKey string
		auth   string
		body   string
		status int
	}{
		{"écriture désactivée sans API_KEY", "", "Bearer x", body, http.StatusServiceUnavailable},
		{"sans en-tête Authorization", "secret", "", body, http.StatusUnauthorized},
		{"mauvaise clé", "secret", "Bearer autre", body, http.StatusUnauthorized},
		{"schéma autre que Bearer", "secret", "Basic secret", body, http.StatusUnauthorized},
		{"JSON invalide", "secret", "Bearer secret", `{"name":`, http.StatusBadRequest},
		{"champ inconnu", "secret", "Bearer secret", `{"name":"Lampe","price":1,"stock":1,"admin":true}`, http.StatusBadRequest},
		{"données invalides", "secret", "Bearer secret", `{"name":"","price":-1,"stock":3}`, http.StatusBadRequest},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s := &server{apiKey: c.apiKey}
			req := httptest.NewRequest(http.MethodPost, "/products", strings.NewReader(c.body))
			if c.auth != "" {
				req.Header.Set("Authorization", c.auth)
			}
			rec := httptest.NewRecorder()
			s.createProduct(rec, req)
			if rec.Code != c.status {
				t.Fatalf("statut %d, attendu %d (%s)", rec.Code, c.status, rec.Body.String())
			}
		})
	}

	t.Run("erreurs par champ renvoyées", func(t *testing.T) {
		s := &server{apiKey: "secret"}
		req := httptest.NewRequest(http.MethodPost, "/products",
			strings.NewReader(`{"name":"","price":-1,"stock":3}`))
		req.Header.Set("Authorization", "Bearer secret")
		rec := httptest.NewRecorder()
		s.createProduct(rec, req)
		var resp struct {
			Fields map[string]string `json:"fields"`
		}
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatal(err)
		}
		if resp.Fields["name"] == "" || resp.Fields["price"] == "" {
			t.Errorf("erreurs name et price attendues, obtenu %v", resp.Fields)
		}
	})
}

// Modification et suppression : rejets avant tout accès à la base (db nil).
func TestUpdateDeleteProductRejects(t *testing.T) {
	valid := `{"name":"Lampe","price":19.99,"stock":3}`
	cases := []struct {
		name   string
		method string
		path   string
		auth   string
		body   string
		status int
	}{
		{"modification sans clé", "PUT", "/products/1", "", valid, 401},
		{"modification id invalide", "PUT", "/products/abc", "Bearer k", valid, 400},
		{"modification données invalides", "PUT", "/products/1", "Bearer k", `{"name":"","price":1,"stock":1}`, 400},
		{"modification champ inconnu", "PUT", "/products/1", "Bearer k", `{"name":"A","price":1,"stock":1,"id":9}`, 400},
		{"suppression mauvaise clé", "DELETE", "/products/1", "Bearer z", "", 401},
		{"suppression id nul", "DELETE", "/products/0", "Bearer k", "", 400},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s := &server{apiKey: "k"}
			mux := http.NewServeMux()
			mux.HandleFunc("PUT /products/{id}", s.updateProduct)
			mux.HandleFunc("DELETE /products/{id}", s.deleteProduct)
			req := httptest.NewRequest(c.method, c.path, strings.NewReader(c.body))
			if c.auth != "" {
				req.Header.Set("Authorization", c.auth)
			}
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, req)
			if rec.Code != c.status {
				t.Fatalf("statut %d, attendu %d (%s)", rec.Code, c.status, rec.Body.String())
			}
		})
	}
}
