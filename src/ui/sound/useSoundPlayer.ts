'use client';

import { useEffect, useState } from 'react';
import { createBrowserAudioBackend } from './browser-audio';
import { createSoundPlayer } from './sound-player';
import type { SoundPlayer } from './sound-player';

/** One Sound_Player for the mounted Workout_Screen; null during server rendering. */
export function useSoundPlayer(soundOn: boolean): SoundPlayer | null {
  const [player, setPlayer] = useState<SoundPlayer | null>(null);

  // Created on mount. No audio object exists until setEnabled(true).
  useEffect(() => {
    const created = createSoundPlayer(createBrowserAudioBackend());
    created.setPageHidden(document.visibilityState === 'hidden');
    const onVisibility = (): void => {
      created.setPageHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    setPlayer(created);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      created.dispose();
      setPlayer(null);
    };
  }, []);

  useEffect(() => {
    player?.setEnabled(soundOn);
  }, [player, soundOn]);

  return player;
}
