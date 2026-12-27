-- Schéma des tables lues par le backend (identique à celui du projet Supabase).
-- Les évolutions ultérieures sont dans migrations/ (appliquées après ce fichier).
-- Sert à la CI, qui lance l'API contre une base Postgres de test.
-- Sur Supabase, la sécurité par ligne (RLS) et ses règles sont aussi activées
-- sur ces tables ; elles ne s'appliquent pas au backend (utilisateur postgres).

create table public.category (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table public.product (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  price numeric(10,2) not null default 0 check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  category_id bigint references public.category(id) on delete set null,
  created_at timestamptz not null default now()
);

create index product_category_id_idx on public.product(category_id);
