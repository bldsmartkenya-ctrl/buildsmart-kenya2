# BuildSmart Kenya Security Specification

## 1. Data Invariants
1. **Identity & Role Integrity**: A user document at `/users/{userId}` can only be created by the verified authenticated user matching `userId`, with `role` strictly in `['customer', 'vendor', 'contractor']` (never `'admin'`), and MUST atomically create `/users/{userId}/private/contact` in the same batch.
2. **PII Isolation**: User email and WhatsApp phone live in `/users/{userId}/private/contact` (or owner-only `/quotes/{quoteId}`), readable strictly by the document owner or verified admin.
3. **Quote Lifecycle Integrity**: All newly created quotes at `/quotes/{quoteId}` MUST start with `status == 'held'`, `manualHold == true`, `ownerUid == request.auth.uid`, and server timestamps (`request.time`). Non-admin owners CANNOT transition `status` to `'dispatched'` or issue `etimsControlNumber`.
4. **Vendor Pricing Integrity**: Public reads on `/vendor_prices/{storeId}` allow the Quote Studio to stay synced to live market rates, while writes require a verified `vendor` profile in `/users/{uid}` or a verified `admin`.
5. **Temporal & Structural Integrity**: Every document enforces strict `keys().hasAll(...)` / `keys().hasOnly(...)` schema bounds, string `.size()` limits, valid ID regex (`^[a-zA-Z0-9_\-]+$`), and server-enforced `request.time` timestamps.

## 2. The "Dirty Dozen" Payloads
1. **Self-Assigned Admin Role** on `/users/{uid}` create (`role: 'admin'`) -> DENIED.
2. **Orphan User Without Private Contact** on `/users/{uid}` create (missing batch `/users/{uid}/private/contact`) -> DENIED.
3. **Shadow Ghost Field** on `/users/{uid}` update (`isVerified: true`) -> DENIED.
4. **Role Self-Escalation** on `/users/{uid}` update (`role: 'vendor'` by a `'customer'`) -> DENIED.
5. **Cross-User PII Read** (`get` on `/users/otherUid/private/contact`) -> DENIED.
6. **Unauthenticated or Spoofed Quote Creation** (`ownerUid != request.auth.uid`) -> DENIED.
7. **State Shortcutting on Quote Create** (`status: 'dispatched'` on create) -> DENIED.
8. **Customer Self-Unlock on Quote Update** (`status: 'dispatched'` by non-admin owner) -> DENIED.
9. **Client Timestamp Forgery** (`createdAt` or `updatedAt != request.time`) -> DENIED.
10. **ID Poisoning** (`quoteId` > 128 chars or containing invalid symbols) -> DENIED.
11. **Non-Vendor Price Manipulation** (`create`/`update` on `/vendor_prices/active_market` by a `'customer'`) -> DENIED.
12. **Blanket Quote Listing** (`collection('quotes')` without `ownerUid == auth.uid` filter by non-admin) -> DENIED.
