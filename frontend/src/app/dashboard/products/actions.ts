"use server"

import { revalidatePath } from "next/cache"

import { backendWrite } from "@/lib/backend-write"

// Champs du formulaire, avec les mêmes noms que le JSON attendu par le backend.
export type ProductField = "name" | "description" | "price" | "stock" | "category_id"

export type SaveProductState = {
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

// Crée un produit, ou le modifie si le formulaire contient un champ « id ».
export async function saveProduct(
  _prev: SaveProductState,
  formData: FormData,
): Promise<SaveProductState> {
  const id = String(formData.get("id") ?? "")
  const values = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    price: String(formData.get("price") ?? ""),
    stock: String(formData.get("stock") ?? ""),
    category_id: String(formData.get("category_id") ?? NO_CATEGORY),
  }

  // Contrôles de forme seulement : le backend fait la validation qui fait foi.
  const fields: SaveProductState["fields"] = {}
  const price = parseNumber(values.price)
  const stock = parseNumber(values.stock)
  if (values.name.trim() === "") fields.name = "Le nom est obligatoire."
  if (price === null) fields.price = "Indiquez un prix, par exemple 19,99."
  if (stock === null || !Number.isInteger(stock)) fields.stock = "Indiquez un nombre entier."
  if (Object.keys(fields).length > 0) {
    return { status: "error", fields, values }
  }

  const payload = {
    name: values.name,
    description: values.description,
    price,
    stock,
    category_id: values.category_id === NO_CATEGORY ? null : Number(values.category_id),
  }
  const result = id
    ? await backendWrite("PUT", `/products/${encodeURIComponent(id)}`, payload)
    : await backendWrite("POST", "/products", payload)
  if (!result.ok) {
    return { status: "error", message: result.message, fields: result.fields, values }
  }
  // Met à jour la page affichée et invalide les autres pages du tableau de bord
  // (encore en mémoire dans le navigateur) : elles seront relues à la prochaine visite.
  revalidatePath("/dashboard", "layout")
  return { status: "success" }
}

export type DeleteResult = { ok: true } | { ok: false; message: string }

// Supprime un produit (définitif).
export async function deleteProduct(id: number): Promise<DeleteResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Produit invalide." }
  }
  const result = await backendWrite("DELETE", `/products/${id}`)
  if (!result.ok) {
    return { ok: false, message: result.message ?? "La suppression a échoué." }
  }
  revalidatePath("/dashboard", "layout")
  return { ok: true }
}
