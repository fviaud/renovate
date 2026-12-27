"use client"

import { AlertCircleIcon } from "lucide-react"
import { useActionState, useState, type ReactNode } from "react"

import {
  saveCategory,
  type CategoryField,
  type SaveCategoryState,
} from "@/app/dashboard/categories/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Category } from "@/lib/catalog"

const initialState: SaveCategoryState = { status: "idle" }

// Boîte de dialogue d'ajout (sans `category`) ou de modification d'une catégorie.
export function CategoryDialog({
  category,
  trigger,
}: {
  category?: Category
  trigger: ReactNode
}) {
  const [open, setOpen] = useState(false)
  // Change à chaque ouverture : remet le formulaire et son état à zéro.
  const [formKey, setFormKey] = useState(0)

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (next) setFormKey((k) => k + 1)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <CategoryForm key={formKey} category={category} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function CategoryForm({ category, onDone }: { category?: Category; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: SaveCategoryState, formData: FormData) => {
      const next = await saveCategory(prev, formData)
      if (next.status === "success") onDone()
      return next
    },
    initialState,
  )
  const err = (field: CategoryField) => state.fields?.[field]
  // Après une erreur, on garde la saisie ; sinon, valeurs de la catégorie modifiée.
  const val = (field: CategoryField) =>
    state.values?.[field] ?? (category ? (category[field] ?? "") : "")
  const editing = category !== undefined

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      {editing && <input type="hidden" name="id" value={category.id} />}
      <DialogHeader>
        <DialogTitle>{editing ? "Modifier la catégorie" : "Ajouter une catégorie"}</DialogTitle>
        <DialogDescription>
          {editing
            ? "Le nouveau nom s'applique à tous les produits de la catégorie."
            : "La catégorie pourra ensuite être choisie pour les produits."}
        </DialogDescription>
      </DialogHeader>

      {state.status === "error" && state.message && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!err("name") || undefined}>
          <FieldLabel htmlFor="category-name">Nom</FieldLabel>
          <Input
            id="category-name"
            name="name"
            required
            maxLength={100}
            defaultValue={val("name")}
            aria-invalid={!!err("name") || undefined}
            autoFocus
          />
          <FieldError>{err("name")}</FieldError>
        </Field>
        <Field data-invalid={!!err("description") || undefined}>
          <FieldLabel htmlFor="category-description">Description (facultatif)</FieldLabel>
          <Textarea
            id="category-description"
            name="description"
            maxLength={1000}
            rows={2}
            defaultValue={val("description")}
            aria-invalid={!!err("description") || undefined}
          />
          <FieldError>{err("description")}</FieldError>
        </Field>
      </FieldGroup>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Annuler
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : editing ? "Enregistrer" : "Ajouter"}
        </Button>
      </DialogFooter>
    </form>
  )
}
