"use client"

import { BanIcon } from "lucide-react"

import { cancelOrder } from "@/app/dashboard/orders/actions"
import { ConfirmDeleteButton } from "@/components/dashboard/confirm-delete-button"
import { NewOrderDialog } from "@/components/dashboard/new-order-dialog"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { currency, integer, type Product } from "@/lib/catalog"
import type { Customer } from "@/lib/customers"
import { orderDate, orderNumber, statusLabel, type Order } from "@/lib/orders"

export function OrdersTable({
  orders,
  customers,
  products,
}: {
  orders: Order[]
  customers: Customer[]
  products: Product[]
}) {
  const validated = orders.filter((o) => o.status === "validee")
  const revenue = validated.reduce((sum, o) => sum + o.total, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Commandes</CardTitle>
        <CardDescription>
          {integer.format(validated.length)} commande{validated.length > 1 ? "s" : ""} validée
          {validated.length > 1 ? "s" : ""} · chiffre d&apos;affaires {currency.format(revenue)}
        </CardDescription>
        <CardAction>
          <NewOrderDialog customers={customers} products={products} />
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Commande</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="hidden md:table-cell">Articles</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.length ? (
                orders.map((o) => {
                  const cancelled = o.status === "annulee"
                  const units = o.lines.reduce((n, l) => n + l.quantity, 0)
                  return (
                    <TableRow key={o.id} className={cancelled ? "text-muted-foreground" : undefined}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium tabular-nums">{orderNumber(o)}</span>
                          <span className="text-xs text-muted-foreground">
                            {orderDate.format(new Date(o.created_at))}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{o.customer_name}</TableCell>
                      <TableCell className="hidden max-w-xs md:table-cell">
                        <ul className="flex flex-col text-sm">
                          {o.lines.map((l, i) => (
                            <li key={i} className="truncate">
                              {integer.format(l.quantity)} × {l.product_name}
                            </li>
                          ))}
                        </ul>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <div className="flex flex-col items-end">
                          <span className={cancelled ? "line-through" : "font-medium"}>
                            {currency.format(o.total)}
                          </span>
                          <span className="text-xs text-muted-foreground md:hidden">
                            {integer.format(units)} article{units > 1 ? "s" : ""}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={cancelled ? "outline" : "secondary"}>
                          {statusLabel[o.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {!cancelled && (
                          <ConfirmDeleteButton
                            label={`Annuler la commande ${orderNumber(o)}`}
                            title={`Annuler la commande ${orderNumber(o)} ?`}
                            description={`Commande de ${o.customer_name} (${currency.format(o.total)}). Les produits seront remis en stock ; la commande restera dans la liste comme annulée.`}
                            onConfirm={() => cancelOrder(o.id)}
                            icon={<BanIcon />}
                            confirmLabel="Annuler la commande"
                            pendingLabel="Annulation…"
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    Aucune commande pour l&apos;instant.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
