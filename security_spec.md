# ObraFlow Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document in `/users/{userId}` belongs strictly to `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`).
2. Every top-level business document (`/budgets/{budgetId}`, `/clients/{clientId}`, `/works/{workId}`, `/priceItems/{priceItemId}`) has an immutable `ownerId == request.auth.uid`, strict `createdAt == request.time` on creation, and `updatedAt == request.time` on every write.
3. Every subcollection document under `/budgets/{budgetId}/chapters/{chapterId}` and `/budgets/{budgetId}/items/{itemId}` enforces the Master Gate via `get(/databases/$(database)/documents/budgets/$(budgetId)).data.ownerId == request.auth.uid`, preventing orphaned writes or cross-tenant tampering.
4. Budget documents with terminal status `'finalizado'` cannot be mutated further (`existing().status != 'finalizado'`).
5. All ID path variables (`userId`, `budgetId`, `chapterId`, `itemId`, `clientId`, `workId`, `priceItemId`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
6. Every string field is strictly bounded with `.size() <= maxLength` matching `firebase-blueprint.json`, and every numeric monetary/quantity field is validated within safe non-negative bounds.
7. All `allow list` rules explicitly evaluate `resource.data.ownerId == request.auth.uid` (never `allow list: if isSignedIn();`).

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Budget Create**: Authenticated user A submits `ownerId: "user_B"` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a budget -> `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection**: User submits valid budget plus `isAdmin: true` or `verifiedByPlatform: true` -> `PERMISSION_DENIED` (`hasOnly()` gate).
4. **Path Variable ID Poisoning**: User creates `/budgets/${'a'.repeat(500)}` or ID with `../` -> `PERMISSION_DENIED` (`isValidId()`).
5. **Orphaned Subcollection Write**: User A creates `/budgets/budget_of_B/items/item1` -> `PERMISSION_DENIED` (Master Gate `get()`).
6. **Immutable Owner Mutation**: User A tries to update `ownerId` or `createdAt` on an existing budget -> `PERMISSION_DENIED`.
7. **Client-Forged Timestamp**: User submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` (`request.time`) -> `PERMISSION_DENIED`.
8. **Terminal State Bypass**: User attempts to modify a budget whose `existing().status == 'finalizado'` -> `PERMISSION_DENIED`.
9. **Value Type Poisoning**: User updates `totalWithVat` to a string `"999999"` or negative number `-100` -> `PERMISSION_DENIED`.
10. **PII Cross-Tenant Read**: User A reads `/users/user_B` or `/clients/client_of_B` -> `PERMISSION_DENIED`.
11. **Blanket List Query Scraping**: User A queries `/budgets` without `where('ownerId', '==', A)` -> `PERMISSION_DENIED` (`resource.data.ownerId == request.auth.uid`).
12. **Denial-of-Wallet String Bloat**: User submits `aiPrompt` with 50,000 characters -> `PERMISSION_DENIED` (`size() <= 4000`).
