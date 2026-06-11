"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import type { BoardStore, Board } from "@board/domain";

const BoardStoreContext = createContext<BoardStore | null>(null);

export function BoardProvider({
  store,
  children,
}: {
  store: BoardStore;
  children: ReactNode;
}) {
  return (
    <BoardStoreContext.Provider value={store}>{children}</BoardStoreContext.Provider>
  );
}

/** The board store from context. Throws if used outside a provider. */
export function useBoardStore(): BoardStore {
  const store = useContext(BoardStoreContext);
  if (!store) throw new Error("useBoardStore must be used within a BoardProvider");
  return store;
}

/** Subscribe to the current immutable board snapshot. */
export function useBoard(): Board {
  const store = useBoardStore();
  return useSyncExternalStore(
    store.subscribe.bind(store),
    store.getSnapshot.bind(store),
    store.getSnapshot.bind(store),
  );
}
