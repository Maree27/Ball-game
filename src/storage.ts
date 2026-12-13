// Saved progress, kept on the device only (no accounts, no network).
export interface Save {
  stars: Record<string, number>; // best stars per song
  gems: number; // total gems collected (unlocks buddies)
  buddy: string;
  music: boolean;
  sfx: boolean;
  tutorialDone: boolean;
  plays: number;
}

const KEY = 'bouncy-buddy-save-v1';

const defaults: Save = { stars: {}, gems: 0, buddy: 'sunny', music: true, sfx: true, tutorialDone: false, plays: 0 };

export function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { ...defaults, stars: {} };
}

export function persist(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
