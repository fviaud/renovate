// Clients renvoyés par le backend (GET /customers, route protégée par la clé).
// Les 10 clients de départ sont fictifs : voir backend/db/migrations/20261227_commandes.sql.

export type Customer = {
  id: number
  first_name: string
  last_name: string
  email: string
  phone: string | null
  city: string | null
  company: string | null // null : particulier
  created_at: string
}

export const fullName = (c: Customer) => `${c.first_name} ${c.last_name}`
export const initials = (c: Customer) => `${c.first_name[0]}${c.last_name[0]}`.toUpperCase()

export const memberSince = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
