import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/supabase";
import { normalizeBucketId, verifyPin } from "@/lib/security";
import { verifyMasterSession } from "@/lib/masterAuth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyMasterSession(req)) {
    return NextResponse.json(
      { error: "Master PIN required", code: "MASTER_PIN_REQUIRED" },
      { status: 401 }
    );
  }

  try {
    const { id: rawId } = await context.params;
    const bucketId = normalizeBucketId(rawId);
    if (!bucketId) {
      return NextResponse.json({ error: "Invalid bucket ID" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { fileName } = await req.json();

    if (!fileName || typeof fileName !== "string") {
      return NextResponse.json({ error: "fileName is required" }, { status: 400 });
    }

    // Ensure bucket exists (or verify PIN if it already exists)
    const { data: existing } = await supabase
      .from("buckets")
      .select("id, pin_hash")
      .eq("id", bucketId)
      .maybeSingle();

    if (existing?.pin_hash) {
      const providedPin = req.headers.get("x-bucket-pin") || "";
      if (!providedPin || !verifyPin(providedPin, existing.pin_hash)) {
        return NextResponse.json({ error: "Invalid PIN" }, { status: 403 });
      }
    } else if (!existing) {
      await supabase.from("buckets").insert({ id: bucketId });
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const uniqueKey = `${crypto.randomUUID()}-${safeName}`;
    const storagePath = `${bucketId}/${uniqueKey}`;

    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUploadUrl(storagePath);

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Failed to create upload URL" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      storagePath,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
