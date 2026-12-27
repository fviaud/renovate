-- Commandes : tables customer, orders et order_line, et les 10 clients de démonstration.
-- À appliquer une fois sur Supabase AVANT de déployer le backend qui les utilise.
-- Additive : ne touche pas aux tables category et product.

create table public.customer (
  id bigint generated always as identity primary key,
  first_name text not null,
  last_name text not null,
  email text not null unique,
  phone text,
  city text,
  company text,
  created_at timestamptz not null default now()
);

-- « order » est un mot réservé en SQL : la table s'appelle orders.
create table public.orders (
  id bigint generated always as identity primary key,
  customer_id bigint not null references public.customer(id) on delete restrict,
  status text not null default 'validee' check (status in ('validee', 'annulee')),
  created_at timestamptz not null default now()
);

-- Le nom et le prix du produit sont recopiés dans la ligne : la commande garde
-- ses montants même si le produit est modifié ou supprimé ensuite.
create table public.order_line (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.product(id) on delete set null,
  product_name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0)
);

create index orders_customer_id_idx on public.orders(customer_id);
create index order_line_order_id_idx on public.order_line(order_id);
create index order_line_product_id_idx on public.order_line(product_id);

-- Données personnelles : sécurité par ligne activée SANS règle, donc aucun accès
-- par l'API publique de Supabase. Seul le backend (utilisateur postgres) y accède.
alter table public.customer enable row level security;
alter table public.orders enable row level security;
alter table public.order_line enable row level security;

-- Clients FICTIFS : noms inventés, e-mails en example.com, numéros de la tranche
-- 06 39 98 réservée par l'Arcep à la fiction.
insert into public.customer (first_name, last_name, email, phone, city, company, created_at) values
  ('Camille', 'Durand', 'camille.durand@example.com', '06 39 98 12 04', 'Lyon', null, '2025-02-14'),
  ('Julien', 'Moreau', 'julien.moreau@example.com', '06 39 98 27 51', 'Nantes', 'Atelier Moreau', '2025-03-02'),
  ('Sophie', 'Lefèvre', 'sophie.lefevre@example.com', '06 39 98 33 18', 'Bordeaux', null, '2025-04-21'),
  ('Thomas', 'Garnier', 'thomas.garnier@example.com', '06 39 98 45 90', 'Lille', 'Garnier & Fils', '2025-05-09'),
  ('Léa', 'Rousseau', 'lea.rousseau@example.com', '06 39 98 52 36', 'Toulouse', null, '2025-06-30'),
  ('Nicolas', 'Fontaine', 'nicolas.fontaine@example.com', '06 39 98 61 72', 'Strasbourg', null, '2025-08-17'),
  ('Manon', 'Chevalier', 'manon.chevalier@example.com', '06 39 98 70 25', 'Rennes', 'Studio Chevalier', '2025-09-05'),
  ('Hugo', 'Blanchard', 'hugo.blanchard@example.com', '06 39 98 84 63', 'Marseille', null, '2025-10-12'),
  ('Chloé', 'Perrin', 'chloe.perrin@example.com', '06 39 98 91 47', 'Montpellier', null, '2025-11-28'),
  ('Antoine', 'Lemaire', 'antoine.lemaire@example.com', '06 39 98 08 39', 'Nice', 'Lemaire Conseil', '2026-01-19');
