-- Run this entire script inside Supabase Dashboard -> SQL Editor -> New Query

-- 1. Buckets table (stores each ID room, optional PIN hash, shared clipboard text, and expiry)
CREATE TABLE IF NOT EXISTS public.buckets (
  id TEXT PRIMARY KEY,
  pin_hash TEXT DEFAULT NULL,
  text_note TEXT DEFAULT '',
  expires_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Files table (stores metadata for files uploaded into each bucket)
CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id TEXT NOT NULL REFERENCES public.buckets(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  storage_path TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Helpful indexes for fast lookups and cleanup
CREATE INDEX IF NOT EXISTS idx_files_bucket_id ON public.files(bucket_id);
CREATE INDEX IF NOT EXISTS idx_buckets_expires_at ON public.buckets(expires_at);

-- 4. Enable Row Level Security (keeps tables locked from public anon access;
--    our Next.js server routes securely access them using SUPABASE_SERVICE_ROLE_KEY)
ALTER TABLE public.buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
