// KielAds Firestore Security Rules Verification Spec
// Validates that all Dirty Dozen payloads are rejected by firestore.rules.

export const DIRTY_DOZEN_CASES = [
  { name: 'Self-assign admin role on user create', path: 'users/u1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Escalate role on user update', path: 'users/u1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user PII read', path: 'users/u2', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin list users', path: 'users', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Spoof campaign ownerUid', path: 'campaigns/c1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'XSS javascript: targetUrl', path: 'campaigns/c2', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on campaign', path: 'campaigns/c3', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized path ID poisoning', path: 'campaigns/' + 'a'.repeat(200), op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Forged impressions count on create', path: 'campaigns/c4', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Mutate immutable ownerUid on update', path: 'campaigns/c1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email campaign create', path: 'campaigns/c5', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin delete foreign campaign', path: 'campaigns/c_other', op: 'delete', expected: 'PERMISSION_DENIED' },
] as const;
