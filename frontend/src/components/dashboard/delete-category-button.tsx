"use client"

import { AlertCircleIcon, Trash2Icon } from "lucide-react"
import { useState, useTransition } from "react"

import { deleteCategory } from "@/app/dashboard/categories/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import type { Category } from "@/lib/catalog"

export function DeleteCategoryButton({
  category,
  productCount,
}: {
  category: Category
  productCount: number
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (next) setError(null)
  }

  function onConfirm() {
    startTransition(async () => {
      const result = await deleteCategory(category.id)
      if (result.ok) setOpen(false)
      else setError(result.message)
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Supprimer ${category.name}`}>
          <Trash2Icon />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer « {category.name} » ?</AlertDialogTitle>
          <AlertDialogDescription>
            {productCount === 0
              ? "Aucun produit n'est rangé dans cette catégorie."
              : `${productCount} produit${productCount > 1 ? "s" : ""} ne ${productCount > 1 ? "seront" : "sera"} pas supprimé${productCount > 1 ? "s" : ""} : ${productCount > 1 ? "ils passeront" : "il passera"} « Sans catégorie ».`}{" "}
            Cette action est définitive.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Annuler</AlertDialogCancel>
          {/* Bouton ordinaire (pas AlertDialogAction) : la boîte reste ouverte
              tant que la suppression n'a pas réussi, pour afficher une éventuelle erreur. */}
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending ? "Suppression…" : "Supprimer"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
