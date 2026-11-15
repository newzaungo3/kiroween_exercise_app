import styles from './Celebration.module.css';

export interface JackOLanternProps {
  readonly className?: string;
}

/** A decorative jack-o'-lantern. Hidden from assistive technology; colours come from CSS tokens. */
export function JackOLantern({ className }: JackOLanternProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <rect className={styles.lanternStem} x="21" y="4" width="6" height="9" rx="2" />
      <ellipse className={styles.lanternBody} cx="24" cy="28" rx="20" ry="16" />
      <polygon className={styles.lanternFace} points="14,22 20,22 17,28" />
      <polygon className={styles.lanternFace} points="28,22 34,22 31,28" />
      <path
        className={styles.lanternFace}
        d="M13 33 L18 37 L21 33 L24 37 L27 33 L30 37 L35 33 L33 40 L15 40 Z"
      />
    </svg>
  );
}
