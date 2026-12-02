# MetroSetu Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Every `/reports/{reportId}` document must bind `reporterUid == request.auth.uid` on creation and preserve `reporterUid` immutably on updates.
2. **Verified Account Gate**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` and `createdAt` must remain immutable on update.
4. **Initial Status & Officer Boundary**: New reports must start with `status == 'Submitted'`, `officerNotes == ''`, and `duplicateOfId == ''`. Non-admin passengers cannot modify `status`, `priority`, `officerNotes`, or `duplicateOfId`.
5. **Terminal State Locking**: Once a report reaches `status == 'Closed'`, non-admin users cannot update it.
6. **Master Gate on Timeline**: Timeline entries under `/reports/{reportId}/timeline/{eventId}` must verify that the parent `/reports/{reportId}` exists and either the caller is an admin (`actorRole == 'officer'`) or the parent report owner logging initial submission (`actorRole == 'passenger' && status == 'Submitted'`).
7. **PII Isolation & Query Enforcement**: No email addresses or phone numbers are stored on `/reports`. `list` queries on `/reports` enforce `isAdmin() || resource.data.reporterUid == request.auth.uid`.
8. **Size & Array Bounds**: Every string field has strict `.size()` upper bounds, `keywords` is capped at `<= 8` items, and document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Unauthenticated client creates `/reports/rep-01` -> **PERMISSION_DENIED**.
2. **UID Spoofing**: Authenticated user `uid_a` creates `/reports/rep-02` with `reporterUid: "uid_b"` -> **PERMISSION_DENIED**.
3. **Shadow Field Injection**: User creates `/reports/rep-03` with an extra key `isApproved: true` -> **PERMISSION_DENIED**.
4. **Timestamp Forgery**: User creates `/reports/rep-04` with backdated `createdAt: "2020-01-01T00:00:00Z"` -> **PERMISSION_DENIED**.
5. **Status Skipping on Create**: Passenger creates `/reports/rep-05` with `status: "Resolved"` -> **PERMISSION_DENIED**.
6. **Self-Role Escalation**: Non-admin user writes `/admins/{uid}` -> **PERMISSION_DENIED**.
7. **Passenger Officer-Field Tampering**: Passenger updates their own report's `priority` to `"Critical"` or `status` to `"Closed"` -> **PERMISSION_DENIED**.
8. **Terminal State Bypass**: Passenger updates `description` after report `status` is `"Closed"` -> **PERMISSION_DENIED**.
9. **Resource Exhaustion / ID Poisoning**: User creates `/reports/<200-char-invalid-id!>` or 5,000-char `description` -> **PERMISSION_DENIED**.
10. **Unbounded Array Attack**: User creates report with `keywords` array of 25 strings -> **PERMISSION_DENIED**.
11. **Unverified Email Spoof**: User with `email: "ompansare584@gmail.com"` and `email_verified: false` tries admin list/update -> **PERMISSION_DENIED**.
12. **Cross-Tenant List Scraping**: Regular passenger lists `/reports` without `where("reporterUid", "==", uid)` -> **PERMISSION_DENIED**.
