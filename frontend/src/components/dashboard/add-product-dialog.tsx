"use client"

import { AlertCircleIcon, PlusIcon } from "lucide-react"
import { useActionState, useState } from "react"

import { addProduct, type AddProductState, type ProductField } from "@/app/dashboard/actions"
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { Category } from "@/lib/catalog"

const initialState: AddProductState = { status: "idle" }

export function AddProductDialog({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false)
  // Change à chaque ouverture : remet le formulaire et son état à zéro.
  const [formKey, setFormKey] = useState(0)

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (next) setFormKey((k) => k + 1)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon data-icon="inline-start" />
          Ajouter un produit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <AddProductForm key={formKey} categories={categories} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AddProductForm({
  categories,
  onDone,
}: {
  categories: Category[]
  onDone: () => void
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: AddProductState, formData: FormData) => {
      const next = await addProduct(prev, formData)
      if (next.status === "success") onDone()
      return next
    },
    initialState,
  )
  const err = (field: ProductField) => state.fields?.[field]
  const val = (field: ProductField) => state.values?.[field]

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Ajouter un produit</DialogTitle>
        <DialogDescription>Le produit est enregistré dans la base Supabase.</DialogDescription>
      </DialogHeader>

      {state.message && state.status === "error" && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!err("name") || undefined}>
          <FieldLabel htmlFor="product-name">Nom</FieldLabel>
          <Input
            id="product-name"
            name="name"
            required
            maxLength={200}
            defaultValue={val("name")}
            aria-invalid={!!err("name") || undefined}
            autoFocus
          />
          <FieldError>{err("name")}</FieldError>
        </Field>

        <Field data-invalid={!!err("description") || undefined}>
          <FieldLabel htmlFor="product-description">Description (facultatif)</FieldLabel>
          <Textarea
            id="product-description"
            name="description"
            maxLength={2000}
            rows={2}
            defaultValue={val("description")}
            aria-invalid={!!err("description") || undefined}
          />
          <FieldError>{err("description")}</FieldError>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field data-invalid={!!err("price") || undefined}>
            <FieldLabel htmlFor="product-price">Prix (€)</FieldLabel>
            <Input
              id="product-price"
              name="price"
              inputMode="decimal"
              placeholder="19,99"
              required
              defaultValue={val("price")}
              aria-invalid={!!err("price") || undefined}
            />
            <FieldError>{err("price")}</FieldError>
          </Field>
          <Field data-invalid={!!err("stock") || undefined}>
            <FieldLabel htmlFor="product-stock">Stock</FieldLabel>
            <Input
              id="product-stock"
              name="stock"
              inputMode="numeric"
              placeholder="0"
              required
              defaultValue={val("stock")}
              aria-invalid={!!err("stock") || undefined}
            />
            <FieldError>{err("stock")}</FieldError>
          </Field>
        </div>

        <Field data-invalid={!!err("category_id") || undefined}>
          <FieldLabel htmlFor="product-category">Catégorie</FieldLabel>
          <Select name="category_id" defaultValue={val("category_id") ?? "none"}>
            <SelectTrigger
              id="product-category"
              className="w-full"
              aria-invalid={!!err("category_id") || undefined}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">Sans catégorie</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldError>{err("category_id")}</FieldError>
        </Field>
      </FieldGroup>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Annuler
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Ajout…" : "Ajouter"}
        </Button>
      </DialogFooter>
    </form>
  )
}
