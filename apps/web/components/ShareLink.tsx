"use client";

import { useState } from "react";
import { boardPath } from "@/lib/navigation";

export function ShareLink({ roomId }: { roomId: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const url =
      typeof window === "undefined" ? boardPath(roomId) : window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className="share" onClick={copy}>
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
