"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Check,
  Clipboard,
  Copy,
  Download,
  FileIcon,
  Lock,
  QrCode,
  RefreshCw,
  Save,
  Trash2,
  Unlock,
  UploadCloud,
} from "lucide-react";

interface BucketFile {
  id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  created_at: string;
}

interface BucketData {
  id: string;
  locked: boolean;
  hasPin: boolean;
  text_note: string;
  expires_at: string | null;
  files: BucketFile[];
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function BucketPage() {
  const params = useParams<{ id: string }>();
  const rawId = typeof params?.id === "string" ? params.id : "";

  const [bucket, setBucket] = useState<BucketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // PIN states
  const [pin, setPin] = useState("");
  const [unlockInput, setUnlockInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [showPinModal, setShowPinModal] = useState(false);

  // Clipboard / Note states
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);

  // Upload states
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Share & QR states
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  const fetchBucket = useCallback(
    async (activePin: string) => {
      if (!rawId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/buckets/${encodeURIComponent(rawId)}`, {
          headers: activePin ? { "x-bucket-pin": activePin } : {},
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load bucket");
        }
        setBucket(data);
        if (!data.locked) {
          setNote(data.text_note || "");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    },
    [rawId]
  );

  useEffect(() => {
    fetchBucket(pin);
  }, [fetchBucket, pin]);

  useEffect(() => {
    if (typeof window !== "undefined" && rawId) {
      const shareUrl = `${window.location.origin}/b/${rawId}`;
      QRCode.toDataURL(shareUrl, { width: 220, margin: 2 })
        .then(setQrDataUrl)
        .catch(() => {});
    }
  }, [rawId]);

  const handleCopyBucketLink = async () => {
    const shareUrl = `${window.location.origin}/b/${rawId}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPin(unlockInput);
    await fetchBucket(unlockInput);
  };

  const handleSaveNote = async () => {
    setSavingNote(true);
    setError(null);
    try {
      const res = await fetch(`/api/buckets/${encodeURIComponent(rawId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(pin ? { "x-bucket-pin": pin } : {}),
        },
        body: JSON.stringify({ text_note: note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save note");
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSavingNote(false);
    }
  };

  const handleSetExpiry = async (hours: number | null) => {
    setError(null);
    try {
      const expiresAt = hours
        ? new Date(Date.now() + hours * 3600 * 1000).toISOString()
        : null;
      const res = await fetch(`/api/buckets/${encodeURIComponent(rawId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(pin ? { "x-bucket-pin": pin } : {}),
        },
        body: JSON.stringify({ expires_at: expiresAt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update expiry");
      await fetchBucket(pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update expiry");
    }
  };

  const handleUpdatePin = async (removePin = false) => {
    setError(null);
    try {
      const res = await fetch(`/api/buckets/${encodeURIComponent(rawId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(pin ? { "x-bucket-pin": pin } : {}),
        },
        body: JSON.stringify({
          new_pin: removePin ? "" : newPinInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update PIN");
      const nextPin = removePin ? "" : newPinInput.trim();
      setPin(nextPin);
      setNewPinInput("");
      setShowPinModal(false);
      await fetchBucket(nextPin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update PIN");
    }
  };

  const uploadSingleFile = async (file: File) => {
    setUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      // Step 1: Request a signed upload URL from our Next.js API
      const urlRes = await fetch(
        `/api/buckets/${encodeURIComponent(rawId)}/upload-url`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(pin ? { "x-bucket-pin": pin } : {}),
          },
          body: JSON.stringify({
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type || "application/octet-stream",
          }),
        }
      );

      const urlData = await urlRes.json();
      if (!urlRes.ok) {
        throw new Error(urlData.error || "Could not prepare upload");
      }

      // Step 2: Upload file directly to Supabase Storage with live progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", urlData.signedUrl, true);
        xhr.setRequestHeader(
          "Content-Type",
          file.type || "application/octet-stream"
        );

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            setUploadProgress(Math.round((event.loaded / event.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Storage upload failed (${xhr.status})`));
          }
        };

        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(file);
      });

      // Step 3: Save file metadata in Postgres
      const saveRes = await fetch(
        `/api/buckets/${encodeURIComponent(rawId)}/files`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(pin ? { "x-bucket-pin": pin } : {}),
          },
          body: JSON.stringify({
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type || "application/octet-stream",
            storagePath: urlData.storagePath,
          }),
        }
      );

      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || "Failed to register uploaded file");
      }

      await fetchBucket(pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (const file of Array.from(fileList)) {
      await uploadSingleFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDownload = async (fileId: string) => {
    try {
      const res = await fetch(
        `/api/buckets/${encodeURIComponent(rawId)}/files/${fileId}`,
        {
          headers: pin ? { "x-bucket-pin": pin } : {},
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to get download link");
      window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    try {
      const res = await fetch(
        `/api/buckets/${encodeURIComponent(rawId)}/files/${fileId}`,
        {
          method: "DELETE",
          headers: pin ? { "x-bucket-pin": pin } : {},
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete file");
      await fetchBucket(pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  if (loading && !bucket) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-2 text-zinc-400">
          <RefreshCw className="h-5 w-5 animate-spin" />
          Loading bucket...
        </div>
      </main>
    );
  }

  if (bucket?.locked) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Bucket Locked</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Enter the PIN to unlock <span className="text-indigo-400">/b/{bucket.id}</span>
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <input
              type="password"
              value={unlockInput}
              onChange={(e) => setUnlockInput(e.target.value)}
              placeholder="Enter PIN"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-center text-sm tracking-widest text-white outline-none focus:border-indigo-500"
            />
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Unlock Bucket
            </button>
          </form>

          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Buckets
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <span>/b/{bucket?.id || rawId}</span>
            {bucket?.hasPin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-400">
                <Lock className="h-3 w-3" /> PIN Protected
              </span>
            )}
          </h1>
          {bucket?.expires_at && (
            <p className="mt-1 text-xs text-zinc-400">
              Auto-deletes on {new Date(bucket.expires_at).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyBucketLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied URL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Link
              </>
            )}
          </button>

          <button
            onClick={() => setShowQr((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            <QrCode className="h-3.5 w-3.5" /> QR Code
          </button>

          <button
            onClick={() => setShowPinModal((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            {bucket?.hasPin ? (
              <>
                <Unlock className="h-3.5 w-3.5" /> Change PIN
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" /> Set PIN
              </>
            )}
          </button>

          <button
            onClick={() => fetchBucket(pin)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 p-2 text-zinc-200 hover:bg-zinc-700"
            title="Refresh"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* QR Code Drawer */}
      {showQr && qrDataUrl && (
        <div className="mb-6 flex flex-col items-center rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 text-center">
          <p className="mb-3 text-xs text-zinc-400">
            Scan with your phone to open this exact bucket
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="Bucket QR Code"
            className="rounded-xl bg-white p-2"
          />
        </div>
      )}

      {/* PIN Settings Drawer */}
      {showPinModal && (
        <div className="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h3 className="text-sm font-semibold text-white">Bucket Security & Auto-Expiry</h3>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value)}
              placeholder="Enter new 4+ char PIN"
              className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
            <button
              onClick={() => handleUpdatePin(false)}
              disabled={newPinInput.trim().length < 4}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              Save PIN
            </button>
            {bucket?.hasPin && (
              <button
                onClick={() => handleUpdatePin(true)}
                className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20"
              >
                Remove PIN
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-4">
            <span className="text-xs text-zinc-400">Auto-delete bucket in:</span>
            {[
              { label: "24 Hours", hours: 24 },
              { label: "7 Days", hours: 24 * 7 },
              { label: "30 Days", hours: 24 * 30 },
              { label: "Never", hours: null },
            ].map((opt) => (
              <button
                key={opt.label}
                onClick={() => handleSetExpiry(opt.hours)}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300 hover:border-indigo-500 hover:text-indigo-300"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`mb-6 cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragActive
            ? "border-indigo-500 bg-indigo-500/10"
            : "border-zinc-700 bg-zinc-900/50 hover:border-zinc-500"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />
        <UploadCloud className="mx-auto mb-3 h-10 w-10 text-indigo-400" />
        <p className="text-sm font-medium text-white">
          {uploading
            ? `Uploading... ${uploadProgress}%`
            : "Click to choose files or drag & drop here"}
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Direct upload to cloud storage (up to 50 MB/file on Supabase Free Tier)
        </p>

        {uploading && (
          <div className="mx-auto mt-4 h-2 max-w-md overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-indigo-500 transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}
      </div>

      {/* Files List */}
      <section className="mb-8 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Uploaded Files ({bucket?.files?.length || 0})
          </h2>
        </div>

        {!bucket?.files || bucket.files.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-500">
            No files in this bucket yet. Upload something above!
          </p>
        ) : (
          <div className="divide-y divide-zinc-800">
            {bucket.files.map((file) => (
              <div
                key={file.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-indigo-400">
                    <FileIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {file.file_name}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {formatBytes(file.file_size)} •{" "}
                      {new Date(file.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownload(file.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                  <button
                    onClick={() => handleDeleteFile(file.id)}
                    className="inline-flex items-center rounded-lg border border-zinc-700 bg-zinc-950 p-1.5 text-zinc-400 hover:border-red-500/40 hover:text-red-400"
                    title="Delete file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shared Clipboard / Notes */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Clipboard className="h-4 w-4 text-emerald-400" />
            Shared Clipboard & Notes
          </h2>
          <button
            onClick={handleSaveNote}
            disabled={savingNote}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {noteSaved ? (
              <>
                <Check className="h-3.5 w-3.5" /> Saved
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />{" "}
                {savingNote ? "Saving..." : "Save Note"}
              </>
            )}
          </button>
        </div>

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={6}
          placeholder="Paste links, text, or code snippets here to share across your devices..."
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
        />
      </section>
    </main>
  );
}
