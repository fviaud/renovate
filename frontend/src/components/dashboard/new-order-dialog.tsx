"use client"

import { AlertCircleIcon, PlusIcon, XIcon } from "lucide-react"
import { useState, useTransition } from "react"

import { createOrder } from "@/app/dashboard/orders/actions"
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
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { currency, integer, type Product } from "@/lib/catalog"
import { fullName, type Customer } from "@/lib/customers"

type Line = { key: number; productId: string; quantity: string }

export function NewOrderDialog({
  customers,
  products,
}: {
  customers: Customer[]
  products: Product[]
}) {
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (next) setFormKey((k) => k + 1) // formulaire vierge à chaque ouverture
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon data-icon="inline-start" />
          Nouvelle commande
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <OrderForm
          key={formKey}
          customers={customers}
          products={products}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function OrderForm({
  customers,
  products,
  onDone,
}: {
  customers: Customer[]
  products: Product[]
  onDone: () => void
}) {
  const [customerId, setCustomerId] = useState("")
  const [lines, setLines] = useState<Line[]>([{ key: 0, productId: "", quantity: "1" }])
  const [nextKey, setNextKey] = useState(1)
  const [errors, setErrors] = useState<{ message?: string; customer_id?: string; lines?: string }>({})
  const [pending, startTransition] = useTransition()

  const byId = new Map(products.map((p) => [String(p.id), p]))
  const qty = (l: Line) => Number(l.quantity)
  const total = lines.reduce((sum, l) => {
    const p = byId.get(l.productId)
    return p && Number.isInteger(qty(l)) && qty(l) > 0 ? sum + p.price * qty(l) : sum
  }, 0)

  // Modifier un champ efface son erreur (et le message général) : pas d'erreur périmée.
  function clearError(field: "customer_id" | "lines") {
    setErrors((e) => ({ ...e, [field]: undefined, message: undefined }))
  }
  function update(key: number, patch: Partial<Line>) {
    clearError("lines")
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }
  function addLine() {
    clearError("lines")
    setLines((ls) => [...ls, { key: nextKey, productId: "", quantity: "1" }])
    setNextKey((k) => k + 1)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErrors({})
    startTransition(async () => {
      const result = await createOrder({
        customer_id: customerId ? Number(customerId) : null,
        lines: lines.map((l) => ({
          product_id: l.productId ? Number(l.productId) : null,
          quantity: qty(l),
        })),
      })
      if (result.ok) onDone()
      else setErrors({ message: result.message, ...result.fields })
    })
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Nouvelle commande</DialogTitle>
        <DialogDescription>
          Le stock des produits est vérifié et décrémenté à l&apos;enregistrement.
        </DialogDescription>
      </DialogHeader>

      {errors.message && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{errors.message}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={!!errors.customer_id || undefined}>
          <FieldLabel htmlFor="order-customer">Client</FieldLabel>
          <Select
            value={customerId}
            onValueChange={(v) => {
              setCustomerId(v)
              clearError("customer_id")
            }}
          >
            <SelectTrigger
              id="order-customer"
              className="w-full"
              aria-invalid={!!errors.customer_id || undefined}
            >
              <SelectValue placeholder="Choisir un client" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {fullName(c)}
                    {c.company ? ` (${c.company})` : ""}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldError>{errors.customer_id}</FieldError>
        </Field>

        <FieldSet data-invalid={!!errors.lines || undefined}>
          <FieldLegend variant="label">Produits</FieldLegend>
          <div className="flex flex-col gap-3">
            {lines.map((l, i) => {
              const p = byId.get(l.productId)
              const over = p !== undefined && qty(l) > p.stock
              return (
                <div key={l.key} className="flex flex-col gap-1">
                  <div className="flex items-start gap-2">
                    <Select value={l.productId} onValueChange={(v) => update(l.key, { productId: v })}>
                      <SelectTrigger
                        className="min-w-0 flex-1"
                        aria-label={`Produit, ligne ${i + 1}`}
                        aria-invalid={!!errors.lines || undefined}
                      >
                        <SelectValue placeholder="Choisir un produit" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {products.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)} disabled={p.stock === 0}>
                              {p.name} — {currency.format(p.price)}
                              {p.stock === 0 ? " (épuisé)" : ""}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={p?.stock}
                      value={l.quantity}
                      onChange={(e) => update(l.key, { quantity: e.target.value })}
                      aria-label={`Quantité, ligne ${i + 1}`}
                      aria-invalid={over || !!errors.lines || undefined}
                      className="w-20"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        clearError("lines")
                        setLines((ls) => ls.filter((x) => x.key !== l.key))
                      }}
                      disabled={lines.length === 1}
                      aria-label={`Retirer la ligne ${i + 1}`}
                    >
                      <XIcon />
                    </Button>
                  </div>
                  {p && (
                    <p
                      className={`text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {integer.format(p.stock)} en stock
                      {Number.isInteger(qty(l)) && qty(l) > 0
                        ? ` · ${currency.format(p.price * qty(l))}`
                        : ""}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
          <FieldError>{errors.lines}</FieldError>
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={addLine}>
            <PlusIcon data-icon="inline-start" />
            Ajouter un produit
          </Button>
        </FieldSet>
      </FieldGroup>

      <div className="flex items-baseline justify-between border-t pt-4">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="text-xl font-semibold tabular-nums" aria-label="Total de la commande">
          {currency.format(total)}
        </span>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Fermer
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer la commande"}
        </Button>
      </DialogFooter>
    </form>
  )
}
