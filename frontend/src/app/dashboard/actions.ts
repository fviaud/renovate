"use server"

import { revalidatePath } from "next/cache"

import { backendWrite } from "@/lib/backend-write"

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

  const result = await backendWrite("POST", "/products", {
    name: values.name,
    description: values.description,
    price,
    stock,
    category_id: values.category_id === NO_CATEGORY ? null : Number(values.category_id),
  })
  if (!result.ok) {
    return { status: "error", message: result.message, fields: result.fields, values }
  }
  // Met à jour la page affichée et invalide les autres pages du tableau de bord
  // (encore en mémoire dans le navigateur) : elles seront relues à la prochaine visite.
  revalidatePath("/dashboard", "layout")
  return { status: "success", message: `« ${values.name.trim()} » a été ajouté.` }
}
