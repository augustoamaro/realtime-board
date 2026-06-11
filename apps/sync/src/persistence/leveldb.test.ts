import { describe, it, expect, vi } from "vitest";
import * as Y from "yjs";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { LeveldbDocPersistence } from "./leveldb";

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("LeveldbDocPersistence", () => {
  it("reloads a room's document after the store is recreated", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "board-ldb-"));

    const first = new LeveldbDocPersistence(dir);
    const doc1 = new Y.Doc();
    await first.bindRoom("room1", doc1);
    doc1.getMap<string>("cards").set("c1", "persisted");
    await delay(100); // let the async storeUpdate flush
    await first.destroy();

    const second = new LeveldbDocPersistence(dir);
    const doc2 = new Y.Doc();
    await second.bindRoom("room1", doc2);
    expect(doc2.getMap<string>("cards").get("c1")).toBe("persisted");
    await second.destroy();

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("logs instead of crashing when a streamed write fails", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "board-ldb-"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    const persistence = new LeveldbDocPersistence(dir);
    const doc = new Y.Doc();
    await persistence.bindRoom("room1", doc);

    // Inject a write failure (disk full / IO error). We stub the underlying
    // store because a closed LevelDB merely queues writes forever instead of
    // rejecting, so the failure cannot be provoked from the outside.
    const internal = persistence as unknown as {
      ldb: { storeUpdate(room: string, update: Uint8Array): Promise<void> };
    };
    vi.spyOn(internal.ldb, "storeUpdate").mockRejectedValue(new Error("disk full"));

    // Without a rejection handler on the bound update listener this is an
    // unhandled rejection, which kills the Node process.
    doc.getMap<string>("cards").set("c1", "late write");
    await delay(50);

    expect(errorLog).toHaveBeenCalled();
    errorLog.mockRestore();
    await persistence.destroy();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
