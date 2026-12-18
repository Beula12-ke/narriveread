-- Add featured_rank and created_at to continue_listening and continue_reading RPCs
-- so book cards can show "Featured" and "New" badges.

create or replace function public.continue_listening(_limit int default 5)
returns table (
  author text,
  book_id uuid,
  chapter_id uuid,
  cover_url text,
  duration_seconds double precision,
  featured_rank integer,
  created_at timestamptz,
  position_seconds double precision,
  progress_pct double precision,
  title text
)
language sql
security definer
set search_path = ''
stable
as $$
  select
    b.author,
    b.id,
    lp.chapter_id,
    b.cover_url,
    bc.duration_seconds,
    b.featured_rank,
    b.created_at,
    lp.position_seconds,
    round(100.0 * lp.position_seconds / nullif(bc.duration_seconds, 0), 2) as progress_pct,
    b.title
  from public.listening_progress lp
  join public.books b on b.id = lp.book_id
  join public.book_chapters bc on bc.id = lp.chapter_id
  where b.status = 'ready'
    and b.review_status = 'approved'
  order by lp.updated_at desc
  limit _limit;
$$;

create or replace function public.continue_reading(_limit int default 5)
returns table (
  author text,
  book_id uuid,
  cover_url text,
  featured_rank integer,
  created_at timestamptz,
  page integer,
  percent double precision,
  title text,
  total_pages integer,
  updated_at timestamptz
)
language sql
security definer
set search_path = ''
stable
as $$
  select
    b.author,
    b.id,
    b.cover_url,
    b.featured_rank,
    b.created_at,
    rp.page,
    rp.percent,
    b.title,
    rp.total_pages,
    rp.updated_at
  from public.reading_progress rp
  join public.books b on b.id = rp.book_id
  where b.status = 'ready'
    and b.review_status = 'approved'
  order by rp.updated_at desc
  limit _limit;
$$;

grant execute on function public.continue_listening(integer) to authenticated;
grant execute on function public.continue_reading(integer) to authenticated;
