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
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        {children}
      </body>
    </html>
  );
}
