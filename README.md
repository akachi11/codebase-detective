# Codebase Detective

Paste a GitHub repository link. Ask questions. Get answers citing exact files and lines.

A RAG-powered (Retrieval-Augmented Generation) tool that ingests any public GitHub repository, chunks and embeds the source code, then lets you have a conversation about it — with every answer grounded in the actual code and citing specific file paths and line numbers.

## How It Works

```
GitHub Repo → Fetch Files → Chunk (60-line windows) → Embed (all-MiniLM-L6-v2)
                                                            ↓
                                                    Store in pgvector
                                                            ↓
User Question → Embed Query → Similarity Search → Top 10 Chunks → LLM → Answer with Citations
```

1. **Ingest** — The app fetches the repository tree via the GitHub API, filters to code files, and splits each file into 60-line chunks with 10-line overlap to avoid cutting mid-function.
2. **Embed** — Each chunk is embedded into a 384-dimensional vector using `all-MiniLM-L6-v2`, running locally via Transformers.js (zero API cost).
3. **Store** — Vectors are stored in Supabase with the pgvector extension, indexed with IVFFlat for fast cosine similarity search.
4. **Search** — When you ask a question, it's embedded with the same model, and the top 10 most similar chunks are retrieved.
5. **Answer** — The retrieved chunks are sent as context to Groq's LLM, which generates an answer citing exact `file_path:line_number` references.

## Tech Stack

- **Frontend** — Next.js, Tailwind CSS, GSAP animations
- **Database** — Supabase with pgvector extension
- **Embeddings** — Transformers.js (all-MiniLM-L6-v2, 384 dimensions, runs locally)
- **LLM** — Groq (free tier)
- **APIs** — GitHub REST API

**Total cost: $0** — Every component runs on a free tier.

## Getting Started

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com) project (free tier)
- A [Groq](https://console.groq.com) API key (free tier)
- A [GitHub Personal Access Token](https://github.com/settings/tokens) (for higher API rate limits)

### 1. Clone and install

```bash
git clone https://github.com/akachi11/codebase-detective.git
```

```bash
cd codebase-detective && npm install
```

### 2. Set up Supabase

Enable the **pgvector** extension in your Supabase dashboard (Database → Extensions → search "vector" → Enable).

Then run the schema in the SQL Editor (Database → SQL Editor → New Query):

```sql
create extension if not exists vector;

create table repositories (
  id bigint primary key generated always as identity,
  owner text not null,
  name text not null,
  full_name text not null unique,
  default_branch text not null default 'main',
  indexed_at timestamp with time zone default now(),
  status text not null default 'pending'
    check (status in ('pending', 'indexing', 'ready', 'error'))
);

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

create index on chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);
create index on chunks (repository_id);

create or replace function match_chunks(
  query_embedding vector(384),
  match_repository_id bigint,
  match_count int default 10,
  match_threshold float default 0.3
)
returns table (
  id bigint, file_path text, start_line integer,
  end_line integer, content text, similarity float
)
language sql stable
as $$
  select chunks.id, chunks.file_path, chunks.start_line,
    chunks.end_line, chunks.content,
    1 - (chunks.embedding <=> query_embedding) as similarity
  from chunks
  where chunks.repository_id = match_repository_id
    and 1 - (chunks.embedding <=> query_embedding) > match_threshold
  order by chunks.embedding <=> query_embedding
  limit match_count;
$$;
```

### 3. Configure environment

Create `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
GROQ_API_KEY=your-groq-key
GITHUB_TOKEN=your-github-pat
```

### 4. Run

Start both servers (two terminal tabs):

```bash
npm run embed
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), paste a GitHub repo URL, and start asking questions.

## Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── chat/route.ts      # Question → embed → search → LLM → answer
│   │   ├── ingest/route.ts    # URL → fetch → chunk → embed → store
│   │   └── status/route.ts    # Check if repo is already indexed
│   ├── globals.css            # Dark theme, custom scrollbar
│   ├── layout.tsx             # Root layout with Geist fonts
│   └── page.tsx               # Client router (Hero ↔ Chat)
├── components/
│   ├── Chat.tsx               # Chat interface with markdown rendering
│   ├── Hero.tsx               # Landing page with GSAP animations
│   └── SourceCard.tsx         # Expandable code citations with syntax highlighting
└── lib/
    ├── chunker.ts             # 60-line chunks with 10-line overlap
    ├── embeddings.ts          # Calls the sidecar embedding server
    ├── github.ts              # GitHub API (tree fetch, file decode)
    ├── groq.ts                # Groq LLM (direct fetch, no SDK)
    ├── rate-limit.ts          # In-memory rate limiting
    └── supabase.ts            # Supabase client
embed-server.mjs               # Standalone embedding server (Transformers.js)
```

## Deployment

The app has two processes: the Next.js app and the embedding server.

**Next.js app** → Deploy to [Vercel](https://vercel.com) (free tier). Set the env vars in the Vercel dashboard.

**Embedding server** → Deploy to [Render](https://render.com) (free tier) using the included `embed-server.Dockerfile`. Set the `EMBED_URL` env var in Vercel to point to your Render service URL.

## License

MIT
