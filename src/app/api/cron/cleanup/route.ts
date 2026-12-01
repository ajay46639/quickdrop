import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, STORAGE_BUCKET } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get("authorization");
      if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const { data: expiredBuckets, error } = await supabase
      .from("buckets")
      .select("id")
      .not("expires_at", "is", null)
      .lt("expires_at", nowIso);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let deletedFilesCount = 0;

    for (const bucket of expiredBuckets || []) {
      const { data: files } = await supabase
        .from("files")
        .select("storage_path")
        .eq("bucket_id", bucket.id);

      if (files && files.length > 0) {
        const paths = files.map((f) => f.storage_path);
        await supabase.storage.from(STORAGE_BUCKET).remove(paths);
        deletedFilesCount += paths.length;
      }

      await supabase.from("buckets").delete().eq("id", bucket.id);
    }

    return NextResponse.json({
      ok: true,
      deletedBuckets: expiredBuckets?.length || 0,
      deletedFiles: deletedFilesCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cleanup failed" },
      { status: 500 }
    );
  }
}
