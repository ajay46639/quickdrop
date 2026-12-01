import { NextResponse } from "next/server";
import {
  MASTER_SESSION_COOKIE,
  getMasterSessionCookieOptions,
} from "@/lib/masterAuth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(MASTER_SESSION_COOKIE, "", getMasterSessionCookieOptions(0));
  return res;
}

