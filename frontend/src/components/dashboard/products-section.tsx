import { BackendError } from "@/components/dashboard/backend-error"
import { ProductsTable } from "@/components/dashboard/products-table"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getCatalog } from "@/lib/catalog-api"

// Composant serveur rendu dans un <Suspense> : lit le catalogue au backend à chaque visite.
export async function ProductsSection() {
  const catalog = await getCatalog()
  if (!catalog.ok) {
    return <BackendError title="Produits indisponibles" error={catalog.error} />
  }
  return <ProductsTable products={catalog.products} categories={catalog.categories} />
}

export function ProductsSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Chargement des produits">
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
  )
}
