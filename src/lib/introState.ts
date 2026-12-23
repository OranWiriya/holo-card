/**
 * Tracks whether the page intro animation has already played this session.
 * Module state resets on full page reload, so the intro replays only when
 * the page is actually opened, not when components remount (e.g. viewport
 * breakpoint changes).
 */
let introPlayed = false;

export function hasIntroPlayed(): boolean {
  return introPlayed;
}

export function markIntroPlayed(): void {
  introPlayed = true;
}
