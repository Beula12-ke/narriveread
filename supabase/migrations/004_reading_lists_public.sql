alter table public.reading_lists
  add column if not exists is_public boolean not null default false;

create or replace function public.is_cover_in_public_list(object_name text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.reading_list_items i
    join public.reading_lists l on l.id = i.list_id
    join public.books b on b.id = i.book_id
    where l.is_public
      and b.cover_url = object_name
  );
$$;

grant execute on function public.is_cover_in_public_list(text) to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'reading_lists'
      and policyname = 'Public reading lists are visible to everyone'
  ) then
    create policy "Public reading lists are visible to everyone"
      on public.reading_lists
      for select
      to anon, authenticated
      using (is_public = true);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'reading_list_items'
      and policyname = 'Items in public reading lists are visible to everyone'
  ) then
    create policy "Items in public reading lists are visible to everyone"
      on public.reading_list_items
      for select
      to anon, authenticated
      using (
        exists (
          select 1
          from public.reading_lists l
          where l.id = reading_list_items.list_id
            and l.is_public
        )
      );
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'books'
      and policyname = 'Books in public reading lists are visible to everyone'
  ) then
    create policy "Books in public reading lists are visible to everyone"
      on public.books
      for select
      to anon, authenticated
      using (
        exists (
          select 1
          from public.reading_list_items i
          join public.reading_lists l on l.id = i.list_id
          where i.book_id = books.id
            and l.is_public
        )
      );
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Covers for public reading lists are visible to everyone'
  ) then
    create policy "Covers for public reading lists are visible to everyone"
      on storage.objects
      for select
      to anon, authenticated
      using (
        bucket_id = 'book-covers'
        and public.is_cover_in_public_list(storage.objects.name)
      );
  end if;
end;
$$;