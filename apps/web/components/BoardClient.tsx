"use client";

import { BoardProvider } from "@/lib/board-context";
import { useBoardConnection, useConnectionStatus } from "@/lib/use-connection";
import type { BoardConnection } from "@/lib/connection";
import { Board } from "./Board";
import { ConnectionStatus } from "./ConnectionStatus";
import { ShareLink } from "./ShareLink";

export function BoardClient({ roomId }: { roomId: string }) {
  const connection = useBoardConnection(roomId);

  if (!connection) {
    return <main className="board-loading">Loading board…</main>;
  }

  return (
    <BoardProvider store={connection.store}>
      <BoardShell connection={connection} roomId={roomId} />
    </BoardProvider>
  );
}

function BoardShell({
  connection,
  roomId,
}: {
  connection: BoardConnection;
  roomId: string;
}) {
  const status = useConnectionStatus(connection);

  return (
    <main className="app">
      <header className="app__header">
        <span className="app__brand">Coboard</span>
        <div className="app__header-right">
          <ConnectionStatus status={status} />
          <ShareLink roomId={roomId} />
        </div>
      </header>
      <Board />
    </main>
  );
}
