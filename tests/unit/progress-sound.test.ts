import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  createMemoryStorage,
  createProgressStore,
  schemaVersion,
  storageKey,
} from '@/progress-store';
import type { WorkoutRecord } from '@/progress-store';
import {
  checkpointArbitrary,
  createSpyAdapter,
  modelAfter,
  operationSequenceArbitrary,
  progressDataOf,
  runOperations,
  storedTextOf,
  v1DataArbitrary,
  v2DataArbitrary,
  v3DataArbitrary,
} from './support/progress';

const record: WorkoutRecord = {
  id: 'graveyard-shift:1000',
  routineId: 'graveyard-shift',
  finishedAt: 1000,
  outcome: 'completed',
  candyEarned: 12,
};

const [sampleCheckpoint] = fc.sample(checkpointArbitrary, { numRuns: 1, seed: 7 });

/** Progress data with every member filled, for checking that nothing else changes. */
const fullData = progressDataOf({
  candy: 9,
  welcomeGiftGranted: true,
  history: [record],
  checkpoint: sampleCheckpoint ?? null,
  unlocks: [{ id: 'witch-hat', kind: 'accessory', candySpent: 15 }],
  coach: { name: 'Bonny', color: 'ember', accessories: ['witch-hat'] },
  settings: { soundOn: true },
});

function storedOf(adapter: { getItem(key: string): string | null }): unknown {
  const text = adapter.getItem(storageKey);
  return text === null ? null : JSON.parse(text);
}

describe('Progress store: the Sound_Setting', () => {
  // Feature: candy-burst-and-sound, Property 6: The Sound_Setting follows the last accepted setSoundOn
  // **Validates: Requirements 7.5, 7.6, 7.7, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 14.2**
  it('the Sound_Setting follows the last accepted setSoundOn', () => {
    fc.assert(
      fc.property(operationSequenceArbitrary({ maxLength: 20 }), (operations) => {
        const adapter = createSpyAdapter();
        const run = runOperations(adapter, operations);

        operations.forEach((operation, index) => {
          if (operation.kind !== 'setSoundOn') return;
          const before = modelAfter(operations.slice(0, index)).soundOn;
          const after = modelAfter(operations.slice(0, index + 1)).soundOn;
          const step = run.steps[index];
          if (step === undefined || step.result.kind !== 'setSoundOn') {
            throw new Error('missing setSoundOn step');
          }
          if (typeof operation.value !== 'boolean') {
            expect(step.result.result).toEqual({ changed: false, reason: 'invalid' });
          } else if (operation.value === before) {
            expect(step.result.result).toEqual({ changed: false, reason: 'unchanged' });
          } else {
            expect(step.result.result).toEqual({ changed: true, soundOn: after });
          }
          expect(step.snapshot.soundOn).toBe(after);
        });

        const expected = modelAfter(operations).soundOn;
        expect(run.store.snapshot().soundOn).toBe(expected);
        // A new store over the same storage reads the same setting.
        expect(createProgressStore(adapter).snapshot().soundOn).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });

  it('the Sound_Setting is off for a brand-new user', () => {
    const adapter = createSpyAdapter();
    const store = createProgressStore(adapter);
    expect(store.snapshot().soundOn).toBe(false);
    expect(adapter.setItemCalls()).toBe(0);
  });

  it('the Sound_Setting persists across a new store over the same storage', () => {
    const adapter = createMemoryStorage();
    const first = createProgressStore(adapter);
    expect(first.setSoundOn(true)).toEqual({ changed: true, soundOn: true });
    expect(createProgressStore(adapter).snapshot().soundOn).toBe(true);
    expect(first.setSoundOn(false)).toEqual({ changed: true, soundOn: false });
    expect(createProgressStore(adapter).snapshot().soundOn).toBe(false);
  });

  it('version 1, 2 and 3 data each migrate to version 4 with sound off and every other member kept', () => {
    fc.assert(
      fc.property(v1DataArbitrary, (data) => {
        const adapter = createSpyAdapter({ [storageKey]: JSON.stringify(data) });
        const snapshot = createProgressStore(adapter).snapshot();
        expect(snapshot.soundOn).toBe(false);
        expect(snapshot.candyBalance).toBe(data.candy);
        expect(snapshot.welcomeGiftGranted).toBe(data.welcomeGiftGranted);
        expect(snapshot.history.map((entry) => entry.id)).toEqual(
          data.history.map((entry) => entry.id).reverse(),
        );
        expect(adapter.setItemCalls()).toBe(0);
      }),
      { numRuns: 200 },
    );
    fc.assert(
      fc.property(v2DataArbitrary, (data) => {
        const snapshot = createProgressStore(
          createMemoryStorage({ [storageKey]: JSON.stringify(data) }),
        ).snapshot();
        expect(snapshot.soundOn).toBe(false);
        expect(snapshot.candyBalance).toBe(data.candy);
        expect(snapshot.checkpoint).toEqual(data.checkpoint);
      }),
      { numRuns: 200 },
    );
    fc.assert(
      fc.property(v3DataArbitrary, (data) => {
        // The Coach color rules (ticket 11) repair a color that names an Accessory; that is not this test's subject.
        fc.pre(!data.unlocks.some((entry) => entry.id === data.coach.color && entry.kind === 'accessory'));
        const snapshot = createProgressStore(
          createMemoryStorage({ [storageKey]: JSON.stringify(data) }),
        ).snapshot();
        expect(snapshot.soundOn).toBe(false);
        expect(snapshot.candyBalance).toBe(data.candy);
        expect(snapshot.checkpoint).toEqual(data.checkpoint);
        expect(snapshot.unlocks).toEqual(data.unlocks);
        expect(snapshot.coach).toEqual(data.coach);
      }),
      { numRuns: 200 },
    );
  });

  it('a damaged settings member is repaired to sound off and Candy, history, checkpoint, Unlocks and Coach are kept', () => {
    const damaged: readonly unknown[] = [null, [], 1, 'on', {}, { soundOn: 'true' }, { soundOn: null }];
    for (const settings of damaged) {
      const text = JSON.stringify({ ...fullData, settings });
      const snapshot = createProgressStore(createMemoryStorage({ [storageKey]: text })).snapshot();
      expect(snapshot.soundOn).toBe(false);
      expect(snapshot.candyBalance).toBe(fullData.candy);
      expect(snapshot.welcomeGiftGranted).toBe(true);
      expect(snapshot.history).toEqual([record]);
      expect(snapshot.checkpoint).toEqual(fullData.checkpoint);
      expect(snapshot.unlocks).toEqual(fullData.unlocks);
      expect(snapshot.coach).toEqual(fullData.coach);
    }
  });

  it('an unchanged setSoundOn writes nothing and keeps the snapshot', () => {
    const adapter = createSpyAdapter();
    const store = createProgressStore(adapter);
    const before = store.snapshot();
    expect(store.setSoundOn(false)).toEqual({ changed: false, reason: 'unchanged' });
    expect(store.snapshot()).toBe(before);
    expect(adapter.setItemCalls()).toBe(0);

    store.setSoundOn(true);
    expect(adapter.setItemCalls()).toBe(1);
    const on = store.snapshot();
    expect(store.setSoundOn(true)).toEqual({ changed: false, reason: 'unchanged' });
    expect(store.snapshot()).toBe(on);
    expect(adapter.setItemCalls()).toBe(1);
  });

  it('a non-boolean setSoundOn is invalid and changes nothing', () => {
    const adapter = createSpyAdapter();
    const store = createProgressStore(adapter);
    store.setSoundOn(true);
    const before = store.snapshot();
    const writes = adapter.setItemCalls();
    for (const value of [1, 0, 'true', null, undefined, {}, []]) {
      expect(store.setSoundOn(value as unknown as boolean)).toEqual({
        changed: false,
        reason: 'invalid',
      });
    }
    expect(store.snapshot()).toBe(before);
    expect(adapter.setItemCalls()).toBe(writes);
  });

  it('setSoundOn sees a change made by another store', () => {
    const adapter = createSpyAdapter();
    const first = createProgressStore(adapter);
    const second = createProgressStore(adapter);
    first.setSoundOn(true);
    const writes = adapter.setItemCalls();

    expect(second.setSoundOn(true)).toEqual({ changed: false, reason: 'unchanged' });
    expect(second.snapshot().soundOn).toBe(true);
    expect(adapter.setItemCalls()).toBe(writes);

    expect(second.setSoundOn(false)).toEqual({ changed: true, soundOn: false });
    expect(createProgressStore(adapter).snapshot().soundOn).toBe(false);
  });

  it('setSoundOn works in memory when storage throws', () => {
    const adapter = createSpyAdapter({}, 'both');
    const store = createProgressStore(adapter);
    expect(store.snapshot().soundOn).toBe(false);
    expect(store.snapshot().persistent).toBe(false);
    expect(store.setSoundOn(true)).toEqual({ changed: true, soundOn: true });
    expect(store.snapshot().soundOn).toBe(true);
    expect(store.setSoundOn(true)).toEqual({ changed: false, reason: 'unchanged' });
  });

  it('a failing setItem keeps the Sound_Setting in memory', () => {
    const adapter = createSpyAdapter({}, 'write');
    const store = createProgressStore(adapter);
    expect(store.setSoundOn(true)).toEqual({ changed: true, soundOn: true });
    expect(store.snapshot().soundOn).toBe(true);
    expect(store.snapshot().persistent).toBe(false);
    expect(store.setSoundOn(false)).toEqual({ changed: true, soundOn: false });
    expect(store.snapshot().soundOn).toBe(false);
    expect(adapter.backing.getItem(storageKey)).toBeNull();
  });

  it('setSoundOn in a newer-version store writes nothing', () => {
    const text = storedTextOf({ ...fullData, schemaVersion: schemaVersion + 1 } as never);
    const adapter = createSpyAdapter({ [storageKey]: text });
    const store = createProgressStore(adapter);
    expect(store.snapshot().persistent).toBe(false);
    expect(store.setSoundOn(true)).toEqual({ changed: true, soundOn: true });
    expect(store.snapshot().soundOn).toBe(true);
    expect(adapter.setItemCalls()).toBe(0);
    expect(adapter.backing.getItem(storageKey)).toBe(text);
  });

  it('other operations keep the Sound_Setting', () => {
    const adapter = createMemoryStorage();
    const store = createProgressStore(adapter);
    store.setSoundOn(true);

    store.grantWelcomeGift();
    expect(store.snapshot().soundOn).toBe(true);
    store.recordWorkout(record);
    expect(store.snapshot().soundOn).toBe(true);
    store.unlock({ id: 'witch-hat', kind: 'accessory', price: 15 });
    expect(store.snapshot().soundOn).toBe(true);
    store.setAccessoryEquipped('witch-hat', false);
    store.equipColor(null);
    store.setCoachName('Bonny');
    expect(store.snapshot().soundOn).toBe(true);
    store.clearCheckpoint();
    expect(store.snapshot().soundOn).toBe(true);

    expect(storedOf(adapter)).toMatchObject({ schemaVersion, settings: { soundOn: true } });
    expect(createProgressStore(adapter).snapshot().soundOn).toBe(true);
  });
});
