# Admin and user guide

## For partners

1. **Register** at `/partner/register`. Use a company email. The account belongs to the company.
2. **Send the business record** at `/partner/verification`: registration number, legal contact, and
   one sentence about your business and market.
3. **Wait for review.** Tools stay closed until the compliance team verifies the company. You still
   have access to your own settings.
4. **Use the portal** at `/partner/portal`:
   - *OEM projects*: build a brief in three steps, save a draft, submit when ready. Each brief gets a
     reference number and a stage list.
   - *Compatibility*: submit a device and get one of four answers. The answer names its evidence. A
     "review required" answer is an invitation to send the device documentation.
   - *Capacity*: enter a volume and an optional start date. The result is preliminary. It is not a
     delivery date.
   - *Documents*: download what your access level allows. Every download is recorded.
   - *Technical assistant*: ask a question. If no approved document covers it, the assistant says so.
   - *Inquiries*: ask an engineer, request a meeting, follow answers.
5. **Meetings** are requests. The account team confirms them; no calendar entry is created
   automatically.

## For staff

### Business verification
`/partner/admin` lists every organization. Add a short note, then choose Verify, Reject or Suspend.
A rejection note is shown to the partner. Every decision is written to the audit log.

### Capabilities
`/partner/admin/content` → *Manufacturing capabilities*. Create a record, then Approve it. Only
approved records appear to partners. Never create a record you cannot support with a document.

### Compatibility records
Same page. A record needs a device, a stick specification, a result and an **evidence document
title**. Without evidence, partners receive "insufficient evidence". The record is published already
approved, because only the engineering manager and super admin can create one.

### Documents
Upload a file (PDF, PNG, JPEG, TXT, CSV, 15 MB max), choose an access level:
- Public: anyone.
- Verified business: any verified company.
- Approved partner: only companies with a direct grant.
- Internal: staff only, never shown to a partner.

A quality manager or super admin must approve it before partners see it.

### Knowledge base
Add entries the assistant may use. Each entry needs a source reference. Remove outdated entries; the
assistant will otherwise keep quoting them.

### Projects and inquiries
`/partner/admin/work` changes a project's stage (the partner sees it) and answers inquiries. Answering
sends a notification to the partner who asked.

### Capacity
`/partner/admin` sets the active factory configuration. The planner refuses to run without one, so a
missing number can never be mistaken for a real one.

### Roles

| Role | Can |
|---|---|
| Super admin | Everything |
| Compliance manager | Verify organizations, approve documents, manage knowledge, view analytics |
| Engineering manager | Approve capabilities and compatibility records, set capacity, manage projects |
| Quality manager | Upload and approve documents, manage knowledge |
| Sales manager | Projects, inquiries, analytics |
| Account manager | Inquiries only |
| Verified partner | Own organization's tools only |

### Things to do before real use
1. Replace every DEMO record: capabilities, device, compatibility record, knowledge entries,
   document and the seed organizations.
2. Set a strong `AUTH_SECRET`.
3. Create the first real admin and delete the seed users. Demo logins stop working by themselves
   when `NODE_ENV=production`, but the accounts must still be deleted.
4. Run `NODE_ENV=production npm run check:production` and get "Production preflight passed."
5. Move to PostgreSQL and take a backup.
