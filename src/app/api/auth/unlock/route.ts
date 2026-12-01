import { NextRequest, NextResponse } from "next/server";
import {
  MASTER_SESSION_COOKIE,
  createMasterSessionToken,
  getMasterSessionCookieOptions,
  isMasterPinConfigured,
  parseAndVerifyMasterSessionToken,
  verifyMasterPinInput,
} from "@/lib/masterAuth";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(req: NextRequest) {
  try {
    if (!isMasterPinConfigured()) {
      return NextResponse.json(
        { error: "Master PIN is not configured on the server" },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => null);
    const pin = typeof body?.pin === "string" ? body.pin : "";

    if (!verifyMasterPinInput(pin)) {
      await delay(1000);
      return NextResponse.json({ error: "Invalid Master PIN" }, { status: 401 });
    }

    const token = createMasterSessionToken();
    const { expiresAt } = parseAndVerifyMasterSessionToken(token);

    const res = NextResponse.json({ ok: true, expiresAt });
    res.cookies.set(MASTER_SESSION_COOKIE, token, getMasterSessionCookieOptions());
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to unlock" },
      { status: 500 }
    );
  }
}

