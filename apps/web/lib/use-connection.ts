"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  createBoardConnection,
  type BoardConnection,
  type ConnectionStatus,
} from "./connection";

/**
 * Create a board connection for the room on mount and tear it down on unmount.
 * Returns null until the connection exists (it is built in an effect because the
 * websocket and IndexedDB providers are browser-only).
 */
export function useBoardConnection(roomId: string): BoardConnection | null {
  const [connection, setConnection] = useState<BoardConnection | null>(null);
  useEffect(() => {
    const conn = createBoardConnection(roomId);
    setConnection(conn);
    return () => {
      setConnection(null);
      conn.destroy();
    };
  }, [roomId]);
  return connection;
}

/** Live connection status for rendering the indicator. */
export function useConnectionStatus(connection: BoardConnection): ConnectionStatus {
  return useSyncExternalStore(
    connection.subscribeStatus,
    connection.getStatus,
    () => "connecting",
  );
}
