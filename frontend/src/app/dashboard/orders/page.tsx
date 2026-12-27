import type { Metadata } from "next"
import { Suspense } from "react"

import { OrdersSection, OrdersSkeleton } from "@/components/dashboard/orders-section"

export const metadata: Metadata = {
  title: "Commandes · Renovate",
}

export default function OrdersPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Commandes</h1>
        <p className="text-sm text-muted-foreground">
          Passer une commande pour un client, ou l&apos;annuler (le stock est remis).
        </p>
      </div>
      <Suspense fallback={<OrdersSkeleton />}>
        <OrdersSection />
      </Suspense>
    </>
  )
}
