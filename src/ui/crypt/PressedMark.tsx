/** A check mark shown inside a pressed toggle button, so state is not colour alone. */
import styles from './CryptScreen.module.css';

export function PressedMark() {
  return (
    <svg
      className={styles.pressedMark}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 8.5l3.5 3.5L13 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
