"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { parsePresence, type CursorPosition, type Presence } from "@board/protocol";
import type { BoardConnection } from "./connection";

type Awareness = BoardConnection["provider"]["awareness"];

interface PresenceApi {
  /** Everyone else currently in the room. */
  remote: Presence[];
  /** The remote user currently editing a card, if any. */
  editorOf: (cardId: string) => Presence | undefined;
  /** Announce (or clear) which card this user is editing. */
  setEditing: (cardId: string | null) => void;
  /** Announce (or clear) this user's cursor position in board coordinates. */
  setCursor: (position: CursorPosition | null) => void;
}

const NOOP: PresenceApi = {
  remote: [],
  editorOf: () => undefined,
  setEditing: () => {},
  setCursor: () => {},
};

const PresenceContext = createContext<PresenceApi>(NOOP);

function readPresences(awareness: Awareness): Presence[] {
  const localId = awareness.clientID;
  const result: Presence[] = [];
  awareness.getStates().forEach((raw: unknown, clientId: number) => {
    if (clientId === localId) return;
    // Awareness is relayed verbatim by the server — never trust remote shapes.
    const presence = parsePresence(clientId, raw);
    if (presence) result.push(presence);
  });
  return result;
}

export function PresenceProvider({
  connection,
  children,
}: {
  connection: BoardConnection;
  children: ReactNode;
}) {
  const awareness = connection.provider.awareness;
  const [remote, setRemote] = useState<Presence[]>([]);

  useEffect(() => {
    const update = () => setRemote(readPresences(awareness));
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [awareness]);

  const api = useMemo<PresenceApi>(
    () => ({
      remote,
      editorOf: (cardId) => remote.find((p) => p.editingCardId === cardId),
      setEditing: (cardId) => awareness.setLocalStateField("editingCardId", cardId),
      setCursor: (position) => awareness.setLocalStateField("cursor", position),
    }),
    [remote, awareness],
  );

  return <PresenceContext.Provider value={api}>{children}</PresenceContext.Provider>;
}

export function usePresence(): PresenceApi {
  return useContext(PresenceContext);
}
