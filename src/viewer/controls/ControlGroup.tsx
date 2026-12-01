/**
 * A row of Viewer buttons under a visible label. The label is also the
 * group's accessible name (`aria-labelledby`), so sighted and screen reader
 * visitors get the same name for the same set of buttons.
 */
import { useId, type ReactNode } from 'react';

import { t, type StringId } from '@/ui/strings';

import styles from './controls.module.css';

export interface ControlGroupProps {
  readonly labelId: StringId;
  readonly children: ReactNode;
}

export function ControlGroup({ labelId, children }: ControlGroupProps) {
  const id = useId();
  return (
    <div className={styles.labelledGroup}>
      <span id={id} className={styles.groupLabel}>
        {t(labelId)}
      </span>
      <div className={styles.group} role="group" aria-labelledby={id}>
        {children}
      </div>
    </div>
  );
}
