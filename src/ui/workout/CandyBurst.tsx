import { format } from '../strings';
import styles from './Celebration.module.css';
import type { ShownBurst } from './celebration';
import { JackOLantern } from './JackOLantern';

const pieceIndexes = [0, 1, 2, 3, 4, 5] as const;

/** Always rendered inside the Panel_Area; empty when no burst shows. Takes no input and no focus. */
export function BurstLayer({ burst }: { readonly burst: ShownBurst | null }) {
  return (
    <div className={styles.layer} aria-hidden="true" data-burst-layer>
      {burst ? <CandyBurst key={burst.id} burst={burst} /> : null}
    </div>
  );
}

function CandyBurst({ burst }: { readonly burst: ShownBurst }) {
  return (
    <div className={styles.burst} data-candy-burst data-burst-form={burst.form}>
      <JackOLantern className={styles.lantern} />
      {burst.form === 'animated'
        ? pieceIndexes.map((i) => <span key={i} className={styles.piece} data-piece={i} />)
        : null}
      <span className={styles.gain}>
        {format('workout.burst.candy', { candy: String(burst.event.candy) })}
      </span>
    </div>
  );
}
