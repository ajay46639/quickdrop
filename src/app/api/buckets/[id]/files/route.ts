import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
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

    const { fileName, fileSize, mimeType, storagePath } = await req.json();

    if (!fileName || !storagePath) {
      return NextResponse.json(
        { error: "fileName and storagePath are required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("files")
      .insert({
        bucket_id: bucketId,
        file_name: fileName,
        file_size: Number(fileSize) || 0,
        mime_type: mimeType || "application/octet-stream",
        storage_path: storagePath,
      })
      .select("id, file_name, file_size, mime_type, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ file: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
