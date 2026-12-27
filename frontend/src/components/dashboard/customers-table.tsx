"use client"

import { SearchIcon } from "lucide-react"
import { useState } from "react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { currency, integer } from "@/lib/catalog"
import { fullName, initials, memberSince, type Customer } from "@/lib/customers"

export type CustomerStats = { orders: number; spent: number }

// Recherche sans tenir compte des accents ni de la casse (« lefevre » trouve « Lefèvre »).
const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

export function CustomersTable({
  customers,
  stats,
}: {
  customers: Customer[]
  stats: Record<number, CustomerStats>
}) {
  const [query, setQuery] = useState("")
  const q = normalize(query.trim())
  const visible = q
    ? customers.filter((c) =>
        normalize([fullName(c), c.email, c.city, c.company ?? ""].join(" ")).includes(q),
      )
    : customers

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Clients
          <Badge variant="secondary">Démo</Badge>
        </CardTitle>
        <CardDescription>
          Clients fictifs enregistrés dans la base ; commandes validées et montant dépensé.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="relative max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un nom, un e-mail, une ville…"
            aria-label="Rechercher un client"
            className="pl-8"
          />
        </div>
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead className="hidden md:table-cell">Téléphone</TableHead>
                <TableHead>Ville</TableHead>
                <TableHead className="hidden lg:table-cell">Client depuis</TableHead>
                <TableHead className="text-right">Commandes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.length ? (
                visible.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback className="text-xs">{initials(c)}</AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-2 font-medium">
                            {fullName(c)}
                            {c.company && (
                              <Badge variant="outline" className="hidden sm:inline-flex">
                                {c.company}
                              </Badge>
                            )}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {c.email}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden tabular-nums md:table-cell">{c.phone}</TableCell>
                    <TableCell>{c.city ?? "—"}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {memberSince.format(new Date(c.created_at))}
                    </TableCell>
                    <TableCell className="text-right">
                      {stats[c.id] ? (
                        <div className="flex flex-col items-end">
                          <span className="tabular-nums">{integer.format(stats[c.id].orders)}</span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {currency.format(stats[c.id].spent)}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="outline">Aucune</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    Aucun client ne correspond à « {query.trim()} ».
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <CardFooter className="text-sm text-muted-foreground">
        {visible.length} client{visible.length > 1 ? "s" : ""}
        {q ? ` sur ${customers.length}` : ""}
      </CardFooter>
    </Card>
  )
}
