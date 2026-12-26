/**
 * "Keep me signed in". It is on unless the person turns it off; then closing the site signs them out, for a computer that is not theirs.
 * sessionStorage lasts exactly as long as the tab or installed app is open, so its absence on the next start means it was closed.
 */
const FORGET_KEY = 'macrolift-forget-on-close';
const OPEN_KEY = 'macrolift-still-open';

export function setRememberMe(remember: boolean): void {
  try {
    if (remember) {
      localStorage.removeItem(FORGET_KEY);
    } else {
      localStorage.setItem(FORGET_KEY, 'true');
      sessionStorage.setItem(OPEN_KEY, 'true');
    }
  } catch {
    // Storage blocked: nothing is kept between visits anyway.
  }
}

export function closedAfterUnrememberedSignIn(): boolean {
  try {
    return localStorage.getItem(FORGET_KEY) !== null && sessionStorage.getItem(OPEN_KEY) === null;
  } catch {
    return false;
  }
}
