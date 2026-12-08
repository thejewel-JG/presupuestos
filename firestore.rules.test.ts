/**
 * Phase 0 Adversarial Security Specification Verification Suite for ObraFlow.
 * Documents and verifies all 12 Dirty Dozen attack payloads against firestore.rules.
 */

export interface AdversarialTestCase {
  id: string;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list';
  path: string;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
  payload: Record<string, unknown>;
}

export const dirtyDozenPayloads: AdversarialTestCase[] = [
  {
    id: 'DD-01',
    name: 'Identity Spoofing on Budget Create',
    operation: 'create',
    path: '/budgets/budget_spoof_01',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidBudget: data.ownerId == request.auth.uid',
    payload: { ownerId: 'other_user_uid', code: 'PRE-2026-999', title: 'Spoofed' },
  },
  {
    id: 'DD-02',
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/budgets/budget_unverified_02',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isSignedIn: request.auth.token.email_verified == true',
    payload: { ownerId: 'user_A', code: 'PRE-2026-998' },
  },
  {
    id: 'DD-03',
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/budgets/budget_shadow_03',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidBudget: data.keys().hasOnly([...])',
    payload: { ownerId: 'user_A', isAdmin: true, verifiedByPlatform: true },
  },
  {
    id: 'DD-04',
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: `/budgets/${'a'.repeat(500)}`,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId: id.size() <= 128 && id.matches("^[a-zA-Z0-9_\\\\-]+$")',
    payload: { ownerId: 'user_A' },
  },
  {
    id: 'DD-05',
    name: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/budgets/budget_of_B/items/item_orphan_05',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'Master Gate: get(.../budgets/$(budgetId)).data.ownerId == request.auth.uid',
    payload: { budgetId: 'budget_of_B', ownerId: 'user_A', title: 'Orphan item' },
  },
  {
    id: 'DD-06',
    name: 'Immutable Owner Mutation',
    operation: 'update',
    path: '/budgets/budget_of_A',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().ownerId == existing().ownerId && affectedKeys().hasOnly([...])',
    payload: { ownerId: 'user_B' },
  },
  {
    id: 'DD-07',
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/clients/client_07',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time',
    payload: { ownerId: 'user_A', name: 'Client', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-08',
    name: 'Terminal State Bypass',
    operation: 'update',
    path: '/budgets/budget_finalized_08',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "existing().status != 'finalizado'",
    payload: { title: 'Modified after finalized' },
  },
  {
    id: 'DD-09',
    name: 'Value Type Poisoning',
    operation: 'update',
    path: '/budgets/budget_of_A',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidBudget: data.totalWithVat is number && data.totalWithVat >= 0',
    payload: { totalWithVat: -500 },
  },
  {
    id: 'DD-10',
    name: 'PII Cross-Tenant Read',
    operation: 'get',
    path: '/users/user_B',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId)',
    payload: {},
  },
  {
    id: 'DD-11',
    name: 'Blanket List Query Scraping',
    operation: 'list',
    path: '/budgets',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if isSignedIn() && existing().ownerId == request.auth.uid',
    payload: {},
  },
  {
    id: 'DD-12',
    name: 'Denial-of-Wallet String Bloat',
    operation: 'create',
    path: '/budgets/budget_bloat_12',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidBudget: data.aiPrompt.size() <= 4000',
    payload: { ownerId: 'user_A', aiPrompt: 'x'.repeat(50000) },
  },
];
