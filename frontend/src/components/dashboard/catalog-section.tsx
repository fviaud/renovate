import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { BackendError } from "@/components/dashboard/backend-error"
import { StatsCards } from "@/components/dashboard/stats-cards"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { integer, LOW_STOCK, type Product } from "@/lib/catalog"
import { getCatalog } from "@/lib/catalog-api"

// Composant serveur : lit le catalogue au backend à chaque visite.
// Il est rendu dans un <Suspense> (app/dashboard/page.tsx) : la page s'affiche
// tout de suite avec CatalogSkeleton, puis les données arrivent en streaming.
export async function CatalogSection() {
  const catalog = await getCatalog()

  if (!catalog.ok) {
    return <BackendError title="Catalogue indisponible" error={catalog.error} />
  }

  return (
    <>
      <StatsCards products={catalog.products} categories={catalog.categories} />
      <LowStockCard products={catalog.products} />
    </>
  )
}

// Produits à réapprovisionner, du stock le plus bas au plus haut.
function LowStockCard({ products }: { products: Product[] }) {
  const low = products.filter((p) => p.stock < LOW_STOCK).sort((a, b) => a.stock - b.stock)

  return (
    <Card>
      <CardHeader>
        <CardTitle>À réapprovisionner</CardTitle>
        <CardDescription>Produits à moins de {LOW_STOCK} unités en stock.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/products">
              Gérer les produits
              <ArrowRightIcon data-icon="inline-end" />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {low.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun produit en stock faible.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {low.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 py-2">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.category_name ?? "Sans catégorie"}
                  </span>
                </div>
                <Badge variant="destructive" className="tabular-nums">
                  {integer.format(p.stock)} en stock
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function CatalogSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Chargement du catalogue">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-20" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
