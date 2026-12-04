# Security Specification — VietTalk Firestore

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and whose Google account email is verified (`request.auth.token.email_verified == true` for writes).
2. `UserProfile.uid`, `UserProfile.createdAt`, and `ConversationEntry.ownerId` / `ConversationEntry.createdAt` are immutable after creation.
3. Every `createdAt` and `updatedAt` timestamp must equal `request.time` (server timestamp).
4. A `ConversationEntry` at `/users/{userId}/conversations/{entryId}` cannot exist without its parent `/users/{userId}` document belonging to `request.auth.uid`.
5. No shadow fields or oversized strings (`> 4000` chars for text, `> 128` chars for IDs) are permitted.
6. All `list` queries on `/users/{userId}/conversations` enforce `resource.data.ownerId == request.auth.uid` at the rule level without relying on client query filtering.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of user profile**: `GET /users/user123` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-user profile read (PII leak)**: `GET /users/victimUid` as `attackerUid` -> `PERMISSION_DENIED`.
3. **Unverified email write**: `CREATE /users/user123` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **UID spoofing on profile create**: `CREATE /users/user123` as `user123` with `uid: "victimUid"` -> `PERMISSION_DENIED`.
5. **Shadow field injection on profile**: `CREATE /users/user123` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Client-forged timestamp on profile**: `CREATE /users/user123` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Immutable field mutation on profile update**: `UPDATE /users/user123` modifying `createdAt` or `uid` -> `PERMISSION_DENIED`.
8. **Invalid settings enum value**: `UPDATE /users/user123` with `settings.speechSpeed: "warp"` -> `PERMISSION_DENIED`.
9. **Path ID poisoning**: `CREATE /users/user123/conversations/bad$id!with/slash` -> `PERMISSION_DENIED`.
10. **Cross-user conversation creation**: `CREATE /users/victimUid/conversations/entry1` as `attackerUid` -> `PERMISSION_DENIED`.
11. **Oversized sourceText DoW payload**: `CREATE /users/user123/conversations/entry1` with `sourceText` length `5000` (> 4000) -> `PERMISSION_DENIED`.
12. **Blanket list scraping**: `LIST /users/victimUid/conversations` as `attackerUid` -> `PERMISSION_DENIED`.
