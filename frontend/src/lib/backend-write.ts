// Écriture au backend Go (POST, PUT, DELETE), depuis les actions serveur uniquement.
// La clé BACKEND_API_KEY reste côté serveur : elle n'est jamais envoyée au navigateur.

import { backendUrl } from "@/lib/catalog-api"

export type WriteResult<T> =
  | { ok: true; data: T | null }
  | { ok: false; message?: string; fields?: Record<string, string> }

export async function backendWrite<T>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<WriteResult<T>> {
  const apiKey = process.env.BACKEND_API_KEY
  if (!apiKey) {
    return {
      ok: false,
      message: "Modification désactivée : la clé BACKEND_API_KEY n'est pas configurée sur le frontend.",
    }
  }

  let res: Response
  try {
    res = await fetch(`${backendUrl()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Le backend (plan gratuit Render) peut mettre près d'une minute à se réveiller.
      signal: AbortSignal.timeout(70_000),
    })
  } catch (err) {
    console.error(`${method} ${path} : backend injoignable (${backendUrl()}) :`, err)
    return {
      ok: false,
      message:
        "Le backend ne répond pas. Réessayez dans un instant : il peut mettre jusqu'à une minute à se réveiller.",
    }
  }

  if (res.ok) {
    const data = res.status === 204 ? null : ((await res.json().catch(() => null)) as T | null)
    return { ok: true, data }
  }

  const err = (await res.json().catch(() => ({}))) as {
    error?: string
    fields?: Record<string, string>
  }
  // Erreurs de saisie (400) ou nom déjà pris (409) : affichées sous les champs.
  if ((res.status === 400 || res.status === 409) && err.fields) {
    return { ok: false, fields: err.fields }
  }
  const message =
    res.status === 401
      ? "Le backend a refusé la clé d'API : BACKEND_API_KEY (frontend) et API_KEY (backend) doivent être identiques."
      : res.status === 503
        ? "La modification est désactivée sur le backend : sa variable API_KEY n'est pas configurée."
        : res.status === 404
          ? "Élément introuvable : il a peut-être déjà été supprimé. Rechargez la page."
          : `Le backend a renvoyé une erreur (${res.status}${err.error ? ` : ${err.error}` : ""}).`
  console.error(`${method} ${path} : ${message}`)
  return { ok: false, message }
}
