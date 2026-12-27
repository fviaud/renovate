import type { Metadata } from "next"

import { CustomersTable } from "@/components/dashboard/customers-table"
import { customers } from "@/lib/customers"

export const metadata: Metadata = {
  title: "Clients · Renovate",
}

export default function CustomersPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
        <p className="text-sm text-muted-foreground">
          Les clients de la boutique, qui pourront passer commande sur les produits.
        </p>
      </div>
      <CustomersTable customers={customers} />
    </>
  )
}
