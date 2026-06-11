import { describe, it, expect, vi } from "vitest";
import * as Y from "yjs";
import WebSocket from "ws";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { readSyncMessage, writeSyncStep1, writeUpdate } from "y-protocols/sync";
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
} from "y-protocols/awareness";
import { createSyncServer } from "./server";
import { MemoryDocPersistence } from "./persistence/memory";
import { MESSAGE_AWARENESS, MESSAGE_SYNC } from "./protocol";

/** A minimal y-websocket client: enough sync protocol to drive the server. */
function connect(
  port: number,
  room: string,
): { doc: Y.Doc; ws: WebSocket; awareness: Awareness } {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  const ws = new WebSocket(`ws://localhost:${port}/${room}`);
  ws.binaryType = "arraybuffer";

  ws.on("open", () => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    writeSyncStep1(encoder, doc);
    ws.send(encoding.toUint8Array(encoder));
  });

  ws.on("message", (data: ArrayBuffer) => {
    const decoder = decoding.createDecoder(new Uint8Array(data));
    const type = decoding.readVarUint(decoder);
    if (type === MESSAGE_SYNC) {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      readSyncMessage(decoder, encoder, doc, ws);
      if (encoding.length(encoder) > 1) ws.send(encoding.toUint8Array(encoder));
    } else if (type === MESSAGE_AWARENESS) {
      applyAwarenessUpdate(awareness, decoding.readVarUint8Array(decoder), ws);
    }
  });

  doc.on("update", (update: Uint8Array, origin: unknown) => {
    if (origin === ws || ws.readyState !== WebSocket.OPEN) return;
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    writeUpdate(encoder, update);
    ws.send(encoding.toUint8Array(encoder));
  });

  // Broadcast locally-originated awareness changes, like y-websocket does.
  awareness.on(
    "update",
    ({ added, updated, removed }: AwarenessChange, origin: unknown) => {
      if (origin === ws || ws.readyState !== WebSocket.OPEN) return;
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        encodeAwarenessUpdate(awareness, [...added, ...updated, ...removed]),
      );
      ws.send(encoding.toUint8Array(encoder));
    },
  );

  return { doc, ws, awareness };
}

interface AwarenessChange {
  added: number[];
  updated: number[];
  removed: number[];
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const whenOpen = (ws: WebSocket) =>
  new Promise<void>((resolve) =>
    ws.readyState === WebSocket.OPEN ? resolve() : ws.once("open", () => resolve()),
  );

async function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting");
    await delay(10);
  }
}

describe("sync server", () => {
  it("propagates document updates between two clients in the same room", async () => {
    const server = createSyncServer(new MemoryDocPersistence());
    const port = await server.listen(0);

    const a = connect(port, "demo123abc");
    const b = connect(port, "demo123abc");
    await Promise.all([whenOpen(a.ws), whenOpen(b.ws)]);
    await delay(50);

    a.doc.getMap<string>("cards").set("c1", "hello");
    await waitFor(() => b.doc.getMap<string>("cards").get("c1") === "hello");

    expect(b.doc.getMap<string>("cards").get("c1")).toBe("hello");
    a.ws.close();
    b.ws.close();
    await server.close();
  });

  it("does not cross-talk between different rooms", async () => {
    const server = createSyncServer(new MemoryDocPersistence());
    const port = await server.listen(0);

    const a = connect(port, "rooma11111");
    const b = connect(port, "roomb22222");
    await Promise.all([whenOpen(a.ws), whenOpen(b.ws)]);
    await delay(50);

    a.doc.getMap<string>("cards").set("c1", "secret");
    await delay(150);

    expect(b.doc.getMap<string>("cards").get("c1")).toBeUndefined();
    a.ws.close();
    b.ws.close();
    await server.close();
  });

  it("serves /healthz", async () => {
    const server = createSyncServer(new MemoryDocPersistence());
    const port = await server.listen(0);

    const res = await fetch(`http://localhost:${port}/healthz`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("ok");

    await server.close();
  });

  it("delivers existing state to a client that syncs while the room is still loading", async () => {
    const persistence = new MemoryDocPersistence();
    // Seed the room through the persistence port, as if written on a prior run.
    const seedDoc = new Y.Doc();
    await persistence.bindRoom("slowroom111", seedDoc);
    seedDoc.getMap<string>("cards").set("c1", "seeded");

    // Slow load: the client's SyncStep1 arrives while bindRoom is in flight.
    const slow = {
      bindRoom: async (room: string, doc: Y.Doc) => {
        await delay(150);
        return persistence.bindRoom(room, doc);
      },
      destroy: () => persistence.destroy(),
    };
    const server = createSyncServer(slow);
    const port = await server.listen(0);

    const client = connect(port, "slowroom111"); // sends SyncStep1 on open
    await whenOpen(client.ws);
    await waitFor(() => client.doc.getMap<string>("cards").get("c1") === "seeded", 3000);

    client.ws.close();
    await server.close();
  });

  it("keeps serving a room in-memory when persistence fails to load", async () => {
    const failing = {
      bindRoom: () => Promise.reject(new Error("disk on fire")),
      destroy: () => Promise.resolve(),
    };
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const server = createSyncServer(failing);
    const port = await server.listen(0);

    const a = connect(port, "failroom123");
    const b = connect(port, "failroom123");
    await Promise.all([whenOpen(a.ws), whenOpen(b.ws)]);
    await delay(50);

    a.doc.getMap<string>("cards").set("c1", "still works");
    await waitFor(() => b.doc.getMap<string>("cards").get("c1") === "still works");

    expect(errorLog).toHaveBeenCalled();
    errorLog.mockRestore();
    a.ws.close();
    b.ws.close();
    await server.close();
  });

  it("evicts a room when its last connection leaves and rehydrates it on return", async () => {
    const persistence = new MemoryDocPersistence();
    const server = createSyncServer(persistence);
    const port = await server.listen(0);

    const first = connect(port, "evictroom11");
    await whenOpen(first.ws);
    await delay(50);
    first.doc.getMap<string>("cards").set("c1", "survives eviction");
    await waitFor(() => server.roomCount() === 1);
    await delay(50); // let the update reach the room doc and persistence

    first.ws.close();
    await waitFor(() => server.roomCount() === 0);

    // A returning visitor gets the state back from persistence.
    const second = connect(port, "evictroom11");
    await whenOpen(second.ws);
    await waitFor(
      () => second.doc.getMap<string>("cards").get("c1") === "survives eviction",
    );

    second.ws.close();
    await server.close();
  });

  it("relays presence between clients and clears it on disconnect", async () => {
    const server = createSyncServer(new MemoryDocPersistence());
    const port = await server.listen(0);

    const a = connect(port, "awareroom11");
    const b = connect(port, "awareroom11");
    await Promise.all([whenOpen(a.ws), whenOpen(b.ws)]);
    await delay(50);

    a.awareness.setLocalStateField("user", { name: "Alice", color: "#ef4444" });
    await waitFor(() => {
      const state = b.awareness.getStates().get(a.awareness.clientID) as
        | { user?: { name?: string } }
        | undefined;
      return state?.user?.name === "Alice";
    });

    // A leaving must clear their presence for everyone else.
    a.ws.close();
    await waitFor(() => !b.awareness.getStates().has(a.awareness.clientID));

    b.ws.close();
    await server.close();
  });

  it("closes connections that send oversized frames", async () => {
    const server = createSyncServer(new MemoryDocPersistence());
    const port = await server.listen(0);

    const a = connect(port, "bigframe111");
    await whenOpen(a.ws);
    a.ws.send(new Uint8Array(2 * 1024 * 1024)); // 2 MiB > the 1 MiB cap

    await new Promise<void>((resolve) => a.ws.once("close", () => resolve()));
    await server.close();
  });

  it("rejects an upgrade with an invalid room id", async () => {
    const server = createSyncServer(new MemoryDocPersistence());
    const port = await server.listen(0);

    const ws = new WebSocket(`ws://localhost:${port}/INVALID`);
    const outcome = await new Promise<string>((resolve) => {
      ws.on("open", () => resolve("open"));
      ws.on("error", () => resolve("error"));
      ws.on("close", () => resolve("close"));
    });

    expect(outcome).not.toBe("open");
    await server.close();
  });
});
