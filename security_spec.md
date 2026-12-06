# BuildSmart Kenya Unified Firestore Security Specification

## 1. Data Invariants
1. User PII (`email`, `whatsappPhone`) resides solely in `/users/{userId}/private/contact` and is readable/writable only by the verified owner or verified admin.
2. User registration `/users/{userId}` and `/users/{userId}/private/contact` must occur atomically (`existsAfter`), cannot self-assign `role: 'admin'`, and cannot start with `bundleActive: true`.
3. Every `/quotes/{quoteId}` (supporting both Space Builder `SavedProject` and legacy quote requests) belongs strictly to `ownerUid == request.auth.uid` (and `userId == request.auth.uid` when present), uses `request.time`, and enforces bounded dimensions and KSh totals.
4. Every `/purchases/{purchaseId}` receipt belongs strictly to `ownerUid == request.auth.uid`, enforces valid `productId` and exact KSh pricing (`350`, `950`, `1500`, `1950`), and is immutable after creation.
5. Activating `bundleActive: true` on `/users/{userId}` requires a non-empty `bundleReceiptRef` (`size >= 6`) and cannot be self-assigned during initial profile creation.
6. Hardware benchmark documents in `/vendor_prices/{storeId}` allow public reads and strictly verified authenticated writes (`updatedByUid == request.auth.uid`, bounded prices, `request.time`), while `/price_history/{pointId}` writes are strictly admin-only.
7. Registered QS / Stamped BOQ review requests in `/qs_requests/{requestId}` allow validated creates by guests (`userId == null`) or signed-in users (`userId == request.auth.uid`) with `status == 'new'` and `request.time`, while `get`/`list` are restricted strictly to signed-in owners or verified admins to protect contact phone numbers.
8. Paid orders and customer leads in `/leads/{leadId}` enforce strict ID, bounded fields, numeric totals >= 0, and `request.time` on creation (`userId == null` for guest checkouts or `userId == request.auth.uid`), while `get`/`list` are restricted strictly to the creating user or the verified bootstrapped admin (`bldsmartkenya@gmail.com`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/list on `/quotes`, `/purchases`, or `/users`.
2. Reading another user's `/users/{otherUid}/private/contact`, `/quotes/{id}`, or `/purchases/{id}`.
3. Creating `/users/{uid}` with `bundleActive: true` or `role: 'admin'` on signup.
4. Updating `/users/{uid}` to `bundleActive: true` without a `bundleReceiptRef`.
5. Creating `/purchases/{id}` with `amountKsh: 1` for `builder-pass-30d` (price tampering).
6. Updating or deleting an immutable `/purchases/{id}` receipt.
7. Creating `/quotes/{id}` with `ownerUid` set to another UID (identity spoofing).
8. Creating a legacy quote with `status: 'dispatched'` or client-supplied `etimsControlNumber`.
9. Adding undeclared shadow fields to `/quotes/{id}`, `/purchases/{id}`, or `/vendor_prices/{storeId}`.
10. Creating documents with oversized or invalid-character IDs (`>128` chars or `/`).
11. Supplying client-forged `createdAt` or `updatedAt` timestamps instead of `request.time`.
12. Spoofing admin email (`bldsmartkenya@gmail.com`) with `email_verified: false`.
