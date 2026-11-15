import { format } from '../strings';
import panelStyles from './Panels.module.css';
import styles from './Celebration.module.css';
import { JackOLantern } from './JackOLantern';
import type { BonusMomentView } from './useBonusMoment';

const pieceIndexes = [0, 1, 2, 3, 4, 5] as const;

/** The Completion_Bonus celebration. The text is present from the first render. */
export function BonusMoment({ bonus, stage }: BonusMomentView) {
  return (
    <div className={styles.bonus} data-bonus-moment data-bonus-stage={stage}>
      <div className={styles.bonusArt} aria-hidden="true">
        <JackOLantern className={styles.lantern} />
        {stage === 'animating'
          ? pieceIndexes.map((i) => <span key={i} className={styles.piece} data-piece={i} />)
          : null}
      </div>
      <p className={panelStyles.text}>{format('summary.bonusMoment', { bonus: String(bonus) })}</p>
    </div>
  );
}
