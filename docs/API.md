# API

All endpoints live under `/api/partner`. Authentication is the session cookie `koken_hub_session`,
set by the sign-in form. JSON in, JSON out. Errors use `{ "message": "..." }` with 400, 401, 403,
404, 409, 429 or 500.

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/api/partner/session` | any signed-in user | Own identity, organization, verification and staff flag |
| POST | `/api/partner/session/logout` | any | Clears the cookie and redirects to `/partner` |
| POST | `/api/partner/compatibility` | verified business or staff | Compatibility decision from approved records |
| POST | `/api/partner/capacity` | verified business or staff | Preliminary capacity estimate |
| POST | `/api/partner/ai` | verified business or staff | Answer from approved knowledge, with citations |
| GET | `/api/partner/documents/:id/download` | depends on document access level | File download, recorded |

## POST /api/partner/compatibility

```json
{ "manufacturer": "DEMO Vapor Devices", "model": "X1", "heatingTechnology": "Resistive blade", "stickLengthMm": 45.2, "diameterMm": 7.1 }
```

```json
{
  "result": {
    "result": "COMPATIBLE",
    "label": "Verified compatible",
    "reasons": ["An engineering-approved compatibility record exists for this device model.", "Stick length is within the validated tolerance of 0.5 mm."],
    "evidence": ["DEMO — Compatibility test report"],
    "validatedAt": "2026-12-14T13:06:48.198Z",
    "limitations": "DEMO record."
  }
}
```

Possible `result` values: `COMPATIBLE`, `INCOMPATIBLE`, `INSUFFICIENT_EVIDENCE`, `REVIEW_REQUIRED`.
A missing or unapproved record can never return `COMPATIBLE`.

## POST /api/partner/capacity

```json
{ "volume": 500000, "startDate": "2027-01-05" }
```

Returns `productionDays`, `calendarDays`, `dailyCapacity`, `utilizationPct`, `earliestStart`,
`earliestEnd` and `assumptions[]`. Returns 409 when no active factory configuration exists.

## POST /api/partner/ai

```json
{ "question": "How does the OEM project review process work?", "conversationId": "optional" }
```

```json
{ "conversationId": "cmx...", "answer": "...", "citations": [{ "title": "...", "sourceRef": "DEMO-POL-002", "id": "kn-..." }], "confidence": 0.83, "escalated": false, "mode": "local" }
```

With no matching approved source, `answer` is exactly: "This information requires confirmation from
our team." and `escalated` is true.

## Limits

- Compatibility: 20 checks per user per hour.
- Capacity: 30 estimates per user per hour.
- Assistant: 30 questions per user per hour.
- Login: 8 attempts per email per 10 minutes; account lock after 10 failed attempts.

The limiter is in-process memory. With more than one app instance, move it to Redis; the interface in
`src/lib/ratelimit.ts` stays the same.

## Server actions

Forms on the site use Next.js server actions, not REST, for project drafts, project submission,
inquiries, meetings, settings and every staff decision. They validate with the same Zod schemas and
write the same audit entries. See `src/app/partner/portal/actions.ts` and
`src/app/partner/admin/actions.ts`.
