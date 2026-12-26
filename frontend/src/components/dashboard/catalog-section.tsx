import { AlertCircleIcon } from "lucide-react"

import { ProductsTable } from "@/components/dashboard/products-table"
import { StatsCards } from "@/components/dashboard/stats-cards"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getCatalog } from "@/lib/catalog-api"

// Composant serveur : lit le catalogue au backend à chaque visite.
// Il est rendu dans un <Suspense> (app/dashboard/page.tsx) : la page s'affiche
// tout de suite avec CatalogSkeleton, puis les données arrivent en streaming.
export async function CatalogSection() {
  const catalog = await getCatalog()

  if (!catalog.ok) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Catalogue indisponible</AlertTitle>
        <AlertDescription>
          Le backend ne répond pas ({catalog.error}). Réessayez dans un instant : le service peut
          mettre jusqu&apos;à une minute à se réveiller.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <>
      <StatsCards products={catalog.products} categories={catalog.categories} />
      <ProductsTable products={catalog.products} categories={catalog.categories} />
    </>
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
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
