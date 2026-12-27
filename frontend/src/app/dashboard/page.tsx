import type { Metadata } from "next"
import { Suspense } from "react"

import { CatalogSection, CatalogSkeleton } from "@/components/dashboard/catalog-section"

export const metadata: Metadata = {
  title: "Tableau de bord · Renovate",
}

export default function DashboardPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground">
          Catalogue lu en direct depuis le backend (base Supabase).
        </p>
      </div>
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogSection />
      </Suspense>
    </>
  )
}
