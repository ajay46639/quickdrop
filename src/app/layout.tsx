import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QuickDrop — Personal Bucket & Shared Clipboard",
  description:
    "Upload files, share notes, and access everything from any device using a simple Bucket ID.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-zinc-800/70 bg-zinc-950/60 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-center px-4">
            <p className="inline-flex items-center gap-2 rounded-full border border-zinc-800/80 bg-zinc-900/70 px-4 py-1.5 text-xs text-zinc-400 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              <span>Built by</span>
              <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text font-semibold tracking-wide text-transparent">
                apcreationz
              </span>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
