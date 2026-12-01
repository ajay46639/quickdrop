import { NextRequest, NextResponse } from "next/server";
import { getMasterSessionStatus } from "@/lib/masterAuth";

export async function GET(req: NextRequest) {
  const { unlocked, expiresAt } = getMasterSessionStatus(req);
  return NextResponse.json({ unlocked, expiresAt });
}

