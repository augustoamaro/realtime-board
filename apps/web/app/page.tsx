"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRoomId, isValidRoomId } from "@board/protocol";
import { boardPath } from "@/lib/navigation";

export default function Home() {
  const router = useRouter();
  const [joinId, setJoinId] = useState("");

  const createBoard = () => {
    router.push(boardPath(createRoomId()));
  };

  const joinBoard = (event: React.FormEvent) => {
    event.preventDefault();
    const id = joinId.trim().toLowerCase();
    if (isValidRoomId(id)) router.push(boardPath(id));
  };

  return (
    <main className="landing">
      <section className="landing__hero">
        <p className="landing__kicker">Realtime · Offline-first · No sign-up</p>
        <h1 className="landing__title">Coboard</h1>
        <p className="landing__tagline">
          A realtime, offline-first kanban board. Share the link and edit together — no
          sign-up.
        </p>

        <button type="button" className="landing__create" onClick={createBoard}>
          Create a board
        </button>

        <form className="landing__join" onSubmit={joinBoard}>
          <label className="landing__join-label" htmlFor="join-id">
            or join an existing board
          </label>
          <div className="landing__join-row">
            <input
              id="join-id"
              className="landing__join-input"
              value={joinId}
              onChange={(event) => setJoinId(event.target.value)}
              placeholder="board id"
              autoComplete="off"
            />
            <button type="submit" className="landing__join-button">
              Join
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
