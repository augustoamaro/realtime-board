import type { ConnectionStatus as Status } from "@/lib/connection";

const LABELS: Record<Status, string> = {
  connecting: "Connecting…",
  online: "Live",
  offline: "Offline — changes saved locally",
};

export function ConnectionStatus({ status }: { status: Status }) {
  return (
    <span
      className={`status status--${status}`}
      role="status"
      aria-live="polite"
      data-status={status}
    >
      <span className="status__dot" aria-hidden="true" />
      {LABELS[status]}
    </span>
  );
}
