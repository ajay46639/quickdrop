"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FolderUp,
  Shuffle,
  ArrowRight,
  Clock,
  ShieldCheck,
  Clipboard,
  Trash2,
} from "lucide-react";

function generateRandomId(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function HomePage() {
  const router = useRouter();
  const [bucketId, setBucketId] = useState("");
  const [recentBuckets, setRecentBuckets] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("quickdrop_recent");
      if (saved) {
        setRecentBuckets(JSON.parse(saved));
      }
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const openBucket = (idToOpen: string) => {
    const clean = idToOpen
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    const target = clean || generateRandomId();

    try {
      const updated = [target, ...recentBuckets.filter((b) => b !== target)].slice(0, 6);
      localStorage.setItem("quickdrop_recent", JSON.stringify(updated));
    } catch {
      // ignore
    }

    router.push(`/b/${target}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    openBucket(bucketId);
  };

  const clearRecent = () => {
    setRecentBuckets([]);
    try {
      localStorage.removeItem("quickdrop_recent");
    } catch {
      // ignore
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-12">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
          <FolderUp className="h-7 w-7" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          QuickDrop Bucket
        </h1>
        <p className="mt-2 text-sm text-zinc-400 sm:text-base">
          Enter any Bucket ID to upload files, sync clipboard notes, and access them from any device.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl backdrop-blur">
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-sm font-medium text-zinc-300">
            Bucket ID (Create new or open existing)
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
                /b/
              </span>
              <input
                type="text"
                value={bucketId}
                onChange={(e) => setBucketId(e.target.value)}
                placeholder="e.g. my-notes-2026 (or leave blank)"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-3 pl-10 pr-4 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="button"
              onClick={() => setBucketId(generateRandomId())}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
              title="Generate Random ID"
            >
              <Shuffle className="h-4 w-4" />
              Random
            </button>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Open Bucket
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {recentBuckets.length > 0 && (
          <div className="mt-6 border-t border-zinc-800 pt-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-zinc-400">
                <Clock className="h-3.5 w-3.5" />
                Recent Buckets
              </span>
              <button
                onClick={clearRecent}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recentBuckets.map((id) => (
                <button
                  key={id}
                  onClick={() => openBucket(id)}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-indigo-500/50 hover:text-indigo-300"
                >
                  /b/{id}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
          <FolderUp className="mb-2 h-5 w-5 text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">Direct Uploads</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Uploads bypass Vercel limits directly to cloud storage with live progress.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
          <Clipboard className="mb-2 h-5 w-5 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Shared Clipboard</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Save links, code snippets, or quick notes right alongside your files.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
          <ShieldCheck className="mb-2 h-5 w-5 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">PIN & Auto-Expiry</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Optionally lock any bucket with a PIN and set automatic cleanup timers.
          </p>
        </div>
      </div>
    </main>
  );
}
