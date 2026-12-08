// MeetMyMitra shared store.
//
// REAL shared backend: one JSON document held server-side, so every visitor
// (any browser, any device) reads and writes the SAME bookings, chats,
// applications, SOS alerts and subscriptions.
//
// Driver selection:
//  - Vercel Blob (production on Vercel): BLOB_READ_WRITE_TOKEN is set on the
//    Vercel project by the `meetmymitra-db` Blob store. One document,
//    `meetmymitra-db.json`, private access.
//  - Local dev (no token): a JSON file on disk, LOCAL_DB_PATH or
//    /tmp/meetmymitra-db.json. Never committed.
//
// Honest limit: this is read-modify-write on one document, serialised by an
// in-process queue per serverless instance. Two truly simultaneous writes
// from different instances can race and one can be lost. That is fine for
// demo / early pilot scale. The proper upgrade is Supabase Postgres with
// row-level tables — see README.md "Supabase migration" for the exact SQL
// and env vars. Do NOT present this store as a relational database.
//
// Razorpay is NOT live: escrow is a status field only, labelled demo.

import { head, put } from "@vercel/blob";
import fs from "node:fs/promises";
import path from "node:path";
import { seedState } from "./seed.js";

const BLOB_KEY = "meetmymitra-db.json";

function useBlob() {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

function localPath() {
  return process.env.LOCAL_DB_PATH || path.join("/tmp", "meetmymitra-db.json");
}

async function readBlob() {
  try {
    const meta = await head(BLOB_KEY);
    const res = await fetch(meta.downloadUrl, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    const m = String(e?.message || e);
    if (e?.status === 404 || e?.status === "404" || m.includes("404") || m.includes("does not exist")) return null;
    throw e;
  }
}

async function writeBlob(db) {
  await put(BLOB_KEY, JSON.stringify(db), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

async function readLocal() {
  try {
    const raw = await fs.readFile(localPath(), "utf8");
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

async function writeLocal(db) {
  await fs.writeFile(localPath(), JSON.stringify(db, null, 2), "utf8");
}

async function readRaw() {
  const db = useBlob() ? await readBlob() : await readLocal();
  return db;
}

async function writeRaw(db) {
  if (useBlob()) await writeBlob(db);
  else await writeLocal(db);
}

// Serialise read-modify-write inside one instance.
let queue = Promise.resolve();

export async function getDb() {
  const db = await readRaw();
  if (db && Array.isArray(db.companions)) return db;
  const seeded = seedState();
  await writeRaw(seeded);
  return seeded;
}

export function updateDb(fn) {
  const run = queue.then(async () => {
    const db = await getDb();
    const out = fn(db) ?? db;
    await writeRaw(out);
    return out;
  });
  // Keep the queue alive even if one update throws.
  queue = run.catch(() => {});
  return run;
}

export function driverName() {
  return useBlob() ? "vercel-blob" : "local-file";
}
