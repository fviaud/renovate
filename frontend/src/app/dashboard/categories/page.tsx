import type { Metadata } from "next"
import { Suspense } from "react"

import {
  CategoriesSection,
  CategoriesSkeleton,
} from "@/components/dashboard/categories-section"

export const metadata: Metadata = {
  title: "Catégories · Renovate",
}

export default function CategoriesPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Catégories</h1>
        <p className="text-sm text-muted-foreground">
          Ajouter, renommer ou supprimer les catégories du catalogue.
        </p>
      </div>
      <Suspense fallback={<CategoriesSkeleton />}>
        <CategoriesSection />
      </Suspense>
    </>
  )
}
