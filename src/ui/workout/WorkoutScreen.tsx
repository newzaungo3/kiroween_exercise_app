'use client';

/**
 * Workout_Screen: the client island that runs one Workout.
 *
 * One Viewer sits above the panels, keyed by Exercise id, so it resets when
 * the Exercise changes and survives Set to Rest to Set of the same Exercise.
 * A pause keeps the same mounted Viewer and only sets its hold. The summary
 * shows none. The live region changes only when the panel changes and never
 * carries a timer. Nothing is written to browser storage.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { findEntryById } from '@/catalog';
import type { ExerciseEntry, RoutineEntry } from '@/catalog';
import type { CoachAppearance } from '@/viewer/ViewerIsland';
import { completionBonus } from '@/workout-engine';
import type { SummaryView, WorkoutCheckpoint, WorkoutView } from '@/workout-engine';

import { exerciseName } from '../exercises/labels';
import { routineName } from '../routines/labels';
import { useSoundPlayer } from '../sound/useSoundPlayer';
import { format, t } from '../strings';
import { BurstLayer } from './CandyBurst';
import { candyAnnouncement } from './celebration';
import { CoachViewer } from './CoachViewer';
import { ConfirmDialog } from './ConfirmDialog';
import { dialogApplies } from './dialogs';
import type { DialogKind } from './dialogs';
import { PausedPanel } from './PausedPanel';
import { PreparingPanel } from './PreparingPanel';
import { RestPanel } from './RestPanel';
import { SetPanel } from './SetPanel';
import { SoundToggle } from './SoundToggle';
import { SummaryPanel } from './SummaryPanel';
import { useBonusMoment } from './useBonusMoment';
import { useCelebration } from './useCelebration';
import { useSetFinishedNote } from './useSetFinishedNote';
import { useWorkoutRun } from './useWorkoutRun';
import styles from './WorkoutScreen.module.css';

/** The Sound_Setting as the caller stores it; the Workout_Screen imports no Progress code. */
export interface WorkoutSound {
  readonly on: boolean;
  /** False when the Progress_Store works in memory only. */
  readonly persistent: boolean;
  readonly onChange: (on: boolean) => void;
}

export interface WorkoutScreenProps {
  readonly routine: RoutineEntry;
  /** Called exactly once when the Workout reaches the summary, for every outcome. */
  readonly onFinished?: (view: SummaryView) => void;
  /** The Candy balance after the Workout was recorded; null or absent until known. */
  readonly recordedBalance?: number | null;
  /** An unfinished Workout to restore on mount, paused. */
  readonly resume?: WorkoutCheckpoint;
  /** Called with the checkpoint on each Checkpoint_Moment. */
  readonly onCheckpoint?: (checkpoint: WorkoutCheckpoint) => void;
  /** The Equipped_Look for the Viewer; the caller keeps the reference stable. */
  readonly appearance?: CoachAppearance;
  /** The stored Coach name for the Safety_Message; null or absent gives the default. */
  readonly coachName?: string | null;
  /** The Sound_Setting; absent shows no Sound_Toggle and plays nothing. */
  readonly sound?: WorkoutSound;
}

interface OpenDialog {
  readonly kind: DialogKind;
  readonly opener: HTMLElement;
}

function entryOrThrow(id: string): ExerciseEntry {
  const entry = findEntryById(id);
  if (entry === undefined) throw new Error(`Unknown Catalog entry: ${id}`);
  return entry;
}

/** Identity of the active panel; changes exactly when the panel heading changes. */
function panelKey(view: WorkoutView | null): string {
  if (view === null) return 'preparing';
  if (view.phase === 'exercising') return `set-${view.position}`;
  if (view.phase === 'resting') return `rest-${view.nextPosition}`;
  if (view.phase === 'paused') return 'paused';
  return 'summary';
}

export function WorkoutScreen({
  routine,
  onFinished,
  recordedBalance,
  resume: resumeFrom,
  onCheckpoint,
  appearance,
  coachName = null,
  sound,
}: WorkoutScreenProps) {
  const {
    view,
    slots,
    notice,
    restoring,
    start,
    confirm,
    skipSet,
    skipRest,
    pause,
    resume,
    quit,
  } = useWorkoutRun(routine, { resume: resumeFrom, onCheckpoint });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownKey = useRef<string | null>(null);
  const key = panelKey(view);
  const soundOn = sound?.on ?? false;
  const player = useSoundPlayer(soundOn);
  const { burst, note } = useCelebration(view, key, player);
  const bonusMoment = useBonusMoment(view, player, soundOn);
  const finishedNote = useSetFinishedNote(view, key);

  const [repsDraft, setRepsDraft] = useState<{ position: number; text: string } | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  const phase = view?.phase ?? null;
  const dialogOpen = dialog !== null && phase !== null && dialogApplies(dialog.kind, phase);

  // A dialog whose question no longer applies closes with no command and no focus return.
  useEffect(() => {
    if (dialog !== null && !dialogOpen) setDialog(null);
  }, [dialog, dialogOpen]);

  // Move focus to the new panel heading, but not on first render, except
  // when a restored Workout shows its first panel.
  const restoredFirst = resumeFrom !== undefined;
  useEffect(() => {
    const previous = shownKey.current;
    shownKey.current = key;
    if (previous !== null ? previous !== key : restoredFirst && !restoring) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [key, restoredFirst, restoring]);

  // Report the finished Workout once, whatever its outcome.
  const finishedReported = useRef(false);
  useEffect(() => {
    if (view === null || view.phase !== 'summary' || finishedReported.current) return;
    finishedReported.current = true;
    onFinished?.(view);
  }, [view, onFinished]);

  const askSkipSet = useCallback((opener: HTMLElement) => {
    setDialog({ kind: 'skipSet', opener });
  }, []);
  const askQuit = useCallback((opener: HTMLElement) => {
    setDialog({ kind: 'quit', opener });
  }, []);
  // Focus returns to the opener once the modal dialog has closed; an inert opener cannot take focus.
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const cancelDialog = useCallback(() => {
    returnFocusTo.current = dialog?.opener ?? null;
    setDialog(null);
  }, [dialog]);
  useEffect(() => {
    if (dialog !== null) return;
    const opener = returnFocusTo.current;
    returnFocusTo.current = null;
    if (opener?.isConnected) opener.focus();
  }, [dialog]);
  const confirmDialog = useCallback(() => {
    if (dialog === null) return;
    setDialog(null);
    if (dialog.kind === 'skipSet') skipSet();
    else quit();
  }, [dialog, skipSet, quit]);

  let viewerEntry: ExerciseEntry | null = null;
  let hold = false;
  let announcement = '';
  let panel = null;
  if (view === null && restoring) {
    panel = null;
  } else if (view === null) {
    panel = <PreparingPanel routine={routine} onStart={start}
        headingRef={headingRef}
        coachName={coachName}
      />;
  } else if (view.phase === 'exercising') {
    viewerEntry = entryOrThrow(view.slot.entryId);
    const setText = format('workout.announce.set', {
      number: String(view.slot.setNumber),
      count: String(view.slot.setCount),
      exercise: exerciseName(viewerEntry),
    });
    announcement =
      notice === 'skippedSet'
        ? format('workout.announce.skippedSet', { next: setText })
        : notice === 'skippedRest'
          ? format('workout.announce.skippedRest', { next: setText })
          : notice === 'resumed'
            ? format('workout.announce.resumed', { next: setText })
            : setText;
    const repsText =
      view.timer.kind === 'reps'
        ? repsDraft !== null && repsDraft.position === view.position
          ? repsDraft.text
          : String(view.timer.defaultReps)
        : '';
    const position = view.position;
    panel = (
      <SetPanel
        key={view.position}
        view={view}
        entry={viewerEntry}
        onConfirm={confirm}
        repsText={repsText}
        onRepsText={(text) => setRepsDraft({ position, text })}
        onPause={pause}
        onAskSkipSet={askSkipSet}
        onAskQuit={askQuit}
        headingRef={headingRef}
        coachName={coachName}
      />
    );
  } else if (view.phase === 'resting') {
    viewerEntry = entryOrThrow(view.next.entryId);
    const restText = format('workout.announce.rest', { exercise: exerciseName(viewerEntry) });
    announcement =
      notice === 'resumed' ? format('workout.announce.resumed', { next: restText }) : restText;
    panel = (
      <RestPanel
        view={view}
        nextEntry={viewerEntry}
        onPause={pause}
        onSkipRest={skipRest}
        onAskQuit={askQuit}
        headingRef={headingRef}
      />
    );
  } else if (view.phase === 'paused') {
    const { held } = view;
    viewerEntry = entryOrThrow(held.phase === 'exercising' ? held.slot.entryId : held.next.entryId);
    hold = true;
    announcement = t(
      view.cause === 'user'
        ? 'workout.announce.paused.user'
        : view.cause === 'auto'
          ? 'workout.announce.paused.auto'
          : 'workout.announce.paused.restored',
    );
    panel = (
      <PausedPanel view={view} onResume={resume} onAskQuit={askQuit} headingRef={headingRef} />
    );
  } else {
    announcement = t(
      view.outcome === 'abandoned' ? 'workout.announce.ended' : 'workout.announce.summary',
    );
    panel = (
      <SummaryPanel
        view={view}
        routine={routine}
        slots={slots}
        headingRef={headingRef}
        balance={recordedBalance}
        bonusMoment={bonusMoment}
      />
    );
  }

  const finishedText =
    finishedNote !== null && finishedNote.panelKey === key && view?.phase === 'exercising'
      ? format('workout.announce.setFinished', {
          exercise: exerciseName(entryOrThrow(view.slot.entryId)),
          number: String(view.slot.setNumber),
          count: String(view.slot.setCount),
        })
      : '';

  const bonus = String(completionBonus);

  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>{routineName(routine)}</h1>
        {sound !== undefined ? <SoundToggle on={sound.on} onChange={sound.onChange} /> : null}
      </header>
      {sound !== undefined && !sound.persistent ? (
        <p className={styles.unavailable}>{t('progress.unavailable')}</p>
      ) : null}
      <div role="status" className={styles.visuallyHidden}>
        {candyAnnouncement(note, key, announcement)}
      </div>
      <div role="status" className={styles.visuallyHidden} data-set-finished-region>
        {finishedText}
      </div>
      {viewerEntry !== null ? (
        <CoachViewer key={viewerEntry.id} exercise={viewerEntry} hold={hold} appearance={appearance} />
      ) : null}
      <div className={styles.panelArea}>
        {panel}
        <BurstLayer burst={burst} />
      </div>
      {dialog !== null && dialogOpen ? (
        <ConfirmDialog
          key={dialog.kind}
          heading={t(
            dialog.kind === 'skipSet'
              ? 'workout.skipSet.dialog.heading'
              : 'workout.quit.dialog.heading',
          )}
          text={format(
            dialog.kind === 'skipSet'
              ? 'workout.skipSet.dialog.text'
              : 'workout.quit.dialog.text',
            { bonus },
          )}
          confirmLabel={t(
            dialog.kind === 'skipSet'
              ? 'workout.skipSet.dialog.confirm'
              : 'workout.quit.dialog.confirm',
          )}
          cancelLabel={t('workout.dialog.cancel')}
          onConfirm={confirmDialog}
          onCancel={cancelDialog}
        />
      ) : null}
    </>
  );
}
