import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearScreenToReturnTo, rememberScreen, screenToReturnTo, tryRecoverFromChunkError } from './chunkRecovery';

describe('returning after an update reload', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns to the asked screen only after the app reloaded itself', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
    const reload = vi.fn();
    vi.stubGlobal('window', { location: { reload } });
    rememberScreen('academy');
    expect(screenToReturnTo()).toBeNull();
    expect(tryRecoverFromChunkError()).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(screenToReturnTo()).toBe('academy');
    clearScreenToReturnTo();
    expect(screenToReturnTo()).toBeNull();
  });
});
