create table if not exists public.runs (
  id text primary key,
  url text not null,
  status text not null,
  screenshot text,
  created_at timestamptz not null default now()
);

alter table public.runs enable row level security;
