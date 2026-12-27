import type { Metadata } from "next"
import { Suspense } from "react"

import { CustomersSection, CustomersSkeleton } from "@/components/dashboard/customers-section"

export const metadata: Metadata = {
  title: "Clients · Renovate",
}

export default function CustomersPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
        <p className="text-sm text-muted-foreground">
          Les clients de la boutique et leurs commandes.
        </p>
      </div>
      <Suspense fallback={<CustomersSkeleton />}>
        <CustomersSection />
      </Suspense>
    </>
  )
}
