// Clients et commandes : GET /customers, GET /orders, POST /orders et
// POST /orders/{id}/cancel. Données personnelles : toutes ces routes, lecture
// comprise, demandent la clé API_KEY (contrairement au catalogue, public).

package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"sort"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

type Customer struct {
	ID        int64     `json:"id"`
	FirstName string    `json:"first_name"`
	LastName  string    `json:"last_name"`
	Email     string    `json:"email"`
	Phone     *string   `json:"phone"`
	City      *string   `json:"city"`
	Company   *string   `json:"company"`
	CreatedAt time.Time `json:"created_at"`
}

type OrderLine struct {
	ProductID   *int64  `json:"product_id"` // null si le produit a été supprimé depuis
	ProductName string  `json:"product_name"`
	UnitPrice   float64 `json:"unit_price"`
	Quantity    int     `json:"quantity"`
}

type Order struct {
	ID           int64       `json:"id"`
	CustomerID   int64       `json:"customer_id"`
	CustomerName string      `json:"customer_name"`
	Status       string      `json:"status"` // validee ou annulee
	Total        float64     `json:"total"`
	CreatedAt    time.Time   `json:"created_at"`
	Lines        []OrderLine `json:"lines"`
}

const maxQuantity = 10_000
const maxLines = 50

func (s *server) listCustomers(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	rows, err := s.db.Query(r.Context(),
		`select id, first_name, last_name, email, phone, city, company, created_at
		 from public.customer order by last_name, first_name`)
	if err != nil {
		serverError(w, err)
		return
	}
	customers, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Customer, error) {
		var c Customer
		err := row.Scan(&c.ID, &c.FirstName, &c.LastName, &c.Email, &c.Phone, &c.City, &c.Company, &c.CreatedAt)
		return c, err
	})
	if err != nil {
		serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, customers)
}

// loadOrders lit les commandes (toutes, ou une seule si id > 0), avec leurs lignes,
// de la plus récente à la plus ancienne.
func (s *server) loadOrders(r *http.Request, id int64) ([]Order, error) {
	rows, err := s.db.Query(r.Context(),
		`select o.id, o.customer_id, c.first_name || ' ' || c.last_name, o.status, o.created_at
		 from public.orders o join public.customer c on c.id = o.customer_id
		 where $1 = 0 or o.id = $1
		 order by o.created_at desc, o.id desc`, id)
	if err != nil {
		return nil, err
	}
	orders, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Order, error) {
		o := Order{Lines: []OrderLine{}}
		err := row.Scan(&o.ID, &o.CustomerID, &o.CustomerName, &o.Status, &o.CreatedAt)
		return o, err
	})
	if err != nil || len(orders) == 0 {
		return orders, err
	}

	byID := make(map[int64]*Order, len(orders))
	for i := range orders {
		byID[orders[i].ID] = &orders[i]
	}
	lines, err := s.db.Query(r.Context(),
		`select order_id, product_id, product_name, unit_price::float8, quantity
		 from public.order_line where $1 = 0 or order_id = $1 order by id`, id)
	if err != nil {
		return nil, err
	}
	defer lines.Close()
	for lines.Next() {
		var orderID int64
		var l OrderLine
		if err := lines.Scan(&orderID, &l.ProductID, &l.ProductName, &l.UnitPrice, &l.Quantity); err != nil {
			return nil, err
		}
		if o := byID[orderID]; o != nil {
			o.Lines = append(o.Lines, l)
			o.Total += l.UnitPrice * float64(l.Quantity)
		}
	}
	for i := range orders {
		orders[i].Total = roundCents(orders[i].Total)
	}
	return orders, lines.Err()
}

func roundCents(v float64) float64 {
	return float64(int64(v*100+0.5)) / 100
}

func (s *server) listOrders(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	orders, err := s.loadOrders(r, 0)
	if err != nil {
		serverError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, orders)
}

type orderInput struct {
	CustomerID *int64 `json:"customer_id"`
	Lines      []struct {
		ProductID *int64 `json:"product_id"`
		Quantity  *int   `json:"quantity"`
	} `json:"lines"`
}

// orderItem : une ligne validée, quantités d'un même produit regroupées.
type orderItem struct {
	productID int64
	quantity  int
}

// validate contrôle la forme de la commande ; le stock est vérifié dans la transaction.
func (in orderInput) validate() (customerID int64, items []orderItem, errs map[string]string) {
	errs = map[string]string{}
	if in.CustomerID == nil || *in.CustomerID <= 0 {
		errs["customer_id"] = "Choisissez un client."
	} else {
		customerID = *in.CustomerID
	}
	switch {
	case len(in.Lines) == 0:
		errs["lines"] = "Ajoutez au moins un produit."
	case len(in.Lines) > maxLines:
		errs["lines"] = fmt.Sprintf("%d lignes au maximum.", maxLines)
	default:
		qty := map[int64]int{}
		for _, l := range in.Lines {
			if l.ProductID == nil || *l.ProductID <= 0 {
				errs["lines"] = "Choisissez un produit sur chaque ligne."
				break
			}
			if l.Quantity == nil || *l.Quantity < 1 || *l.Quantity > maxQuantity {
				errs["lines"] = fmt.Sprintf("Chaque quantité doit être comprise entre 1 et %d.", maxQuantity)
				break
			}
			qty[*l.ProductID] += *l.Quantity
		}
		for id, q := range qty {
			if q > maxQuantity {
				errs["lines"] = fmt.Sprintf("Chaque quantité doit être comprise entre 1 et %d.", maxQuantity)
			}
			items = append(items, orderItem{id, q})
		}
		// Ordre fixe des verrous sur les produits : évite les interblocages entre
		// deux commandes simultanées.
		sort.Slice(items, func(i, j int) bool { return items[i].productID < items[j].productID })
	}
	return customerID, items, errs
}

// createOrder enregistre une commande et décrémente le stock, le tout dans une
// transaction : si un produit manque, rien n'est enregistré.
func (s *server) createOrder(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	var in orderInput
	if err := dec.Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "corps JSON invalide"})
		return
	}
	customerID, items, errs := in.validate()
	if len(errs) > 0 {
		invalid(w, errs)
		return
	}

	ctx := r.Context()
	tx, err := s.db.Begin(ctx)
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(ctx) // sans effet après Commit

	var exists bool
	if err := tx.QueryRow(ctx, `select exists(select 1 from public.customer where id = $1)`, customerID).Scan(&exists); err != nil {
		serverError(w, err)
		return
	}
	if !exists {
		invalid(w, map[string]string{"customer_id": "Ce client n'existe pas."})
		return
	}

	// 1. Stock : décrément conditionnel de chaque produit (échoue si le stock ne
	//    suffit pas). Fait AVANT de créer la commande : une commande refusée ne
	//    consomme pas de numéro.
	type pricedItem struct {
		orderItem
		name  string
		price float64
	}
	priced := make([]pricedItem, 0, len(items))
	for _, it := range items {
		var name string
		var price float64
		err := tx.QueryRow(ctx,
			`update public.product set stock = stock - $2
			 where id = $1 and stock >= $2
			 returning name, price::float8`, it.productID, it.quantity).Scan(&name, &price)
		if errors.Is(err, pgx.ErrNoRows) {
			var pname string
			var stock int
			err := tx.QueryRow(ctx, `select name, stock from public.product where id = $1`, it.productID).Scan(&pname, &stock)
			if errors.Is(err, pgx.ErrNoRows) {
				invalid(w, map[string]string{"lines": "Un des produits n'existe plus. Rechargez la page."})
				return
			}
			if err != nil {
				serverError(w, err)
				return
			}
			invalid(w, map[string]string{"lines": fmt.Sprintf(
				"Stock insuffisant pour « %s » : %d disponible(s), %d demandé(s).", pname, stock, it.quantity)})
			return
		}
		if err != nil {
			serverError(w, err)
			return
		}
		priced = append(priced, pricedItem{it, name, price})
	}

	// 2. Commande et lignes (nom et prix recopiés).
	var orderID int64
	if err := tx.QueryRow(ctx,
		`insert into public.orders (customer_id) values ($1) returning id`, customerID).Scan(&orderID); err != nil {
		serverError(w, err)
		return
	}
	for _, it := range priced {
		if _, err := tx.Exec(ctx,
			`insert into public.order_line (order_id, product_id, product_name, unit_price, quantity)
			 values ($1, $2, $3, $4, $5)`, orderID, it.productID, it.name, it.price, it.quantity); err != nil {
			serverError(w, err)
			return
		}
	}
	if err := tx.Commit(ctx); err != nil {
		serverError(w, err)
		return
	}

	orders, err := s.loadOrders(r, orderID)
	if err != nil || len(orders) != 1 {
		serverError(w, fmt.Errorf("relecture de la commande %d : %v", orderID, err))
		return
	}
	w.Header().Set("Location", "/orders/"+strconv.FormatInt(orderID, 10))
	writeJSON(w, http.StatusCreated, orders[0])
}

// cancelOrder annule une commande validée et remet les produits en stock.
func (s *server) cancelOrder(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeWrite(w, r) {
		return
	}
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	tx, err := s.db.Begin(ctx)
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(ctx)

	var status string
	err = tx.QueryRow(ctx, `select status from public.orders where id = $1 for update`, id).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "commande introuvable"})
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if status == "annulee" {
		writeJSON(w, http.StatusConflict, map[string]string{"error": "commande déjà annulée"})
		return
	}
	if _, err := tx.Exec(ctx, `update public.orders set status = 'annulee' where id = $1`, id); err != nil {
		serverError(w, err)
		return
	}
	// Remise en stock (les produits supprimés depuis, product_id null, sont ignorés).
	if _, err := tx.Exec(ctx,
		`update public.product p set stock = p.stock + l.quantity
		 from public.order_line l where l.order_id = $1 and p.id = l.product_id`, id); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(ctx); err != nil {
		serverError(w, err)
		return
	}
	orders, err := s.loadOrders(r, id)
	if err != nil || len(orders) != 1 {
		serverError(w, fmt.Errorf("relecture de la commande %d : %v", id, err))
		return
	}
	writeJSON(w, http.StatusOK, orders[0])
}
