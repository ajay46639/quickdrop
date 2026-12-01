"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, Lock, ShieldCheck, Unlock, X } from "lucide-react";

interface MasterPinBarProps {
  modalOpen?: boolean;
  onModalOpenChange?: (open: boolean) => void;
  onStatusChange?: (unlocked: boolean, expiresAt: number | null) => void;
  onUnlocked?: () => void;
  promptReason?: string | null;
  refreshTrigger?: number;
  className?: string;
}

function getRemainingMinutes(expiresAt: number | null, now: number): number {
  if (!expiresAt || expiresAt <= now) return 0;
  return Math.max(1, Math.floor((expiresAt - now) / 60000));
}

export default function MasterPinBar({
  modalOpen,
  onModalOpenChange,
  onStatusChange,
  onUnlocked,
  promptReason,
  refreshTrigger = 0,
  className = "",
}: MasterPinBarProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = typeof modalOpen === "boolean";
  const isOpen = isControlled ? modalOpen : internalOpen;

  const [pinInput, setPinInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [locking, setLocking] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onModalOpenChange?.(next);
      if (!next) {
        setPinInput("");
        setModalError(null);
      }
    },
    [isControlled, onModalOpenChange]
  );

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const nextUnlocked = Boolean(data.unlocked);
      const nextExpiresAt = typeof data.expiresAt === "number" ? data.expiresAt : null;
      setUnlocked(nextUnlocked);
      setExpiresAt(nextExpiresAt);
      setNow(Date.now());
      setStatusLoaded(true);
      onStatusChange?.(nextUnlocked, nextExpiresAt);
    } catch {
      setStatusLoaded(true);
    }
  }, [onStatusChange]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus, refreshTrigger]);

  useEffect(() => {
    if (!unlocked || !expiresAt) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= expiresAt) {
        setUnlocked(false);
        setExpiresAt(null);
        onStatusChange?.(false, null);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [unlocked, expiresAt, onStatusChange]);

  useEffect(() => {
    if (isOpen) {
      setModalError(null);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, submitting, setOpen]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput || submitting) return;

    setSubmitting(true);
    setModalError(null);

    try {
      const res = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();

      if (!res.ok) {
        setModalError(data.error || "Invalid Master PIN");
        setPinInput("");
        inputRef.current?.focus();
        return;
      }

      const nextExpiresAt = typeof data.expiresAt === "number" ? data.expiresAt : null;
      setUnlocked(true);
      setExpiresAt(nextExpiresAt);
      setNow(Date.now());
      setStatusLoaded(true);
      setPinInput("");
      setOpen(false);
      onStatusChange?.(true, nextExpiresAt);
      onUnlocked?.();
    } catch {
      setModalError("Network error while verifying PIN");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLockNow = async () => {
    if (locking) return;
    setLocking(true);
    try {
      await fetch("/api/auth/lock", { method: "POST" });
      setUnlocked(false);
      setExpiresAt(null);
      onStatusChange?.(false, null);
    } finally {
      setLocking(false);
    }
  };

  const remainingMinutes = getRemainingMinutes(expiresAt, now);

  return (
    <>
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
          unlocked
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
            : "border-zinc-800 bg-zinc-900/80 text-zinc-300"
        } ${className}`}
      >
        <div className="flex items-center gap-2">
          {unlocked ? (
            <>
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="font-medium text-emerald-300">
                Unlocked ({remainingMinutes}m)
              </span>
              <span className="hidden text-emerald-200/70 sm:inline">
                • Uploads & edits enabled for 1 hour
              </span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="font-medium text-zinc-200">
                {statusLoaded ? "Read-only mode" : "Checking session..."}
              </span>
              <span className="hidden text-zinc-400 sm:inline">
                • Master PIN required to upload or edit
              </span>
            </>
          )}
        </div>

        <div>
          {unlocked ? (
            <button
              type="button"
              onClick={handleLockNow}
              disabled={locking}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-zinc-950/70 px-3 py-1.5 font-medium text-emerald-200 transition hover:border-red-500/50 hover:bg-red-500/15 hover:text-red-200 disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              {locking ? "Locking..." : "Lock Now"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white transition hover:bg-indigo-500"
            >
              <Unlock className="h-3.5 w-3.5" />
              Unlock to Upload
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!submitting) setOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Master PIN Required
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {promptReason || "Unlock uploads & edits for 1 hour"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!submitting) setOpen(false);
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUnlockSubmit} className="space-y-3">
              <input
                ref={inputRef}
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Master PIN"
                autoComplete="current-password"
                disabled={submitting}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-center text-sm tracking-widest text-white placeholder-zinc-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
              />

              {modalError && (
                <p className="text-center text-xs text-red-400">{modalError}</p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={submitting}
                  className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!pinInput || submitting}
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {submitting ? "Verifying..." : "Unlock (1h)"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

