import { NextResponse } from "next/server";
import { getDb, driverName } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    return NextResponse.json({ ok: true, driver: driverName(), ...db });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}
