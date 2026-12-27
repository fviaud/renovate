// Commandes renvoyées par le backend (GET /orders, route protégée par la clé).

export type OrderLine = {
  product_id: number | null // null : produit supprimé depuis la commande
  product_name: string // nom et prix au moment de la commande
  unit_price: number
  quantity: number
}

export type OrderStatus = "validee" | "annulee"

export type Order = {
  id: number
  customer_id: number
  customer_name: string
  status: OrderStatus
  total: number
  created_at: string
  lines: OrderLine[]
}

export const statusLabel: Record<OrderStatus, string> = {
  validee: "Validée",
  annulee: "Annulée",
}

// Numéro affiché : CMD-0001.
export const orderNumber = (o: Pick<Order, "id">) => `CMD-${String(o.id).padStart(4, "0")}`

export const orderDate = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Paris",
})
