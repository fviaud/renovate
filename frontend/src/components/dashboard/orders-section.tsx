import { BackendError } from "@/components/dashboard/backend-error"
import { OrdersTable } from "@/components/dashboard/orders-table"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getOrdersPage } from "@/lib/catalog-api"

// Composant serveur rendu dans un <Suspense> : lit commandes, clients et produits.
export async function OrdersSection() {
  const data = await getOrdersPage()
  if (!data.ok) {
    return <BackendError title="Commandes indisponibles" error={data.error} />
  }
  return <OrdersTable orders={data.orders} customers={data.customers} products={data.products} />
}

export function OrdersSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Chargement des commandes">
      <CardHeader className="flex flex-col gap-2">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-72" />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}
