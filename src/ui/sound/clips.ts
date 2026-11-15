export type SoundClipId = 'setConfirmed' | 'candyPop';

/** The one place that names the served Sound_Clip paths. */
export const soundClipPaths: { readonly [K in SoundClipId]: string } = {
  setConfirmed: '/assets/sounds/set_confirmed.mp3',
  candyPop: '/assets/sounds/candy_pop.mp3',
};
