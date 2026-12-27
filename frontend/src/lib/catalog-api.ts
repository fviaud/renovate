// Appels au backend Go, exécutés côté serveur uniquement (composants serveur) :
// le backend n'envoie pas d'en-têtes CORS, un appel depuis le navigateur serait bloqué.

import { unstable_rethrow } from "next/navigation"
import { connection } from "next/server"

import type { Category, Product } from "@/lib/catalog"
import type { Customer } from "@/lib/customers"
import type { Order } from "@/lib/orders"

// Adresse du backend : variable BACKEND_URL (lue au moment de la requête),
// sinon le service Render de production.
export function backendUrl() {
  return (process.env.BACKEND_URL ?? "https://renovate-backend.onrender.com").replace(/\/+$/, "")
}

// Le backend (plan gratuit Render) s'endort après 15 min sans requête :
// son réveil peut prendre près d'une minute.
const TIMEOUT_MS = 70_000

// `auth` : envoie la clé BACKEND_API_KEY (routes privées : clients, commandes).
async function getJSON<T>(path: string, auth = false): Promise<T> {
  // Toujours à la requête, jamais au build : sans cela, une erreur levée avant le
  // fetch (clé absente au build) serait figée dans la page prérendue.
  await connection()
  const headers: Record<string, string> = { Accept: "application/json" }
  if (auth) {
    const key = process.env.BACKEND_API_KEY
    if (!key) throw new Error("la clé BACKEND_API_KEY n'est pas configurée sur le frontend")
    headers.Authorization = `Bearer ${key}`
  }
  const res = await fetch(`${backendUrl()}${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers,
  })
  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? `${path} : clé d'API refusée (BACKEND_API_KEY et API_KEY doivent être identiques)`
        : `${path} : HTTP ${res.status}`,
    )
  }
  return res.json() as Promise<T>
}

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string }

// Exécute les lectures et transforme une panne du backend en { ok: false }.
async function load<T>(what: string, read: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await read()) }
  } catch (err) {
    // Laisse passer les signaux internes de Next.js (par exemple l'arrêt du fetch
    // à la fin du prérendu) : ce ne sont pas des pannes du backend.
    unstable_rethrow(err)
    const error =
      err instanceof Error && err.name === "TimeoutError"
        ? "le backend n'a pas répondu à temps"
        : err instanceof Error
          ? err.message
          : String(err)
    console.error(`${what} indisponible (${backendUrl()}) : ${error}`)
    return { ok: false, error }
  }
}

export type CatalogResult = Result<{ products: Product[]; categories: Category[] }>

// Pas de "use cache" : les données sont lues à chaque visite (les composants qui
// appellent ces fonctions sont rendus dans un <Suspense>).
export function getCatalog(): Promise<CatalogResult> {
  return load("Catalogue", async () => {
    const [products, categories] = await Promise.all([
      getJSON<Product[]>("/products"),
      getJSON<Category[]>("/categories"),
    ])
    return { products, categories }
  })
}

// Clients et leurs commandes (pour compter commandes et montant par client).
export function getCustomers() {
  return load("Clients", async () => {
    const [customers, orders] = await Promise.all([
      getJSON<Customer[]>("/customers", true),
      getJSON<Order[]>("/orders", true),
    ])
    return { customers, orders }
  })
}

// Tout ce que la page Commandes affiche, y compris pour le formulaire de commande.
export function getOrdersPage() {
  return load("Commandes", async () => {
    const [orders, customers, products] = await Promise.all([
      getJSON<Order[]>("/orders", true),
      getJSON<Customer[]>("/customers", true),
      getJSON<Product[]>("/products"),
    ])
    return { orders, customers, products }
  })
}
