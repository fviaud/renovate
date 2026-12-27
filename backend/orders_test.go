package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestOrderValidate(t *testing.T) {
	one, two := int64(1), int64(2)
	q := func(n int) *int { return &n }
	type line = struct {
		ProductID *int64 `json:"product_id"`
		Quantity  *int   `json:"quantity"`
	}

	// Quantités d'un même produit regroupées, produits triés par id.
	in := orderInput{CustomerID: &one, Lines: []line{{&two, q(1)}, {&one, q(2)}, {&two, q(3)}}}
	c, items, errs := in.validate()
	if len(errs) != 0 || c != 1 || len(items) != 2 ||
		items[0] != (orderItem{1, 2}) || items[1] != (orderItem{2, 4}) {
		t.Fatalf("obtenu client=%d items=%v errs=%v", c, items, errs)
	}

	cases := map[string]struct {
		in    orderInput
		field string
	}{
		"sans client":      {orderInput{Lines: []line{{&one, q(1)}}}, "customer_id"},
		"sans ligne":       {orderInput{CustomerID: &one}, "lines"},
		"quantité nulle":   {orderInput{CustomerID: &one, Lines: []line{{&one, q(0)}}}, "lines"},
		"quantité énorme":  {orderInput{CustomerID: &one, Lines: []line{{&one, q(maxQuantity + 1)}}}, "lines"},
		"cumul trop grand": {orderInput{CustomerID: &one, Lines: []line{{&one, q(maxQuantity)}, {&one, q(1)}}}, "lines"},
		"produit manquant": {orderInput{CustomerID: &one, Lines: []line{{nil, q(1)}}}, "lines"},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			if _, _, errs := c.in.validate(); errs[c.field] == "" {
				t.Fatalf("erreur attendue sur %s, obtenu %v", c.field, errs)
			}
		})
	}
}

// Rejets avant tout accès à la base (db nil) : clé, identifiant, corps.
func TestOrderRoutesReject(t *testing.T) {
	cases := []struct {
		name, method, path, auth, body string
		status                         int
	}{
		{"clients sans clé", "GET", "/customers", "", "", 401},
		{"commandes sans clé", "GET", "/orders", "", "", 401},
		{"création mauvaise clé", "POST", "/orders", "Bearer z", `{}`, 401},
		{"création vide", "POST", "/orders", "Bearer k", `{}`, 400},
		{"création champ inconnu", "POST", "/orders", "Bearer k", `{"customer_id":1,"x":1}`, 400},
		{"annulation id invalide", "POST", "/orders/abc/cancel", "Bearer k", "", 400},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s := &server{apiKey: "k"}
			mux := http.NewServeMux()
			mux.HandleFunc("GET /customers", s.listCustomers)
			mux.HandleFunc("GET /orders", s.listOrders)
			mux.HandleFunc("POST /orders", s.createOrder)
			mux.HandleFunc("POST /orders/{id}/cancel", s.cancelOrder)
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
