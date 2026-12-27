"use server"

import { revalidatePath } from "next/cache"

import { backendWrite } from "@/lib/backend-write"

export type CategoryField = "name" | "description"

export type SaveCategoryState = {
  status: "idle" | "success" | "error"
  message?: string
  fields?: Partial<Record<CategoryField, string>>
  // Valeurs saisies, renvoyées en cas d'erreur pour ne pas vider le formulaire.
  values?: Partial<Record<CategoryField, string>>
}

// Crée une catégorie, ou la modifie si le formulaire contient un champ « id ».
export async function saveCategory(
  _prev: SaveCategoryState,
  formData: FormData,
): Promise<SaveCategoryState> {
  const id = String(formData.get("id") ?? "")
  const values = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
  }
  if (values.name.trim() === "") {
    return { status: "error", fields: { name: "Le nom est obligatoire." }, values }
  }

  const result = id
    ? await backendWrite("PUT", `/categories/${encodeURIComponent(id)}`, values)
    : await backendWrite("POST", "/categories", values)
  if (!result.ok) {
    return { status: "error", message: result.message, fields: result.fields, values }
  }
  // Met à jour la page affichée et invalide les autres pages du tableau de bord
  // (encore en mémoire dans le navigateur) : elles seront relues à la prochaine visite.
  revalidatePath("/dashboard", "layout")
  return { status: "success" }
}

export type DeleteCategoryResult = { ok: true } | { ok: false; message: string }

// Supprime une catégorie ; ses produits restent, sans catégorie.
export async function deleteCategory(id: number): Promise<DeleteCategoryResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Catégorie invalide." }
  }
  const result = await backendWrite("DELETE", `/categories/${id}`)
  if (!result.ok) {
    return { ok: false, message: result.message ?? "La suppression a échoué." }
  }
  // Met à jour la page affichée et invalide les autres pages du tableau de bord
  // (encore en mémoire dans le navigateur) : elles seront relues à la prochaine visite.
  revalidatePath("/dashboard", "layout")
  return { ok: true }
}
