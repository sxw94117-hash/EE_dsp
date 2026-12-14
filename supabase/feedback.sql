begin;

create table public.feedback_comments (
  id bigint generated always as identity primary key,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 20),
  body text not null check (char_length(btrim(body)) between 5 and 1000),
  exercise_id text check (exercise_id ~ '^e[0-9]{2,6}$'),
  created_at timestamptz not null default now()
);

create table public.feedback_likes (
  comment_id bigint not null references public.feedback_comments(id) on delete cascade,
  voter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (comment_id, voter_id)
);
create index feedback_likes_voter_idx on public.feedback_likes (voter_id);

alter table public.feedback_comments enable row level security;
alter table public.feedback_likes enable row level security;

revoke all on public.feedback_comments, public.feedback_likes from public, anon, authenticated;
grant insert (nickname, body, exercise_id)
  on public.feedback_comments to authenticated;
grant select (comment_id, voter_id), insert (comment_id), delete
  on public.feedback_likes to authenticated;

create policy own_comments_insert on public.feedback_comments for insert to authenticated
  with check ((select auth.uid()) = author_id);

create policy own_likes_read on public.feedback_likes for select to authenticated
  using ((select auth.uid()) = voter_id);
create policy own_likes_insert on public.feedback_likes for insert to authenticated
  with check ((select auth.uid()) = voter_id);
create policy own_likes_delete on public.feedback_likes for delete to authenticated
  using ((select auth.uid()) = voter_id);

-- This owner-run view is the public projection. It never exposes account IDs.
create view public.feedback_feed with (security_barrier = true) as
select c.id, c.nickname, c.body, c.exercise_id, c.created_at,
  coalesce(v.like_count, 0) as like_count,
  coalesce(v.liked, false) as liked
from public.feedback_comments c
left join (
  select comment_id, count(*) as like_count,
    bool_or(voter_id = (select auth.uid())) as liked
  from public.feedback_likes group by comment_id
) v on v.comment_id = c.id;

revoke all on public.feedback_feed from public, anon, authenticated;
grant select on public.feedback_feed to anon, authenticated;
commit;
