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

// Bouton icône + confirmation, partagé par les produits, les catégories et les
// commandes. `onConfirm` appelle l'action serveur (suppression par défaut).
export function ConfirmDeleteButton({
  label,
  title,
  description,
  onConfirm,
  icon = <Trash2Icon />,
  confirmLabel = "Supprimer",
  pendingLabel = "Suppression…",
}: {
  label: string // nom accessible du bouton, ex. « Supprimer Lampe »
  title: string
  description: ReactNode
  onConfirm: () => Promise<{ ok: true } | { ok: false; message: string }>
  icon?: ReactNode
  confirmLabel?: string
  pendingLabel?: string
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
          {icon}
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
          <AlertDialogCancel disabled={pending}>Retour</AlertDialogCancel>
          {/* Bouton ordinaire (pas AlertDialogAction) : la boîte reste ouverte
              tant que la suppression n'a pas réussi, pour afficher une éventuelle erreur. */}
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
