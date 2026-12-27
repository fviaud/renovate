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

## Image Docker

Image en deux étapes : build du binaire Go statique, puis image finale [distroless](https://github.com/GoogleContainerTools/distroless) (sans shell, utilisateur non-root `nonroot`). Un healthcheck appelle `/health` via `/backend healthcheck` : le conteneur n'est sain que si la base répond.

```bash
docker build -t renovate-backend backend
docker run --rm -p 8080:8080 --env-file backend/.env renovate-backend
```

Image publiée par la CI à chaque mise à jour de `main` :

```bash
docker pull ghcr.io/fviaud/renovate-backend:latest
```

## Endpoints

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/health` | `{"status":"ok"}` si la base répond, sinon 503 |
| GET | `/categories` | Liste des catégories, triées par nom |
| GET | `/products` | Liste des produits avec le nom de leur catégorie |
| GET | `/products?category_id=2` | Produits d'une catégorie |
| GET | `/products/{id}` | Un produit (404 s'il n'existe pas) |
| POST | `/products` | Ajoute un produit (201). Protégé par la clé `API_KEY`, voir ci-dessous |
| PUT | `/products/{id}` | Modifie un produit, tous les champs (200) ; 404 s'il n'existe pas. Protégé par `API_KEY` |
| DELETE | `/products/{id}` | Supprime un produit (204) ; 404 s'il n'existe pas. Protégé par `API_KEY` |
| POST | `/categories` | Ajoute une catégorie (201) ; 409 si le nom existe déjà. Protégé par `API_KEY` |
| PUT | `/categories/{id}` | Renomme une catégorie ou change sa description (200) ; 404, 409. Protégé par `API_KEY` |
| GET | `/customers` | Liste des clients. Protégé par `API_KEY` (données personnelles) |
| GET | `/orders` | Commandes avec leurs lignes et leur total, plus récentes d'abord. Protégé par `API_KEY` |
| POST | `/orders` | Crée une commande `{"customer_id":1,"lines":[{"product_id":2,"quantity":3}]}` (201) ; vérifie et décrémente le stock dans une transaction, 400 si stock insuffisant. Protégé par `API_KEY` |
| POST | `/orders/{id}/cancel` | Annule une commande et remet les produits en stock (200) ; 404, 409 si déjà annulée. Protégé par `API_KEY` |
| DELETE | `/categories/{id}` | Supprime une catégorie (204) ; ses produits restent, sans catégorie. Protégé par `API_KEY` |

### Ajouter un produit

L'écriture exige l'en-tête `Authorization: Bearer <API_KEY>`. Sans variable `API_KEY`, elle est désactivée (503) ; une clé absente ou fausse donne 401. La lecture reste publique.

```bash
curl -X POST http://localhost:8080/products \
  -H "Authorization: Bearer $API_KEY" \
  -d '{"name":"Lampe de bureau","description":"LED","price":34.9,"stock":25,"category_id":3}'
```

`name`, `price` et `stock` sont obligatoires ; `description` et `category_id` sont facultatifs. Une saisie invalide renvoie 400 avec les erreurs par champ : `{"error":"données invalides","fields":{"price":"Le prix doit être positif ou nul."}}`.

## Notes

- `db/schema.sql` décrit les tables lues par l'API. La CI s'en sert pour créer une base Postgres de test : le mettre à jour si le schéma change sur Supabase.
- La connexion se fait avec l'utilisateur `postgres` : la sécurité par ligne (RLS) de Supabase ne s'applique pas à ce backend. C'est à l'API de contrôler ce qu'elle expose.
- Les requêtes n'utilisent pas de requêtes préparées nommées, ce qui rend l'API compatible avec le pooler en mode session (port 5432) comme en mode transaction (port 6543).

## Évolutions du schéma

`db/schema.sql` est le schéma d'origine ; chaque évolution est un fichier de `db/migrations/`, à appliquer **une fois sur Supabase avant de déployer** le backend qui l'utilise (la CI les applique toutes après `schema.sql`).

- `20261227_commandes.sql` : tables `customer`, `orders`, `order_line` (sécurité par ligne activée sans règle : inaccessibles par l'API publique de Supabase) et 10 clients fictifs.
