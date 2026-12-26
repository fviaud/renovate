// Appels au backend Go, exécutés côté serveur uniquement (composants serveur) :
// le backend n'envoie pas d'en-têtes CORS, un appel depuis le navigateur serait bloqué.

import { unstable_rethrow } from "next/navigation"

import type { Category, Product } from "@/lib/catalog"

// Adresse du backend : variable BACKEND_URL (lue au moment de la requête),
// sinon le service Render de production.
export function backendUrl() {
  return (process.env.BACKEND_URL ?? "https://renovate-backend.onrender.com").replace(/\/+$/, "")
}

// Le backend (plan gratuit Render) s'endort après 15 min sans requête :
// son réveil peut prendre près d'une minute.
const TIMEOUT_MS = 70_000

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${backendUrl()}${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: "application/json" },
  })
  if (!res.ok) {
    throw new Error(`${path} : HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export type CatalogResult =
  | { ok: true; products: Product[]; categories: Category[] }
  | { ok: false; error: string }

// Pas de "use cache" : les données sont lues à chaque visite (le composant qui
// appelle cette fonction est rendu dans un <Suspense>, voir app/dashboard/page.tsx).
export async function getCatalog(): Promise<CatalogResult> {
  try {
    const [products, categories] = await Promise.all([
      getJSON<Product[]>("/products"),
      getJSON<Category[]>("/categories"),
    ])
    return { ok: true, products, categories }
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
    console.error(`Catalogue indisponible (${backendUrl()}) : ${error}`)
    return { ok: false, error }
  }
}
