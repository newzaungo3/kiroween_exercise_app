import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { soundClipPaths } from '@/ui/sound/clips';
import { createSoundPlayer } from '@/ui/sound/sound-player';
import { createFakeAudioBackend } from './support/celebration';

const setConfirmed = soundClipPaths.setConfirmed;
const candyPop = soundClipPaths.candyPop;

function setup(playMode?: Parameters<typeof createFakeAudioBackend>[0]) {
  const backend = createFakeAudioBackend(playMode);
  const player = createSoundPlayer(backend);
  return { backend, player };
}

describe('the Sound_Player', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('no Sound_Clip is loaded or played while the Sound_Setting is off', () => {
    const { backend, player } = setup();
    player.play('setConfirmed');
    player.playAfter('candyPop', 600);
    vi.advanceTimersByTime(5_000);
    expect(backend.loads).toEqual([]);
    expect(backend.plays).toEqual([]);
  });

  it('turning sound on loads each clip once', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.setEnabled(true);
    expect([...backend.loads].sort()).toEqual([candyPop, setConfirmed].sort());
  });

  it('turning sound off and on again loads nothing more', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.setEnabled(false);
    player.setEnabled(true);
    expect(backend.loads).toHaveLength(2);
  });

  it('a burst with sound on plays the Set_Confirmed_Sound from the start', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.play('setConfirmed');
    expect(backend.plays).toEqual([setConfirmed]);
  });

  it('the Candy_Pop_Sound waits 600 ms', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.playAfter('candyPop', 600);
    vi.advanceTimersByTime(599);
    expect(backend.plays).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(backend.plays).toEqual([candyPop]);
  });

  it('leaving, hiding or turning sound off cancels a waiting Candy_Pop_Sound', () => {
    const left = setup();
    left.player.setEnabled(true);
    left.player.playAfter('candyPop', 600);
    left.player.cancelPending();
    vi.advanceTimersByTime(1_000);
    expect(left.backend.plays).toEqual([]);

    const hidden = setup();
    hidden.player.setEnabled(true);
    hidden.player.playAfter('candyPop', 600);
    hidden.player.setPageHidden(true);
    hidden.player.setPageHidden(false);
    vi.advanceTimersByTime(1_000);
    expect(hidden.backend.plays).toEqual([]);

    const off = setup();
    off.player.setEnabled(true);
    off.player.playAfter('candyPop', 600);
    off.player.setEnabled(false);
    off.player.setEnabled(true);
    vi.advanceTimersByTime(1_000);
    expect(off.backend.plays).toEqual([]);
  });

  it('turning sound off stops a playing clip', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.play('setConfirmed');
    player.setEnabled(false);
    expect(backend.stops).toContain(setConfirmed);
    player.play('setConfirmed');
    expect(backend.plays).toEqual([setConfirmed]);
  });

  it('a failed play is dropped and the next one is tried', async () => {
    const { backend, player } = setup({
      playMode: (call) => (call === 0 ? 'reject' : call === 1 ? 'throw' : 'succeed'),
    });
    player.setEnabled(true);
    expect(() => player.play('setConfirmed')).not.toThrow();
    expect(() => player.play('setConfirmed')).not.toThrow();
    player.play('candyPop');
    await Promise.resolve();
    expect(backend.plays).toEqual([setConfirmed, setConfirmed, candyPop]);
  });

  it('a clip asked to play while playing restarts', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.play('setConfirmed');
    player.play('setConfirmed');
    expect(backend.plays).toEqual([setConfirmed, setConfirmed]);
    expect(backend.restarts).toEqual([setConfirmed]);
  });

  it('hidden pages play nothing and nothing replays', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.setPageHidden(true);
    player.play('setConfirmed');
    player.playAfter('candyPop', 600);
    vi.advanceTimersByTime(1_000);
    player.setPageHidden(false);
    vi.advanceTimersByTime(1_000);
    expect(backend.plays).toEqual([]);
  });

  it('dispose stops, cancels and releases everything', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.play('setConfirmed');
    player.playAfter('candyPop', 600);
    player.dispose();
    vi.advanceTimersByTime(1_000);
    expect(backend.plays).toEqual([setConfirmed]);
    expect([...backend.stops].sort()).toEqual([candyPop, setConfirmed].sort());
    expect([...backend.releases].sort()).toEqual([candyPop, setConfirmed].sort());
    player.setEnabled(true);
    player.play('candyPop');
    expect(backend.loads).toHaveLength(2);
    expect(backend.plays).toEqual([setConfirmed]);
  });

  it('only the two clips can play', () => {
    const { backend, player } = setup();
    player.setEnabled(true);
    player.play('setConfirmed');
    player.play('candyPop');
    player.playAfter('candyPop', 10);
    vi.advanceTimersByTime(100);
    const allowed = new Set([setConfirmed, candyPop]);
    expect(backend.loads.every((path) => allowed.has(path))).toBe(true);
    expect(backend.plays.every((path) => allowed.has(path))).toBe(true);
    expect(allowed.size).toBe(2);
  });
});
