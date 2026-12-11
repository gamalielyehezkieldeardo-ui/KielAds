# KielAds Security Specification & Data Invariants

## 1. Data Invariants
1. **Unified Identity Integrity**: A `UserProfile` document at `/users/{userId}` can only be created by the verified owner (`request.auth.uid == userId`), must carry `role == 'member'` and `status == 'active'` on creation, and cannot escalate its own `role` or modify its immutable `userCode`.
2. **PII Isolation**: User email addresses inside `/users/{userId}` are never readable by other non-admin users (`allow get: if isOwner(userId) || isAdmin()`, `allow list: if isAdmin()`).
3. **Campaign Ownership & Instant Active Integrity**: Every `Campaign` document at `/campaigns/{campaignId}` must reference an existing `UserProfile` via `ownerUid == request.auth.uid`, enforce valid `https?://` target URLs, and start with `impressions == 0` and `clicks == 0`.
4. **Admin Moderation Boundary**: Only verified Super Admins (`gamalielyehezkieldeardo@yahoo.com` or UIDs listed in `/admins/{uid}`) may delete another user's violating campaign or list all user profiles.

## 2. Dirty Dozen Adversarial Payloads
1. Self-assigning `role: "admin"` during `/users/{uid}` creation -> Rejected.
2. Modifying `role` to `"admin"` on `/users/{uid}` update by owner -> Rejected.
3. Reading another user's `/users/{otherUid}` document with PII email -> Rejected.
4. Listing `/users` collection as a non-admin -> Rejected.
5. Creating a campaign with `ownerUid` spoofed to another user's UID -> Rejected.
6. Creating a campaign with a `javascript:alert(1)` `targetUrl` -> Rejected.
7. Injecting a shadow field `isVerified: true` on campaign creation -> Rejected.
8. Injecting a 2KB string into `campaignId` document path -> Rejected by `isValidId()`.
9. Forging `impressions: 999999` on campaign creation -> Rejected.
10. Modifying `ownerUid` or `createdAt` during campaign update -> Rejected.
11. Unverified email user attempting to create or update a campaign -> Rejected.
12. Non-admin user attempting to delete another user's campaign -> Rejected.
