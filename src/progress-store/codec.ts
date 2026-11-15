import { normaliseCoachName } from './coach-name';
import type { WorkoutCheckpoint } from '@/workout-engine';
import {
  defaultCoach,
  defaultSettings,
  isCheckpointEnvelope,
  isOptionId,
  isUnlockRecord,
  validateRecord,
} from './rules';
import {
  schemaVersion,
  type CoachCustomisation,
  type ProgressData,
  type SettingsData,
  type UnlockRecord,
  type WorkoutRecord,
} from './types';

/*
 * Codec for the Progress_Data text. Version table:
 *   not an integer, or < 1   no data
 *   version > 4              newer (decided before any shape check)
 *   1                        core -> checkpoint null, no unlocks, default Coach, sound off
 *   2                        core + checkpoint rule -> no unlocks, default Coach, sound off
 *   3                        core + checkpoint rule + unlocks (missing, invalid or a repeated
 *                            id => no data) + coach (missing => no data; each member repaired
 *                            on its own) -> sound off
 *   4                        the version 3 rules + settings (missing => no data; present but
 *                            not a plain object, or soundOn missing or not a boolean => sound
 *                            off, every other member kept)
 * The checkpoint rule: missing => no data, null => null, an envelope is kept, anything else =>
 * null while the core is kept. Every stored version migrates to the current one. The next
 * schema version adds one row here.
 */

export type ParsedProgress =
  | { readonly kind: 'data'; readonly data: ProgressData }
  | { readonly kind: 'none' } // no text, not JSON, or the wrong shape
  | { readonly kind: 'newer'; readonly version: number };

interface Core {
  readonly candy: number;
  readonly welcomeGiftGranted: boolean;
  readonly history: readonly WorkoutRecord[];
}

export function serialiseProgress(data: ProgressData): string {
  return JSON.stringify(data);
}

/** The members every version shares. Null when the shape is wrong. */
function parseCore(object: Record<string, unknown>): Core | null {
  const { candy, welcomeGiftGranted, history } = object;
  if (typeof candy !== 'number' || !Number.isSafeInteger(candy) || candy < 0) return null;
  if (typeof welcomeGiftGranted !== 'boolean') return null;
  if (!Array.isArray(history)) return null;

  const ids = new Set<string>();
  const records: WorkoutRecord[] = [];
  for (const entry of history as unknown[]) {
    if (!validateRecord(entry) || ids.has(entry.id)) return null;
    ids.add(entry.id);
    records.push({
      id: entry.id,
      routineId: entry.routineId,
      finishedAt: entry.finishedAt,
      outcome: entry.outcome,
      candyEarned: entry.candyEarned,
    });
  }
  return { candy, welcomeGiftGranted, history: records };
}

/** Null when the list is not a list of valid, distinct Unlock_Records. */
function parseUnlocks(value: unknown): UnlockRecord[] | null {
  if (!Array.isArray(value)) return null;
  const ids = new Set<string>();
  const records: UnlockRecord[] = [];
  for (const entry of value as unknown[]) {
    if (!isUnlockRecord(entry) || ids.has(entry.id)) return null;
    ids.add(entry.id);
    records.push({ id: entry.id, kind: entry.kind, candySpent: entry.candySpent });
  }
  return records;
}

/** Repairs each member on its own; never loses Candy or Unlocks. */
function parseCoach(value: unknown, unlocks: readonly UnlockRecord[]): CoachCustomisation {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ...defaultCoach, accessories: [] };
  }
  const object = value as Record<string, unknown>;
  const accessoryIds = new Set(
    unlocks.filter((entry) => entry.kind === 'accessory').map((entry) => entry.id),
  );

  const name =
    typeof object.name === 'string' && normaliseCoachName(object.name) === object.name
      ? object.name
      : null;
  const color =
    isOptionId(object.color) && !accessoryIds.has(object.color) ? object.color : null;

  const accessories: string[] = [];
  if (Array.isArray(object.accessories)) {
    for (const id of object.accessories as unknown[]) {
      if (typeof id === 'string' && accessoryIds.has(id) && !accessories.includes(id)) {
        accessories.push(id);
      }
    }
  }
  return { name, color, accessories };
}

/** A plain object with a boolean `soundOn` is kept; anything else means sound off. */
function parseSettings(value: unknown): SettingsData {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const { soundOn } = value as Record<string, unknown>;
    if (typeof soundOn === 'boolean') return { soundOn };
  }
  return { ...defaultSettings };
}

interface V3Members {
  readonly checkpoint: WorkoutCheckpoint | null;
  readonly unlocks: UnlockRecord[];
  readonly coach: CoachCustomisation;
}

/** The members version 3 and version 4 share. Null means no data. Written once. */
function parseV3Members(object: Record<string, unknown>): V3Members | null {
  const checkpoint = object.checkpoint;
  if (checkpoint === undefined) return null;
  const unlocks = parseUnlocks(object.unlocks);
  if (unlocks === null) return null;
  if (object.coach === undefined) return null;
  return {
    checkpoint: isCheckpointEnvelope(checkpoint) ? checkpoint : null,
    unlocks,
    coach: parseCoach(object.coach, unlocks),
  };
}

/** Never throws. */
export function parseProgress(text: string | null): ParsedProgress {
  if (text === null) return { kind: 'none' };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { kind: 'none' };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { kind: 'none' };
  }
  const object = value as Record<string, unknown>;
  const version = object.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return { kind: 'none' };
  if (version > schemaVersion) return { kind: 'newer', version };
  if (version < 1) return { kind: 'none' };

  const core = parseCore(object);
  if (core === null) return { kind: 'none' };

  if (version === 1) {
    return {
      kind: 'data',
      data: {
        schemaVersion,
        ...core,
        checkpoint: null,
        unlocks: [],
        coach: { ...defaultCoach, accessories: [] },
        settings: { ...defaultSettings },
      },
    };
  }

  if (version === 2) {
    const checkpoint = object.checkpoint;
    if (checkpoint === undefined) return { kind: 'none' };
    return {
      kind: 'data',
      data: {
        schemaVersion,
        ...core,
        checkpoint: isCheckpointEnvelope(checkpoint) ? checkpoint : null,
        unlocks: [],
        coach: { ...defaultCoach, accessories: [] },
        settings: { ...defaultSettings },
      },
    };
  }

  const members = parseV3Members(object);
  if (members === null) return { kind: 'none' };

  if (version === 3) {
    return {
      kind: 'data',
      data: { schemaVersion, ...core, ...members, settings: { ...defaultSettings } },
    };
  }

  if (object.settings === undefined) return { kind: 'none' };
  return {
    kind: 'data',
    data: { schemaVersion, ...core, ...members, settings: parseSettings(object.settings) },
  };
}
