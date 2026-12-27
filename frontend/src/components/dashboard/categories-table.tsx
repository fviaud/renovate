"use client"

import { PencilIcon, PlusIcon } from "lucide-react"

import { CategoryDialog } from "@/components/dashboard/category-dialog"
import { DeleteCategoryButton } from "@/components/dashboard/delete-category-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { integer, type Category } from "@/lib/catalog"

export function CategoriesTable({
  categories,
  productCounts,
  uncategorized,
}: {
  categories: Category[]
  productCounts: Record<number, number>
  uncategorized: number
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Catégories</CardTitle>
        <CardDescription>
          {integer.format(categories.length)} catégorie{categories.length > 1 ? "s" : ""}, triées
          par nom.
        </CardDescription>
        <CardAction>
          <CategoryDialog
            trigger={
              <Button size="sm">
                <PlusIcon data-icon="inline-start" />
                Ajouter une catégorie
              </Button>
            }
          />
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead className="text-right">Produits</TableHead>
                <TableHead className="w-24 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.length ? (
                categories.map((c) => {
                  const count = productCounts[c.id] ?? 0
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{c.name}</span>
                          {c.description && (
                            <span className="text-xs text-muted-foreground">{c.description}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {count ? integer.format(count) : <Badge variant="outline">Aucun</Badge>}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <CategoryDialog
                            category={c}
                            trigger={
                              <Button variant="ghost" size="icon-sm" aria-label={`Modifier ${c.name}`}>
                                <PencilIcon />
                              </Button>
                            }
                          />
                          <DeleteCategoryButton category={c} productCount={count} />
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                    Aucune catégorie pour l&apos;instant.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {uncategorized > 0 && (
        <CardFooter className="text-sm text-muted-foreground">
          {integer.format(uncategorized)} produit{uncategorized > 1 ? "s" : ""} sans catégorie.
        </CardFooter>
      )}
    </Card>
  )
}
