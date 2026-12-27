"use server"

import { revalidatePath } from "next/cache"

import { backendWrite } from "@/lib/backend-write"

export type CreateOrderInput = {
  customer_id: number | null
  lines: { product_id: number | null; quantity: number }[]
}

export type CreateOrderResult =
  | { ok: true; id: number }
  | { ok: false; message?: string; fields?: { customer_id?: string; lines?: string } }

// Enregistre une commande : le backend vérifie le stock et le décrémente.
export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const fields: { customer_id?: string; lines?: string } = {}
  if (!input.customer_id) fields.customer_id = "Choisissez un client."
  if (input.lines.length === 0) fields.lines = "Ajoutez au moins un produit."
  else if (input.lines.some((l) => !l.product_id)) fields.lines = "Choisissez un produit sur chaque ligne."
  else if (input.lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1))
    fields.lines = "Chaque quantité doit être un nombre entier d'au moins 1."
  if (Object.keys(fields).length > 0) return { ok: false, fields }

  const result = await backendWrite<{ id: number }>("POST", "/orders", input)
  if (!result.ok) return { ok: false, message: result.message, fields: result.fields }
  // Commandes, stocks (produits, tableau de bord) et clients changent.
  revalidatePath("/dashboard", "layout")
  return { ok: true, id: result.data?.id ?? 0 }
}

// Annule une commande validée : les produits sont remis en stock.
export async function cancelOrder(id: number): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, message: "Commande invalide." }
  const result = await backendWrite("POST", `/orders/${id}/cancel`)
  if (!result.ok) return { ok: false, message: result.message ?? "L'annulation a échoué." }
  revalidatePath("/dashboard", "layout")
  return { ok: true }
}
