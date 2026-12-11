import { NextResponse } from "next/server";
import { getDb, driverName } from "@/lib/store";
import { publicUser, sessionUser } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const db = await getDb();
    const me = sessionUser(db, req);
    // Never leak password hashes, session tokens, or email OTP hashes.
    const { users, sessions, emailOtps, ...rest } = db;
    return NextResponse.json({
      ok: true, driver: driverName(), config: CONFIG, me: publicUser(me),
      users: (users || []).map(publicUser), ...rest,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}
