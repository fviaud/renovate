# backend

API HTTP en Go qui lit le catalogue (tables `category` et `product`) dans la base Postgres du projet Supabase, avec le driver [pgx](https://github.com/jackc/pgx).

## Prérequis

- Go 1.25 ou plus récent (version minimale demandée par pgx v5.13)
- Le mot de passe de la base Supabase

## Configuration

```bash
cp .env.example .env
```

Puis renseigner `DATABASE_URL` dans `.env`. La chaîne de connexion se récupère dans le dashboard Supabase : bouton **Connect** → **Session pooler**. Le mot de passe est celui de la base, défini à la création du projet (réinitialisable dans **Project Settings → Database**).

Utiliser le **pooler** plutôt que la connexion directe (`db.<ref>.supabase.co`) : la connexion directe n'est joignable qu'en IPv6.

Le fichier `.env` est ignoré par git : ne jamais commiter le mot de passe.

## Lancer l'API

```bash
set -a; source .env; set +a   # charge les variables de .env
go run .
```

L'API écoute sur `http://localhost:8080` (variable `PORT`). Au démarrage, elle vérifie la connexion à la base et s'arrête avec un message d'erreur si elle échoue.

## Endpoints

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/health` | `{"status":"ok"}` si la base répond, sinon 503 |
| GET | `/categories` | Liste des catégories, triées par nom |
| GET | `/products` | Liste des produits avec le nom de leur catégorie |
| GET | `/products?category_id=2` | Produits d'une catégorie |
| GET | `/products/{id}` | Un produit (404 s'il n'existe pas) |

## Notes

- La connexion se fait avec l'utilisateur `postgres` : la sécurité par ligne (RLS) de Supabase ne s'applique pas à ce backend. C'est à l'API de contrôler ce qu'elle expose.
- Les requêtes n'utilisent pas de requêtes préparées nommées, ce qui rend l'API compatible avec le pooler en mode session (port 5432) comme en mode transaction (port 6543).
