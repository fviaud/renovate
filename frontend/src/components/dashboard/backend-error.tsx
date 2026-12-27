import { AlertCircleIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

// Message affiché quand le backend ne répond pas (pages du tableau de bord).
export function BackendError({ title, error }: { title: string; error: string }) {
  return (
    <Alert variant="destructive">
      <AlertCircleIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        Le backend ne répond pas ({error}). Réessayez dans un instant : le service peut mettre
        jusqu&apos;à une minute à se réveiller.
      </AlertDescription>
    </Alert>
  )
}
