"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CursorPosition, Presence } from "@board/protocol";
import type { BoardConnection } from "./connection";
import { PresenceStore } from "./presence-store";

const PresenceContext = createContext<PresenceStore | null>(null);

const EMPTY_PRESENCES: Presence[] = [];
const noopSubscribe = (): (() => void) => () => {};
const emptyRemote = (): Presence[] => EMPTY_PRESENCES;
const noEditor = (): undefined => undefined;

export function PresenceProvider({
  connection,
  children,
}: {
  connection: BoardConnection;
  children: ReactNode;
}) {
  // Construction is pure: the store only attaches to awareness while it has
  // subscribers, so no effect-based teardown is needed here.
  const store = useMemo(() => new PresenceStore(connection.awareness), [connection]);
  return <PresenceContext.Provider value={store}>{children}</PresenceContext.Provider>;
}

/** Every remote presence, updated on each awareness tick (cursor moves). */
export function useRemotePresences(): Presence[] {
  const store = useContext(PresenceContext);
  return useSyncExternalStore(
    store?.subscribe ?? noopSubscribe,
    store?.getRemote ?? emptyRemote,
    emptyRemote,
  );
}

/** Who is here — reference-stable until someone joins, leaves or renames. */
export function useRoster(): Presence[] {
  const store = useContext(PresenceContext);
  return useSyncExternalStore(
    store?.subscribe ?? noopSubscribe,
    store?.getRoster ?? emptyRemote,
    emptyRemote,
  );
}

/** The remote user editing this card, re-rendering only when that changes. */
export function useCardEditor(cardId: string): Presence | undefined {
  const store = useContext(PresenceContext);
  const getSnapshot = useCallback(
    () => store?.getEditors().get(cardId),
    [store, cardId],
  );
  return useSyncExternalStore(store?.subscribe ?? noopSubscribe, getSnapshot, noEditor);
}

export interface PresenceActions {
  setCursor: (cursor: CursorPosition | null) => void;
  setEditing: (cardId: string | null) => void;
}

const NOOP_ACTIONS: PresenceActions = { setCursor: () => {}, setEditing: () => {} };

/** Stable action handles — never cause re-renders. */
export function usePresenceActions(): PresenceActions {
  const store = useContext(PresenceContext);
  return useMemo(
    () => (store ? { setCursor: store.setCursor, setEditing: store.setEditing } : NOOP_ACTIONS),
    [store],
  );
}
