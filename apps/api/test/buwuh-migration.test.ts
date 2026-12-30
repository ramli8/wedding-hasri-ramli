import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createDb } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrate.js";
import { TEST_DATABASE_URL } from "./helpers.js";

/**
 * Migrasi amplop buwuh pada data yang sudah ada: database terpisah dibawa ke keadaan sebelum
 * migrasinya, diisi catatan lama, lalu dinaikkan.
 */
const TARGET = "amplop_buwuh";
const url = new URL(TEST_DATABASE_URL);
const name = `${url.pathname.slice(1)}_migrasi`;
url.pathname = `/${name}`;
const dir = mkdtempSync(join(tmpdir(), "migrasi-"));

async function recreate(create: boolean) {
  const server = new URL(url);
  server.pathname = "/postgres";
  const client = postgres(server.toString(), { max: 1, onnotice: () => {} });
  await client.unsafe(`drop database if exists "${name}" with (force)`);
  if (create) await client.unsafe(`create database "${name}"`);
  await client.end();
}

beforeAll(() => recreate(true), 60_000);
afterAll(async () => {
  rmSync(dir, { recursive: true, force: true });
  await recreate(false);
}, 60_000);

it("uang lama menjadi amplop yang diterima, selain itu tidak ada yang berubah", async () => {
  cpSync("drizzle", dir, { recursive: true });
  const journalPath = join(dir, "meta/_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as { entries: { tag: string }[] };
  const at = journal.entries.findIndex((entry) => entry.tag.endsWith(TARGET));
  expect(at).toBeGreaterThan(0);
  writeFileSync(journalPath, JSON.stringify({ ...journal, entries: journal.entries.slice(0, at) }));

  const { db, close } = createDb(url.toString());
  try {
    await runMigrations(db, dir);
    await db.execute(
      sql.raw(`insert into buwuh_entries (id, name, address, amount, items, version, recorded_at, edited_at, deleted_at) values
        ('01980000-0000-7000-8000-000000000001', 'Pak Karto', 'Krajan', 50000, '[]', 2, '2026-12-01T03:04:05.678Z', '2026-12-02T00:00:00Z', null),
        ('01980000-0000-7000-8000-000000000002', 'Bu Siti', null, 0, '[{"name":"Gula","quantity":3,"unit":"kg"}]', 1, '2026-12-01T04:00:00Z', null, null),
        ('01980000-0000-7000-8000-000000000003', '', null, 0, '[]', 3, '2026-12-01T05:00:00Z', null, '2026-12-01T05:01:00Z')`),
    );
    const dump = async () => {
      const rows = await db.execute<{ row: Record<string, unknown> }>(
        sql`select to_jsonb(t) as row from buwuh_entries t order by id`,
      );
      return Array.from(rows, ({ row }) => row);
    };
    const before = await dump();
    await runMigrations(db, "drizzle");
    const after = await dump();

    expect(after).toHaveLength(3);
    after.forEach((row, index) => {
      expect(row).toMatchObject(before[index] as Record<string, unknown>);
      expect(row.gender).toBeNull();
      expect(row.amount_at).toBeNull();
    });
    expect(new Date(String(after[0]?.envelope_at)).toISOString()).toBe("2026-12-01T03:04:05.678Z");
    expect(after[0]?.envelope_marks).toEqual([
      {
        id: "01980000-0000-7000-8000-000000000001",
        at: "2026-12-01T03:04:05.678Z",
        undone: false,
      },
    ]);
    expect(after[1]).toMatchObject({ envelope_at: null, envelope_marks: [] });
    expect(after[2]).toMatchObject({ envelope_at: null, envelope_marks: [] });
    expect(new Set(after.map((row) => row.rev)).size).toBe(3);
  } finally {
    await close();
  }
}, 60_000);
