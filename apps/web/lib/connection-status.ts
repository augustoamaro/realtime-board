export type ConnectionStatus = "connecting" | "online" | "offline";

export type ProviderStatus = "connecting" | "connected" | "disconnected";

/**
 * Pure state machine behind the connection indicator. It merges two signal
 * sources with different latencies:
 *
 * - the y-websocket provider (authoritative, but notices a dropped link only
 *   after its reconnect timeout), and
 * - the browser's online/offline events (instant, but only about the network,
 *   not the sync server).
 *
 * Browser-offline wins immediately; coming back online means "connecting"
 * until the provider confirms a connection or a completed sync.
 */
export class ConnectionStatusTracker {
  private status: ConnectionStatus = "connecting";
  private readonly listeners = new Set<() => void>();

  get = (): ConnectionStatus => this.status;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  onProviderStatus = (status: ProviderStatus): void => {
    this.set(status === "connected" ? "online" : "offline");
  };

  onSync = (synced: boolean): void => {
    if (synced) this.set("online");
  };

  onBrowserOffline = (): void => {
    this.set("offline");
  };

  onBrowserOnline = (): void => {
    this.set("connecting");
  };

  private set(next: ConnectionStatus): void {
    if (next === this.status) return;
    this.status = next;
    for (const listener of this.listeners) listener();
  }
}
