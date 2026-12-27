"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

// Libellé de chaque page du tableau de bord, dans l'ordre du fil d'Ariane.
const pages: { href: string; label: string }[] = [
  { href: "/dashboard", label: "Tableau de bord" },
  { href: "/dashboard/products", label: "Produits" },
  { href: "/dashboard/categories", label: "Catégories" },
  { href: "/dashboard/customers", label: "Clients" },
  { href: "/dashboard/orders", label: "Commandes" },
]

export function DashboardBreadcrumb() {
  const pathname = usePathname()
  const trail = pages.filter((p) => pathname === p.href || pathname.startsWith(`${p.href}/`))

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden sm:block">
          <BreadcrumbLink asChild>
            <Link href="/">Accueil</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {trail.map((page, i) => {
          const last = i === trail.length - 1
          return (
            <Fragment key={page.href}>
              <BreadcrumbSeparator className={last ? "hidden sm:block" : undefined} />
              <BreadcrumbItem className={last ? undefined : "hidden sm:block"}>
                {last ? (
                  <BreadcrumbPage>{page.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={page.href}>{page.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
