import { describe, it, expect } from "vitest";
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
});
