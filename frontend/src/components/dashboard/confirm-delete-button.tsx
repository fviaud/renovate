"use client"

import { AlertCircleIcon, Trash2Icon } from "lucide-react"
import { useState, useTransition, type ReactNode } from "react"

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

// Bouton corbeille + confirmation, partagé par les produits et les catégories.
// `onConfirm` appelle l'action serveur de suppression.
export function ConfirmDeleteButton({
  label,
  title,
  description,
  onConfirm,
}: {
  label: string // nom accessible du bouton, ex. « Supprimer Lampe »
  title: string
  description: ReactNode
  onConfirm: () => Promise<{ ok: true } | { ok: false; message: string }>
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (next) setError(null)
  }

  function confirm() {
    startTransition(async () => {
      const result = await onConfirm()
      if (result.ok) setOpen(false)
      else setError(result.message)
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label}>
          <Trash2Icon />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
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
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending ? "Suppression…" : "Supprimer"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
