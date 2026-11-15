import { t } from '../strings';
import styles from './Celebration.module.css';

export interface SoundToggleProps {
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
}

/** Turns the Sound_Setting on and off. Plays nothing and dispatches no Workout command. */
export function SoundToggle({ on, onChange }: SoundToggleProps) {
  return (
    <button
      type="button"
      className={styles.soundToggle}
      aria-pressed={on}
      onClick={() => onChange(!on)}
    >
      <span>{t('workout.sound.name')}</span>
      <span aria-hidden="true" className={styles.soundState}>
        {t(on ? 'workout.sound.on' : 'workout.sound.off')}
      </span>
    </button>
  );
}
