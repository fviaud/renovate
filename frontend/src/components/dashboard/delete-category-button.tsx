"use client"

import { deleteCategory } from "@/app/dashboard/categories/actions"
import { ConfirmDeleteButton } from "@/components/dashboard/confirm-delete-button"
import type { Category } from "@/lib/catalog"

export function DeleteCategoryButton({
  category,
  productCount,
}: {
  category: Category
  productCount: number
}) {
  const n = productCount
  return (
    <ConfirmDeleteButton
      label={`Supprimer ${category.name}`}
      title={`Supprimer « ${category.name} » ?`}
      description={
        <>
          {n === 0
            ? "Aucun produit n'est rangé dans cette catégorie."
            : `${n} produit${n > 1 ? "s" : ""} ne ${n > 1 ? "seront" : "sera"} pas supprimé${n > 1 ? "s" : ""} : ${n > 1 ? "ils passeront" : "il passera"} « Sans catégorie ».`}{" "}
          Cette action est définitive.
        </>
      }
      onConfirm={() => deleteCategory(category.id)}
    />
  )
}
