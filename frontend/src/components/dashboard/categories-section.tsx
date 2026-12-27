import { AlertCircleIcon } from "lucide-react"

import { CategoriesTable } from "@/components/dashboard/categories-table"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getCatalog } from "@/lib/catalog-api"

// Composant serveur rendu dans un <Suspense> : lit les catégories (et les
// produits, pour les compter) au backend à chaque visite.
export async function CategoriesSection() {
  const catalog = await getCatalog()

  if (!catalog.ok) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>Catégories indisponibles</AlertTitle>
        <AlertDescription>
          Le backend ne répond pas ({catalog.error}). Réessayez dans un instant : le service peut
          mettre jusqu&apos;à une minute à se réveiller.
        </AlertDescription>
      </Alert>
    )
  }

  const counts: Record<number, number> = {}
  for (const p of catalog.products) {
    if (p.category_id !== null) counts[p.category_id] = (counts[p.category_id] ?? 0) + 1
  }
  const uncategorized = catalog.products.filter((p) => p.category_id === null).length

  return (
    <CategoriesTable
      categories={catalog.categories}
      productCounts={counts}
      uncategorized={uncategorized}
    />
  )
}

export function CategoriesSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Chargement des catégories">
      <CardHeader className="flex flex-col gap-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-64" />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}
