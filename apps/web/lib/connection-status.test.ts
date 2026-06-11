import { describe, it, expect, vi } from "vitest";
import { ConnectionStatusTracker } from "./connection-status";

describe("ConnectionStatusTracker", () => {
  it("starts as connecting", () => {
    expect(new ConnectionStatusTracker().get()).toBe("connecting");
  });

  it("follows the websocket provider lifecycle", () => {
    const tracker = new ConnectionStatusTracker();
    tracker.onProviderStatus("connected");
    expect(tracker.get()).toBe("online");
    tracker.onProviderStatus("disconnected");
    expect(tracker.get()).toBe("offline");
    tracker.onProviderStatus("connecting");
    expect(tracker.get()).toBe("offline"); // not online until actually connected
    tracker.onSync(true);
    expect(tracker.get()).toBe("online");
  });

  it("reflects browser connectivity immediately", () => {
    const tracker = new ConnectionStatusTracker();
    tracker.onProviderStatus("connected");
    // The browser notices a dropped link long before the websocket times out.
    tracker.onBrowserOffline();
    expect(tracker.get()).toBe("offline");
    tracker.onBrowserOnline();
    expect(tracker.get()).toBe("connecting"); // back online ≠ synced yet
  });

  it("ignores a sync=false signal", () => {
    const tracker = new ConnectionStatusTracker();
    tracker.onProviderStatus("connected");
    tracker.onSync(false);
    expect(tracker.get()).toBe("online");
  });

  it("notifies only on actual transitions and stops after unsubscribe", () => {
    const tracker = new ConnectionStatusTracker();
    const listener = vi.fn();
    const off = tracker.subscribe(listener);

    tracker.onProviderStatus("connected");
    tracker.onProviderStatus("connected"); // no transition
    tracker.onSync(true); // already online — no transition
    expect(listener).toHaveBeenCalledTimes(1);

    off();
    tracker.onProviderStatus("disconnected");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
