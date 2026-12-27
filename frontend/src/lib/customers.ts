// Clients FICTIFS (données de démonstration), en attendant une table « customer »
// côté backend. Ils serviront de base aux futures commandes : la forme du type
// reprend celle qu'aurait le JSON du backend (snake_case, id numérique).
//
// Noms inventés, adresses e-mail en example.com (domaine réservé aux exemples)
// et numéros 06 39 98 xx xx (tranche réservée par l'Arcep aux œuvres de fiction).

export type Customer = {
  id: number
  first_name: string
  last_name: string
  email: string
  phone: string
  city: string
  company: string | null // null : particulier
  created_at: string // date d'inscription (ISO)
}

export const customers: Customer[] = [
  { id: 1, first_name: "Camille", last_name: "Durand", email: "camille.durand@example.com", phone: "06 39 98 12 04", city: "Lyon", company: null, created_at: "2025-02-14" },
  { id: 2, first_name: "Julien", last_name: "Moreau", email: "julien.moreau@example.com", phone: "06 39 98 27 51", city: "Nantes", company: "Atelier Moreau", created_at: "2025-03-02" },
  { id: 3, first_name: "Sophie", last_name: "Lefèvre", email: "sophie.lefevre@example.com", phone: "06 39 98 33 18", city: "Bordeaux", company: null, created_at: "2025-04-21" },
  { id: 4, first_name: "Thomas", last_name: "Garnier", email: "thomas.garnier@example.com", phone: "06 39 98 45 90", city: "Lille", company: "Garnier & Fils", created_at: "2025-05-09" },
  { id: 5, first_name: "Léa", last_name: "Rousseau", email: "lea.rousseau@example.com", phone: "06 39 98 52 36", city: "Toulouse", company: null, created_at: "2025-06-30" },
  { id: 6, first_name: "Nicolas", last_name: "Fontaine", email: "nicolas.fontaine@example.com", phone: "06 39 98 61 72", city: "Strasbourg", company: null, created_at: "2025-08-17" },
  { id: 7, first_name: "Manon", last_name: "Chevalier", email: "manon.chevalier@example.com", phone: "06 39 98 70 25", city: "Rennes", company: "Studio Chevalier", created_at: "2025-09-05" },
  { id: 8, first_name: "Hugo", last_name: "Blanchard", email: "hugo.blanchard@example.com", phone: "06 39 98 84 63", city: "Marseille", company: null, created_at: "2025-10-12" },
  { id: 9, first_name: "Chloé", last_name: "Perrin", email: "chloe.perrin@example.com", phone: "06 39 98 91 47", city: "Montpellier", company: null, created_at: "2025-11-28" },
  { id: 10, first_name: "Antoine", last_name: "Lemaire", email: "antoine.lemaire@example.com", phone: "06 39 98 08 39", city: "Nice", company: "Lemaire Conseil", created_at: "2026-01-19" },
]

export const fullName = (c: Customer) => `${c.first_name} ${c.last_name}`
export const initials = (c: Customer) => `${c.first_name[0]}${c.last_name[0]}`.toUpperCase()

export const memberSince = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
