# Life RPG v2 Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to `userId`, must enforce `request.auth != null`, `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and `incoming().ownerId == request.auth.uid`.
2. `ownerId` and `createdAt` are immutable once created (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
3. Server timestamps (`request.time`) are strictly enforced on `createdAt` (create) and `updatedAt` (create/update).
4. Document path variables (`userId`, `questId`, `rewardId`, `docId`) are validated with `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) on single-document operations (`get`, `create`, `update`, `delete`).
5. No shadow/arbitrary keys: every collection validates `keys().hasAll(...) && keys().hasOnly(...)` on create and `diff(existing()).affectedKeys().hasOnly(...)` on update.
6. Every string field checks `.size()` bounds; numeric balances (`gold`, `xp`, `hp`, `cost`) check valid integer ranges.
7. Subscription escalation prevention: a user cannot self-assign `plan == 'pro'` arbitrarily via client Firestore writes; client creation defaults to `'free'`, trial activation permits transitioning once from `'free'` with `trialUsed == false` to `'pro_trial'` with `trialUsed == true`, and upgrading to `'pro'` is allowed ONLY via (a) verified admin (`isAdmin()`) or (b) atomic batch redemption of an `'unused'` SHA-256-hashed Pass Pro voucher in `/proCodes/{codeHash}` enforced via `get()` + `getAfter()`.
8. Pass Pro vouchers (`/proCodes/{codeHash}`) can only be created, listed, or revoked while `'unused'` by `isAdmin()` (`request.auth.token.email == 'nzuenzuekjjosueexo@gmail.com' && request.auth.token.email_verified == true`), cannot be enumerated by normal users (`allow list` requires `isAdmin()`), and become terminally locked once `status == 'used'`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1/profile/main` or `/proCodes/{hash}`.
2. Cross-user read/write: `uid2` attempts to read or write `/users/uid1/quests/q1`.
3. Unverified email write (`email_verified == false`) on `/users/uid1/quests/q1` or `/proCodes/{hash}` (including admin email spoofing with `email_verified: false`).
4. Identity spoofing on create: `uid1` sets `ownerId: "uid2"` inside `/users/uid1/quests/q1`.
5. Owner tampering on update: `uid1` modifies `ownerId` on an existing quest.
6. Shadow field injection: `uid1` adds `isAdmin: true` or `extra: 1` to `/users/uid1/profile/main` or `/proCodes/{hash}`.
7. Self-assigned Pro escalation: `uid1` creates or updates `/users/uid1/private/account` with `plan: "pro"` without an atomic matching `proCodes/{codeHash}` redemption.
8. Voucher replay / double-spend: `uid2` attempts to redeem a `proCodes/{codeHash}` voucher already marked `status: 'used'`, or attempts to reset `status` back to `'unused'`.
9. Client-forged timestamps: `uid1` sends an arbitrary past timestamp instead of `request.time`.
10. ID poisoning: `uid1` writes to `/users/uid1/quests/bad$id..with..chars` or >128 char ID, or non-SHA256 docId in `/proCodes/{id}`.
11. Unbounded string / array DoS: `uid1` sends a 500-char quest title or >60 cosmetics in `unlockedCosmetics`.
12. Non-admin `proCodes` listing/creation: `uid1` tries to `list` or `create` `/proCodes/{hash}` or delete a used voucher.
