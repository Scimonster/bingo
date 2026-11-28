import { useState } from "react";
import { liveRound } from "../../lib/callables";
import { useAction } from "./useAction";

/** Creates a one-time display link for the game (the display then follows every round) and copies it. */
export function useCopyDisplayLink(gameId: string) {
  const { busy, error, setError, run } = useAction();
  const [copied, setCopied] = useState(false);
  const copy = () =>
    run("display", async () => {
      const { displayToken } = await liveRound({ action: "createDisplayLink", gameId });
      const url = `${location.origin}/display/${displayToken}`;
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {
        window.prompt("Copy this one-time display link (the display follows every round of this game):", url);
      }
    });
  return { copy, copied, busy: busy === "display", error, setError };
}
