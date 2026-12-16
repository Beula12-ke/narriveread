create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid references public.books(id),
  plan_id uuid references public.subscription_plans(id),
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'KES',
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'refunded')),
  provider text not null default 'manual',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.purchases
  add column if not exists paid_at timestamptz,
  add column if not exists provider text not null default 'manual';

create index if not exists purchases_user_id_created_at_idx
  on public.purchases (user_id, created_at desc);

alter table public.purchases enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'purchases'
      and policyname = 'Users can read their own purchases'
  ) then
    create policy "Users can read their own purchases"
      on public.purchases
      for select
      to authenticated
      using (auth.uid() = user_id);
  end if;
end;
$$;