import type { AudioBackend, AudioClipHandle } from './sound-player';

/** The browser Audio_Backend over HTMLAudioElement. Elements are created only inside `load`. */
export function createBrowserAudioBackend(): AudioBackend {
  return {
    load(path: string): AudioClipHandle {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.loop = false;
      audio.src = path;

      const stop = (): void => {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // A failed stop is dropped.
        }
      };

      return {
        play(): Promise<void> {
          try {
            audio.currentTime = 0;
            // A rejected play (autoplay policy, missing file, decode error) is dropped.
            return audio.play().catch(() => undefined);
          } catch {
            return Promise.resolve();
          }
        },
        stop,
        release(): void {
          stop();
          try {
            audio.removeAttribute('src');
            audio.load();
          } catch {
            // A failed release is dropped.
          }
        },
      };
    },
  };
}
