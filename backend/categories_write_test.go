package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCategoryValidate(t *testing.T) {
	name, desc, errs := categoryInput{Name: "  Jardin  ", Description: ptr("  ")}.validate()
	if len(errs) != 0 || name != "Jardin" || desc != nil {
		t.Fatalf("saisie valide mal nettoyée : %q %v %v", name, desc, errs)
	}

	cases := []struct {
		name  string
		in    categoryInput
		field string
	}{
		{"nom vide", categoryInput{Name: " "}, "name"},
		{"nom trop long", categoryInput{Name: strings.Repeat("é", 101)}, "name"},
		{"description trop longue", categoryInput{Name: "Jardin", Description: ptr(strings.Repeat("a", 1001))}, "description"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, _, errs := c.in.validate()
			if _, ok := errs[c.field]; !ok || len(errs) != 1 {
				t.Errorf("attendu une seule erreur sur %q, obtenu %v", c.field, errs)
			}
		})
	}
}

// Ces cas s'arrêtent avant tout accès à la base : db peut rester nil.
func TestCategoryWriteRejects(t *testing.T) {
	body := `{"name":"Jardin"}`
	cases := []struct {
		name    string
		method  string
		path    string
		apiKey  string
		auth    string
		body    string
		status  int
		handler func(*server) http.HandlerFunc
	}{
		{"création sans API_KEY", "POST", "/categories", "", "Bearer x", body, 503, func(s *server) http.HandlerFunc { return s.createCategory }},
		{"création sans clé", "POST", "/categories", "k", "", body, 401, func(s *server) http.HandlerFunc { return s.createCategory }},
		{"création nom vide", "POST", "/categories", "k", "Bearer k", `{"name":""}`, 400, func(s *server) http.HandlerFunc { return s.createCategory }},
		{"création champ inconnu", "POST", "/categories", "k", "Bearer k", `{"name":"A","x":1}`, 400, func(s *server) http.HandlerFunc { return s.createCategory }},
		{"modification mauvaise clé", "PUT", "/categories/1", "k", "Bearer z", body, 401, func(s *server) http.HandlerFunc { return s.updateCategory }},
		{"modification id invalide", "PUT", "/categories/abc", "k", "Bearer k", body, 400, func(s *server) http.HandlerFunc { return s.updateCategory }},
		{"suppression sans clé", "DELETE", "/categories/1", "k", "", "", 401, func(s *server) http.HandlerFunc { return s.deleteCategory }},
		{"suppression id négatif", "DELETE", "/categories/-3", "k", "Bearer k", "", 400, func(s *server) http.HandlerFunc { return s.deleteCategory }},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s := &server{apiKey: c.apiKey}
			// Un vrai ServeMux, pour que r.PathValue("id") soit renseigné.
			mux := http.NewServeMux()
			mux.HandleFunc(c.method+" /categories", c.handler(s))
			mux.HandleFunc(c.method+" /categories/{id}", c.handler(s))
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
