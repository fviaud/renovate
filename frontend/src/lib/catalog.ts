// Types et formats du catalogue renvoyé par le backend Go (backend/main.go).
// Ce fichier ne fait aucun appel réseau : il est utilisable côté serveur et côté client.

export type Category = {
  id: number
  name: string
  description: string | null
  created_at: string
}

export type Product = {
  id: number
  name: string
  description: string | null
  price: number
  stock: number
  category_id: number | null
  category_name: string | null
  created_at: string
}

// En dessous de ce stock, un produit est signalé comme « stock faible ».
export const LOW_STOCK = 20

export function getStats(products: Product[], categories: Category[]) {
  return {
    products: products.length,
    categories: categories.length,
    stockValue: products.reduce((sum, p) => sum + p.price * p.stock, 0),
    units: products.reduce((sum, p) => sum + p.stock, 0),
    lowStock: products.filter((p) => p.stock < LOW_STOCK).length,
  }
}

export const currency = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" })

export const integer = new Intl.NumberFormat("fr-FR")
