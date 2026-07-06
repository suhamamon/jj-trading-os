-- J.J. Technical Trading OS v1 スキーマ
-- SupabaseのSQL Editorにこのファイル全体を貼り付けて実行してください

create table if not exists watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  asset_class text not null,          -- 'crypto' | 'jp_stock' | 'us_stock' | 'etf_jp' | 'etf_us'
  symbol text not null,
  name text not null,
  created_at timestamptz default now(),
  unique(user_id, asset_class, symbol)
);
alter table watchlist enable row level security;
create policy "watchlist_own" on watchlist
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  symbol text not null,
  asset_class text not null,
  direction text not null check (direction in ('long','short')),
  entry_price numeric not null,
  exit_price numeric,
  entry_at timestamptz default now(),
  exit_at timestamptz,
  memo text default '',
  emotion int check (emotion between 1 and 5),
  tags text[] default '{}',
  signal_score int,                    -- 記録時のシグナルスコア(スナップショット)
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz default now()
);
alter table journal enable row level security;
create policy "journal_own" on journal
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists journal_user_idx on journal(user_id, created_at desc);
