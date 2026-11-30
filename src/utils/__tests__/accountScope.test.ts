import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountKey, setAccountScope } from '../accountScope';
import { cloudAiAllowed, grantCloudConsent, setAiPrivacyMode } from '../aiPrivacy';
import { getSavedWorkspaceMode, saveWorkspaceMode } from '../workspacePreferences';

afterEach(() => { setAccountScope(null); vi.unstubAllGlobals(); });
describe('Account separation', () => {
  it('keeps workspace preferences and Cloud AI consent separate across accounts', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    setAccountScope('alice');
    const key = accountKey('workspace');
    saveWorkspaceMode('analyst'); setAiPrivacyMode('cloud_ai'); grantCloudConsent();
    setAccountScope('bob');
    expect(accountKey('workspace')).not.toBe(key);
    expect(getSavedWorkspaceMode()).toBeNull();
    expect(cloudAiAllowed()).toBe(false);
    setAccountScope('alice');
    expect(getSavedWorkspaceMode()).toBe('analyst');
    expect(cloudAiAllowed()).toBe(true);
    setAccountScope(null);
    expect(getSavedWorkspaceMode()).toBeNull();
    expect(cloudAiAllowed()).toBe(false);
  });
});
