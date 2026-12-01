import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { hashPin, normalizeBucketId, verifyPin } from "@/lib/security";
import { verifyMasterSession } from "@/lib/masterAuth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const bucketId = normalizeBucketId(rawId);
    if (!bucketId) {
      return NextResponse.json({ error: "Invalid bucket ID" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: bucket, error } = await supabase
      .from("buckets")
      .select("id, pin_hash, text_note, expires_at")
      .eq("id", bucketId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // If bucket doesn't exist yet, return an empty virtual bucket ready to use
    if (!bucket) {
      return NextResponse.json({
        id: bucketId,
        locked: false,
        hasPin: false,
        text_note: "",
        expires_at: null,
        files: [],
      });
    }

    // Check expiry
    if (bucket.expires_at && new Date(bucket.expires_at) < new Date()) {
      return NextResponse.json({
        id: bucketId,
        locked: false,
        hasPin: false,
        text_note: "",
        expires_at: null,
        files: [],
      });
    }

    // Check PIN if protected
    if (bucket.pin_hash) {
      const providedPin = req.headers.get("x-bucket-pin") || "";
      if (!providedPin || !verifyPin(providedPin, bucket.pin_hash)) {
        return NextResponse.json({
          id: bucketId,
          locked: true,
          hasPin: true,
          text_note: "",
          expires_at: bucket.expires_at,
          files: [],
        });
      }
    }

    const { data: files, error: filesError } = await supabase
      .from("files")
      .select("id, file_name, file_size, mime_type, created_at")
      .eq("bucket_id", bucketId)
      .order("created_at", { ascending: false });

    if (filesError) {
      return NextResponse.json({ error: filesError.message }, { status: 500 });
    }

    return NextResponse.json({
      id: bucket.id,
      locked: false,
      hasPin: Boolean(bucket.pin_hash),
      text_note: bucket.text_note || "",
      expires_at: bucket.expires_at,
      files: files || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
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
    const body = await req.json();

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
    }

    const updates: Record<string, unknown> = {
      id: bucketId,
      updated_at: new Date().toISOString(),
    };

    if (typeof body.text_note === "string") {
      updates.text_note = body.text_note;
    }

    if ("expires_at" in body) {
      updates.expires_at = body.expires_at;
    }

    if ("new_pin" in body) {
      updates.pin_hash =
        typeof body.new_pin === "string" && body.new_pin.trim().length >= 4
          ? hashPin(body.new_pin.trim())
          : null;
    }

    const { error } = await supabase
      .from("buckets")
      .upsert(updates, { onConflict: "id" });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
