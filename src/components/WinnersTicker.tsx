"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { baseUrl } from "@/lib/constants";

/**
 * Recent winners, with their numbers masked.
 *
 * Seeing that real numbers are being paid is the most persuasive thing on the
 * page, and it is the answer to the quiet doubt every player has about
 * whether anybody actually wins. The API masks the MSISDN before it leaves
 * the server -- nothing here has the full number to leak.
 *
 * Renders nothing at all when there are no winners yet, rather than showing
 * an empty shell that says "no one has won".
 */

type Winner = { masked: string; amount: number; wonAt: string };

const sinceText = (iso: string): string => {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";

  const mins = Math.floor((Date.now() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
};

export const WinnersTicker = () => {
  const [winners, setWinners] = useState<Winner[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await axios.get(`${baseUrl}/system/winners/recent?limit=12`);
        const list = (res.data?.winners || res.data?.data?.winners || []) as Winner[];
        if (!cancelled) setWinners(list.filter((w) => w?.amount > 0));
      } catch {
        // A ticker is decoration; a failure here must never disturb the game.
      }
    };

    load();
    // Refreshed occasionally so a player who leaves the tab open still sees
    // movement, without polling hard enough to matter.
    const poll = setInterval(load, 120000);

    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    if (winners.length < 2) return;
    const rotate = setInterval(
      () => setIndex((i) => (i + 1) % winners.length),
      4000,
    );
    return () => clearInterval(rotate);
  }, [winners.length]);

  if (!winners.length) return null;

  const current = winners[index % winners.length];

  return (
    <div
      aria-live="polite"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        padding: "10px 16px",
        borderRadius: 999,
        background: "rgba(29,185,84,0.07)",
        border: "1px solid rgba(29,185,84,0.22)",
        maxWidth: "100%",
        overflow: "hidden",
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: "var(--green)",
          flexShrink: 0,
          boxShadow: "0 0 10px rgba(29,185,84,0.9)",
        }}
      />
      <p
        key={`${current.masked}-${index}`}
        className="anim-fade-up"
        style={{
          fontSize: 13,
          color: "rgba(255,255,255,0.86)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          margin: 0,
        }}
      >
        <strong style={{ color: "white", fontWeight: 700 }}>{current.masked}</strong>
        {" won "}
        <strong style={{ color: "var(--green)", fontWeight: 800 }}>
          &#8358;{current.amount.toLocaleString()}
        </strong>
        <span style={{ color: "var(--muted)" }}> · {sinceText(current.wonAt)}</span>
      </p>
    </div>
  );
};
