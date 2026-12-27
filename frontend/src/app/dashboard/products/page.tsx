import type { Metadata } from "next"
import { Suspense } from "react"

import { ProductsSection, ProductsSkeleton } from "@/components/dashboard/products-section"

export const metadata: Metadata = {
  title: "Produits · Renovate",
}

export default function ProductsPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Produits</h1>
        <p className="text-sm text-muted-foreground">
          Rechercher, ajouter, modifier ou supprimer les produits du catalogue.
        </p>
      </div>
      <Suspense fallback={<ProductsSkeleton />}>
        <ProductsSection />
      </Suspense>
    </>
  )
}
