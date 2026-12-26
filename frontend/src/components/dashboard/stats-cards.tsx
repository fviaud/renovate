import { AlertTriangleIcon, BoxesIcon, EuroIcon, TagsIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  currency,
  getStats,
  integer,
  LOW_STOCK,
  type Category,
  type Product,
} from "@/lib/catalog"

export function StatsCards({
  products,
  categories,
}: {
  products: Product[]
  categories: Category[]
}) {
  const s = getStats(products, categories)
  const stats = [
    {
      label: "Produits",
      value: integer.format(s.products),
      icon: BoxesIcon,
      footer: `${integer.format(s.units)} unités en stock`,
    },
    {
      label: "Catégories",
      value: integer.format(s.categories),
      icon: TagsIcon,
      footer: "Dans le catalogue",
    },
    {
      label: "Valeur du stock",
      value: currency.format(s.stockValue),
      icon: EuroIcon,
      footer: "Prix × quantité en stock",
    },
    {
      label: "Stock faible",
      value: integer.format(s.lowStock),
      icon: AlertTriangleIcon,
      footer: `Produits à moins de ${LOW_STOCK} unités`,
      alert: s.lowStock > 0,
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardHeader>
            <CardDescription>{stat.label}</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{stat.value}</CardTitle>
            <CardAction>
              <Badge variant={stat.alert ? "destructive" : "secondary"}>
                <stat.icon />
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="text-sm text-muted-foreground">{stat.footer}</CardFooter>
        </Card>
      ))}
    </div>
  )
}
