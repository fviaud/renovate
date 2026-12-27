import { BackendError } from "@/components/dashboard/backend-error"
import { CustomersTable, type CustomerStats } from "@/components/dashboard/customers-table"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getCustomers } from "@/lib/catalog-api"

// Composant serveur rendu dans un <Suspense> : lit clients et commandes à chaque visite.
export async function CustomersSection() {
  const data = await getCustomers()
  if (!data.ok) {
    return <BackendError title="Clients indisponibles" error={data.error} />
  }
  // Commandes validées (les annulées ne comptent pas) et montant par client.
  const stats: Record<number, CustomerStats> = {}
  for (const o of data.orders) {
    if (o.status !== "validee") continue
    const s = (stats[o.customer_id] ??= { orders: 0, spent: 0 })
    s.orders += 1
    s.spent += o.total
  }
  return <CustomersTable customers={data.customers} stats={stats} />
}

export function CustomersSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Chargement des clients">
      <CardHeader className="flex flex-col gap-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-72" />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}
