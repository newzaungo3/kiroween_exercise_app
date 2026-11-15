import { soundClipPaths } from './clips';
import type { SoundClipId } from './clips';

/** One loaded clip. Every method is safe to call after a load failure. */
export interface AudioClipHandle {
  /** Starts from position 0; restarts if already playing. Resolves or rejects; never throws. */
  play(): Promise<void>;
  /** Stops and rewinds. */
  stop(): void;
  /** Stops and frees the media resource. */
  release(): void;
}

export interface AudioBackend {
  /** Creates one audio object for a same-origin path and starts loading it. */
  load(path: string): AudioClipHandle;
}

export interface SoundPlayer {
  /** true: loads both clips on the first call, then reuses them. false: stops every clip and cancels pending plays. */
  setEnabled(on: boolean): void;
  /** true: stops every clip and cancels pending plays; plays are dropped while hidden. */
  setPageHidden(hidden: boolean): void;
  /** Plays at once from position 0, only while enabled and visible. */
  play(clip: SoundClipId): void;
  /** Plays after delayMs, unless disabled, hidden, cancelled or disposed first. */
  playAfter(clip: SoundClipId, delayMs: number): void;
  cancelPending(): void;
  /** Stops, cancels and releases everything; later calls do nothing. */
  dispose(): void;
}

type Clips = { readonly [K in SoundClipId]: AudioClipHandle | null };

const clipIds: readonly SoundClipId[] = ['setConfirmed', 'candyPop'];

function attempt(action: () => void): void {
  try {
    action();
  } catch {
    // A failed audio call is dropped; sound never breaks a Workout.
  }
}

export function createSoundPlayer(backend: AudioBackend): SoundPlayer {
  let clips: Clips | null = null;
  let enabled = false;
  let hidden = false;
  let disposed = false;
  const pending = new Set<ReturnType<typeof setTimeout>>();

  const stopAll = (): void => {
    if (clips === null) return;
    for (const id of clipIds) {
      const handle = clips[id];
      if (handle !== null) attempt(() => handle.stop());
    }
  };

  const cancelPending = (): void => {
    for (const timer of pending) clearTimeout(timer);
    pending.clear();
  };

  const load = (): Clips => {
    const loadOne = (id: SoundClipId): AudioClipHandle | null => {
      try {
        return backend.load(soundClipPaths[id]);
      } catch {
        return null;
      }
    };
    return { setConfirmed: loadOne('setConfirmed'), candyPop: loadOne('candyPop') };
  };

  const canPlay = (): boolean => enabled && !hidden && !disposed;

  const play = (clip: SoundClipId): void => {
    if (!canPlay() || clips === null) return;
    const handle = clips[clip];
    if (handle === null) return;
    try {
      handle.play().catch(() => undefined);
    } catch {
      // Dropped without a retry.
    }
  };

  return {
    setEnabled(on) {
      if (disposed || on === enabled) return;
      enabled = on;
      if (on) {
        if (clips === null) clips = load();
      } else {
        cancelPending();
        stopAll();
      }
    },
    setPageHidden(value) {
      if (disposed || value === hidden) return;
      hidden = value;
      if (value) {
        cancelPending();
        stopAll();
      }
    },
    play,
    playAfter(clip, delayMs) {
      if (!canPlay()) return;
      const timer = setTimeout(() => {
        pending.delete(timer);
        play(clip);
      }, delayMs);
      pending.add(timer);
    },
    cancelPending,
    dispose() {
      if (disposed) return;
      cancelPending();
      stopAll();
      if (clips !== null) {
        for (const id of clipIds) {
          const handle = clips[id];
          if (handle !== null) attempt(() => handle.release());
        }
      }
      clips = null;
      disposed = true;
    },
  };
}
