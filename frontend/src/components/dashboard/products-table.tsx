"use client"

import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  flexRender,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
  type Column,
} from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ListFilterIcon,
  PencilIcon,
  PlusIcon,
} from "lucide-react"
import { useMemo } from "react"

import { deleteProduct } from "@/app/dashboard/products/actions"
import { ConfirmDeleteButton } from "@/components/dashboard/confirm-delete-button"
import { ProductDialog } from "@/components/dashboard/product-dialog"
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
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { currency, integer, LOW_STOCK, type Category, type Product } from "@/lib/catalog"

const NO_CATEGORY = "Sans catégorie"

// Fonctionnalités de la table (TanStack Table v9), déclarées une fois hors du composant.
const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
  filterFns: { includesString: filterFn_includesString },
})

const columnHelper = createColumnHelper<typeof features, Product>()

function SortButton<TValue>({
  column,
  label,
}: {
  column: Column<typeof features, Product, TValue>
  label: string
}) {
  const sorted = column.getIsSorted()
  const Icon = sorted === "asc" ? ArrowUpIcon : sorted === "desc" ? ArrowDownIcon : ArrowUpDownIcon
  return (
    <Button variant="ghost" size="sm" className="-ml-3" onClick={column.getToggleSortingHandler()}>
      {label}
      <Icon data-icon="inline-end" />
    </Button>
  )
}

// Colonnes de la table ; la colonne Actions a besoin des catégories (formulaire de modification).
function buildColumns(categories: Category[]) {
  return columnHelper.columns([
    columnHelper.accessor("name", {
      header: ({ column }) => <SortButton column={column} label="Produit" />,
      sortFn: "alphanumeric",
      enableGlobalFilter: true,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          {row.original.description && (
            <span className="text-xs text-muted-foreground">{row.original.description}</span>
          )}
        </div>
      ),
    }),
    columnHelper.accessor((p) => p.category_name ?? NO_CATEGORY, {
      id: "category",
      header: ({ column }) => <SortButton column={column} label="Catégorie" />,
      sortFn: "alphanumeric",
      enableGlobalFilter: true,
      // Garde la ligne si sa catégorie fait partie des catégories cochées.
      filterFn: (row, columnId, selected: string[]) =>
        selected.includes(row.getValue<string>(columnId)),
      cell: (info) => <Badge variant="outline">{info.getValue()}</Badge>,
    }),
    columnHelper.accessor("price", {
      header: ({ column }) => (
        <div className="flex justify-end">
          <SortButton column={column} label="Prix" />
        </div>
      ),
      sortFn: "basic",
      enableGlobalFilter: false,
      cell: (info) => (
        <div className="text-right tabular-nums">{currency.format(info.getValue())}</div>
      ),
    }),
    columnHelper.accessor("stock", {
      header: ({ column }) => (
        <div className="flex justify-end">
          <SortButton column={column} label="Stock" />
        </div>
      ),
      sortFn: "basic",
      enableGlobalFilter: false,
      cell: (info) => {
        const stock = info.getValue()
        return (
          <div className="flex justify-end">
            {stock < LOW_STOCK ? (
              <Badge variant="destructive" className="tabular-nums">
                {integer.format(stock)} · faible
              </Badge>
            ) : (
              <span className="tabular-nums">{integer.format(stock)}</span>
            )}
          </div>
        )
      },
    }),
    columnHelper.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const p = row.original
        return (
          <div className="flex justify-end gap-1">
            <ProductDialog
              categories={categories}
              product={p}
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={`Modifier ${p.name}`}>
                  <PencilIcon />
                </Button>
              }
            />
            <ConfirmDeleteButton
              label={`Supprimer ${p.name}`}
              title={`Supprimer « ${p.name} » ?`}
              description="Le produit sera retiré du catalogue. Cette action est définitive."
              onConfirm={() => deleteProduct(p.id)}
            />
          </div>
        )
      },
    }),
  ])
}

export function ProductsTable({
  products,
  categories,
}: {
  products: Product[]
  categories: Category[]
}) {
  const columns = useMemo(() => buildColumns(categories), [categories])
  const table = useTable({
    features,
    columns,
    data: products,
    globalFilterFn: "includesString",
    initialState: {
      sorting: [{ id: "name", desc: false }],
      pagination: { pageIndex: 0, pageSize: 8 },
    },
  })

  // Options du filtre : les catégories du backend (déjà triées par nom),
  // plus « Sans catégorie » si un produit n'en a pas.
  const categoryOptions = [
    ...categories.map((c) => c.name),
    ...(products.some((p) => p.category_name === null) ? [NO_CATEGORY] : []),
  ]

  const categoryColumn = table.getColumn("category")
  const selected = (categoryColumn?.getFilterValue() as string[] | undefined) ?? []
  const filteredCount = table.getFilteredRowModel().rows.length
  const { pageIndex } = table.state.pagination
  const pageCount = table.getPageCount()

  function toggleCategory(name: string, checked: boolean) {
    const next = checked ? [...selected, name] : selected.filter((c) => c !== name)
    categoryColumn?.setFilterValue(next.length ? next : undefined)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Produits</CardTitle>
        <CardDescription>Recherche, tri par colonne et filtre par catégorie.</CardDescription>
        <CardAction>
          <ProductDialog
            categories={categories}
            trigger={
              <Button size="sm">
                <PlusIcon data-icon="inline-start" />
                Ajouter un produit
              </Button>
            }
          />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            placeholder="Rechercher un produit ou une catégorie…"
            aria-label="Rechercher un produit ou une catégorie"
            value={(table.state.globalFilter as string | undefined) ?? ""}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            className="sm:max-w-xs"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="sm:ml-auto">
                <ListFilterIcon data-icon="inline-start" />
                Catégorie
                {selected.length > 0 && <Badge variant="secondary">{selected.length}</Badge>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Filtrer par catégorie</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {categoryOptions.map((name) => (
                  <DropdownMenuCheckboxItem
                    key={name}
                    checked={selected.includes(name)}
                    onCheckedChange={(checked) => toggleCategory(name, checked === true)}
                  >
                    {name}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                    Aucun produit ne correspond à ces critères.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {filteredCount} produit{filteredCount > 1 ? "s" : ""}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
            Page {pageCount ? pageIndex + 1 : 0} sur {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Précédent
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!pageCount || !table.getCanNextPage()}
          >
            Suivant
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}
