-- Enable the pgvector extension (run this in Supabase SQL Editor)
create extension if not exists vector;

-- Stores indexed repositories
create table repositories (
  id bigint primary key generated always as identity,
  owner text not null,
  name text not null,
  full_name text not null unique,
  default_branch text not null default 'main',
  indexed_at timestamp with time zone default now(),
  status text not null default 'pending' check (status in ('pending', 'indexing', 'ready', 'error'))
);

-- Stores code chunks with their embeddings
create table chunks (
  id bigint primary key generated always as identity,
  repository_id bigint not null references repositories(id) on delete cascade,
  file_path text not null,
  start_line integer not null,
  end_line integer not null,
  content text not null,
  embedding vector(384) not null,
  created_at timestamp with time zone default now()
);

-- Index for fast similarity search
create index on chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- Index for filtering by repository
create index on chunks (repository_id);

-- Function to search chunks by similarity
create or replace function match_chunks(
  query_embedding vector(384),
  match_repository_id bigint,
  match_count int default 10,
  match_threshold float default 0.3
)
returns table (
  id bigint,
  file_path text,
  start_line integer,
  end_line integer,
  content text,
  similarity float
)
language sql stable
as $$
  select
    chunks.id,
    chunks.file_path,
    chunks.start_line,
    chunks.end_line,
    chunks.content,
    1 - (chunks.embedding <=> query_embedding) as similarity
  from chunks
  where chunks.repository_id = match_repository_id
    and 1 - (chunks.embedding <=> query_embedding) > match_threshold
  order by chunks.embedding <=> query_embedding
  limit match_count;
$$;
