// Set only from the verified Firebase session, never from a cached profile.
let accountId: string | null = null;
export function setAccountScope(uid: string | null) { accountId = uid; }
export function accountKey(key: string): string {
  return accountId ? `ecompulse_account:${accountId}:${key}` : `ecompulse_signed-out:${key}`;
}
