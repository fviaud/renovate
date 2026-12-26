"use server"

import { refresh } from "next/cache"

import { backendUrl } from "@/lib/catalog-api"

// Champs du formulaire, avec les mêmes noms que le JSON attendu par le backend.
export type ProductField = "name" | "description" | "price" | "stock" | "category_id"

export type AddProductState = {
  status: "idle" | "success" | "error"
  message?: string
  fields?: Partial<Record<ProductField, string>>
  // Valeurs saisies, renvoyées en cas d'erreur pour ne pas vider le formulaire.
  values?: Partial<Record<ProductField, string>>
}

const NO_CATEGORY = "none"

// "19,99" ou "19.99" -> 19.99 ; renvoie null si ce n'est pas un nombre.
function parseNumber(raw: string): number | null {
  const n = Number(raw.trim().replace(/\s/g, "").replace(",", "."))
  return raw.trim() !== "" && Number.isFinite(n) ? n : null
}

export async function addProduct(
  _prev: AddProductState,
  formData: FormData,
): Promise<AddProductState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    price: String(formData.get("price") ?? ""),
    stock: String(formData.get("stock") ?? ""),
    category_id: String(formData.get("category_id") ?? NO_CATEGORY),
  }

  // Contrôles de forme seulement : le backend fait la validation qui fait foi.
  const fields: AddProductState["fields"] = {}
  const price = parseNumber(values.price)
  const stock = parseNumber(values.stock)
  if (values.name.trim() === "") fields.name = "Le nom est obligatoire."
  if (price === null) fields.price = "Indiquez un prix, par exemple 19,99."
  if (stock === null || !Number.isInteger(stock)) fields.stock = "Indiquez un nombre entier."
  if (Object.keys(fields).length > 0) {
    return { status: "error", fields, values }
  }

  const apiKey = process.env.BACKEND_API_KEY
  if (!apiKey) {
    return {
      status: "error",
      message: "Ajout désactivé : la clé BACKEND_API_KEY n'est pas configurée sur le frontend.",
      values,
    }
  }

  let res: Response
  try {
    res = await fetch(`${backendUrl()}/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        name: values.name,
        description: values.description,
        price,
        stock,
        category_id: values.category_id === NO_CATEGORY ? null : Number(values.category_id),
      }),
      signal: AbortSignal.timeout(70_000),
    })
  } catch (err) {
    console.error(`Ajout de produit : backend injoignable (${backendUrl()}) :`, err)
    return {
      status: "error",
      message: "Le backend ne répond pas. Réessayez dans un instant : il peut mettre jusqu'à une minute à se réveiller.",
      values,
    }
  }

  if (res.status === 201) {
    refresh() // relance le rendu de la page : le nouveau produit apparaît
    return { status: "success", message: `« ${values.name.trim()} » a été ajouté.` }
  }

  const body = (await res.json().catch(() => ({}))) as {
    error?: string
    fields?: AddProductState["fields"]
  }
  if (res.status === 400 && body.fields) {
    return { status: "error", fields: body.fields, values }
  }
  const message =
    res.status === 401
      ? "Le backend a refusé la clé d'API : BACKEND_API_KEY (frontend) et API_KEY (backend) doivent être identiques."
      : res.status === 503
        ? "L'ajout est désactivé sur le backend : sa variable API_KEY n'est pas configurée."
        : `Le backend a renvoyé une erreur (${res.status}${body.error ? ` : ${body.error}` : ""}).`
  console.error(`Ajout de produit : ${message}`)
  return { status: "error", message, values }
}
