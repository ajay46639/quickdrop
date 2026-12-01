import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/supabase";
import { normalizeBucketId, verifyPin } from "@/lib/security";
import { verifyMasterSession } from "@/lib/masterAuth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const { id: rawId, fileId } = await context.params;
    const bucketId = normalizeBucketId(rawId);
    const supabase = getSupabaseAdmin();

    const { data: bucket } = await supabase
      .from("buckets")
      .select("id, pin_hash")
      .eq("id", bucketId)
      .maybeSingle();

    if (bucket?.pin_hash) {
      const providedPin = req.headers.get("x-bucket-pin") || "";
      if (!providedPin || !verifyPin(providedPin, bucket.pin_hash)) {
        return NextResponse.json({ error: "Invalid PIN" }, { status: 403 });
      }
    }

    const { data: file, error } = await supabase
      .from("files")
      .select("id, file_name, storage_path")
      .eq("id", fileId)
      .eq("bucket_id", bucketId)
      .single();

    if (error || !file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(file.storage_path, 300, {
        download: file.file_name,
      });

    if (signErr || !signed) {
      return NextResponse.json(
        { error: signErr?.message || "Failed to sign download URL" },
        { status: 500 }
      );
    }

    return NextResponse.json({ downloadUrl: signed.signedUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; fileId: string }> }
) {
  if (!verifyMasterSession(req)) {
    return NextResponse.json(
      { error: "Master PIN required", code: "MASTER_PIN_REQUIRED" },
      { status: 401 }
    );
  }

  try {
    const { id: rawId, fileId } = await context.params;
    const bucketId = normalizeBucketId(rawId);
    const supabase = getSupabaseAdmin();

    const { data: bucket } = await supabase
      .from("buckets")
      .select("id, pin_hash")
      .eq("id", bucketId)
      .maybeSingle();

    if (bucket?.pin_hash) {
      const providedPin = req.headers.get("x-bucket-pin") || "";
      if (!providedPin || !verifyPin(providedPin, bucket.pin_hash)) {
        return NextResponse.json({ error: "Invalid PIN" }, { status: 403 });
      }
    }

    const { data: file, error } = await supabase
      .from("files")
      .select("id, storage_path")
      .eq("id", fileId)
      .eq("bucket_id", bucketId)
      .single();

    if (error || !file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    await supabase.storage.from(STORAGE_BUCKET).remove([file.storage_path]);
    await supabase.from("files").delete().eq("id", file.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
