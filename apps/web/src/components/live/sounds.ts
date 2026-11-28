import { useCallback, useEffect, useState } from "react";

/**
 * Projector sound effects, served from /sounds/<name>.mp3. Browsers only let a page play audio
 * after the viewer interacts with it, so the projector shows a sound toggle; clicking it counts.
 */
export type SoundName = "spin" | "win" | "wrong";

const KEY = "bingo:projectorSound";
const VOLUME: Record<SoundName, number> = { spin: 0.8, win: 0.9, wrong: 0.8 };
const cache = new Map<SoundName, HTMLAudioElement>();
let enabled = readEnabled();
const listeners = new Set<(on: boolean) => void>();

function readEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function audio(name: SoundName): HTMLAudioElement {
  let a = cache.get(name);
  if (!a) {
    a = new Audio(`/sounds/${name}.mp3`);
    a.preload = "auto";
    a.volume = VOLUME[name];
    cache.set(name, a);
  }
  return a;
}

/** Plays a sound from the start (no-op when muted, blocked by autoplay rules or missing). */
export function playSound(name: SoundName): void {
  if (!enabled) return;
  const a = audio(name);
  try {
    a.currentTime = 0;
  } catch {
    /* not loaded yet */
  }
  void a.play().catch(() => undefined);
}

/** Stops a sound that is still playing (e.g. the spin when a draw lands early). */
export function stopSound(name: SoundName): void {
  const a = cache.get(name);
  if (a && !a.paused) a.pause();
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable */
  }
  if (on) {
    // Unlock playback inside this user gesture: load every sound and play/pause silently.
    for (const n of Object.keys(VOLUME) as SoundName[]) {
      const a = audio(n);
      a.muted = true;
      void a
        .play()
        .then(() => {
          a.pause();
          a.currentTime = 0;
        })
        .catch(() => undefined)
        .finally(() => {
          a.muted = false;
        });
    }
  } else for (const n of cache.keys()) stopSound(n);
  listeners.forEach((l) => l(on));
}

/** Sound on/off state; `toggle` must run inside a click (it unlocks audio playback). */
export function useSoundEnabled(): { on: boolean; toggle: () => void } {
  const [on, setOn] = useState(enabled);
  useEffect(() => {
    listeners.add(setOn);
    return () => void listeners.delete(setOn);
  }, []);
  const toggle = useCallback(() => setSoundEnabled(!enabled), []);
  return { on, toggle };
}
