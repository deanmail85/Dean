# MinEedLaEed Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: Private user data (`email`, `termsAccepted`, `preferredCurrency`, `preferredLanguage`) lives exclusively in `/users/{userId}/private/info` and is readable/writable ONLY by `request.auth.uid == userId`. Public profiles (`/users/{userId}`) contain zero PII.
2. **Ownership Integrity**: Every created `UserPublicProfile`, `UserPrivateInfo`, `SavedListing`, `Listing`, `Conversation`, and `ChatMessage` must bind its identity field (`uid`, `sellerId`, `buyerId`, `senderId`) strictly to `request.auth.uid`, and owner fields are immutable on update.
3. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
4. **Terminal State Locking**: Once a `Listing` reaches `status == 'archived'`, no further updates are permitted. Active listings can be edited or marked `'sold'`; `'sold'` listings may only be relisted (`'active'`) or archived (`'archived'`).
5. **Master Gate on Subcollections**: Messages under `/conversations/{conversationId}/messages/{messageId}` require reading the parent conversation via `get()`/`getAfter()` and verifying the caller is `buyerId` or `sellerId`. Gallery photos under `/listings/{listingId}/photos/{photoId}` require reading the parent listing and verifying seller ownership on create/delete.
6. **Strict Schema & Volumetric Bounds**: All strings enforce exact `.size()` bounds matching `firebase-blueprint.json` (including `<= 140000` chars and `data:image/` prefix on listing photos); all creates enforce `hasAll` + `hasOnly`; all updates enforce named action branches with `affectedKeys().hasOnly(...)` paired with the full `isValid[Entity]` validator.
7. **Participant Read-Receipt Isolation**: In `/conversations/{conversationId}`, buyers may only update `buyerLastReadAt` and sellers may only update `sellerLastReadAt`, strictly equal to `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on User Create**: `POST /users/u1` with `{ ...validUser, isAdmin: true }`.
2. **PII Cross-User Read**: `GET /users/u1/private/info` authenticated as `u2`.
3. **User Identity Spoofing**: `POST /users/u1` authenticated as `u2` with `uid: "u1"`.
4. **Terms Bypass on Private Info**: `POST /users/u1/private/info` with `termsAccepted: false`.
5. **Listing Seller Spoofing**: `POST /listings/l1` authenticated as `u1` with `sellerId: "u2"`.
6. **Oversized String Resource Poisoning**: `POST /listings/l1` with `title` of 500 characters (`> 120`) or `imageUrl` exceeding 140,000 characters.
7. **ID Poisoning**: `POST /listings/bad$id!!` with invalid characters in document ID.
8. **Client Timestamp Forgery**: `POST /listings/l1` with backdated `createdAt` (`!= request.time`).
9. **Terminal Archived Listing Re-open**: `PATCH /listings/archivedListing` changing `status` from `'archived'` back to `'active'`.
10. **Listing Value Poisoning & Unauthorized Photo Injection**: `PATCH /listings/activeListing` changing `priceUsd` to `-50`, or `POST /listings/l1/photos/p1` by a non-owner or with non-image `dataUrl`.
11. **Non-Participant Conversation Read or Cross-Role Read-Receipt Tampering**: `GET /conversations/c1` as `u3`, or buyer attempting to update `sellerLastReadAt`.
12. **Non-Participant Message Injection**: `POST /conversations/c1/messages/m1` authenticated as `u3`.
