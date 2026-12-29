# CoreVault Firestore Security Specification

## Data Invariants
1. **Admin-Only Inventory Publication**: Only verified admins (`ranjhafarhan363@gmail.com` or `/admins/{uid}` holders) may create, publish, edit, or delete products. AI workflows never write directly to `/products`.
2. **Draft Isolation**: Unauthenticated visitors and regular customers can only read and list products where `status == 'published'`.
3. **Self-Assigned Role Prevention**: Customers creating `/users/{uid}` must have `role == 'customer'` and cannot escalate to `'admin'`.
4. **PII Isolation**: `/users/{uid}`, `/orders/{orderId}`, and `/orders/{orderId}/items/{itemId}` are readable strictly by the owning user or an admin. `/contactInquiries` is readable only by admins.
5. **Safe Atomic Stock Deduction**: Signed-in verified customers placing an order can only decrement `stockQuantity` on a published product (`incoming().stockQuantity >= 0 && incoming().stockQuantity < existing().stockQuantity`), modifying only `stockQuantity`, `salesCount`, and `updatedAt`.
6. **Immutable Audit Trail**: `/auditLogs` records can be created by admins only and can never be modified or deleted.
7. **Terminal State Locking**: Orders marked `'delivered'` or `'cancelled'` cannot be altered by customers; only admins can override states.
8. **Temporal Integrity**: `createdAt` and `updatedAt` must match `request.time` on creation/update.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Customer tries creating `/users/{uid}` with `role: "admin"`.
2. Customer tries updating `/users/{uid}` to flip `role` to `"admin"`.
3. Unauthenticated visitor attempts to read a product with `status: "draft"`.
4. Customer attempts to create or publish a `/products/{id}` record directly.
5. Customer attempts to update a product's `pricePkr` or `status`.
6. Customer attempts to increment `stockQuantity` instead of decrementing it during checkout.
7. Non-owner reads another user's `/orders/{otherOrderId}`.
8. Non-owner reads `/orders/{otherOrderId}/items/{itemId}`.
9. Customer attempts to list all `/orders` without filtering by their own `customerUid`.
10. Customer tries creating `/orders/{id}` with `status: "delivered"` or `paymentStatus: "paid"`.
11. Unverified email account matching admin email string tries accessing `/aiAnalyses` or `/auditLogs`.
12. Any user tries injecting a 2KB poisoned document ID or shadow field (e.g., `isVerified: true`) into `/products`, `/orders`, or `/contactInquiries`.
