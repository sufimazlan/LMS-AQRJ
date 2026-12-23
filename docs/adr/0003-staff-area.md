# ADR 0003: The staff area lives in the same app

Date: 2026-12-23. Status: accepted.

## Decision

AQRJ's office work (daily money, receipts, quotations, invoices, announcements) is part of
this app, under `/urus`, on the same database as the lessons. It serves more than one
business: AQRJ and Servis Cuci Rumah today.

## Why

- One sign-in, one database, one place to back up. A second system would need its own.
- The main users hold a phone and one of them is 64. The area is built for a phone first:
  large text by default, one task a screen, words on every button, nothing to undo by hand.

## Rules that follow

- **Money is whole sen** in `bigint`. The database adds up documents; the app's own totals
  are only for display.
- **Nothing is deleted.** A mistake is voided with a reason. Triggers write every change to
  `audit_log`, which only a super admin can read.
- **Retries are safe.** The app makes a `client_key` before sending. The same key never
  records twice, so a weak signal cannot double an entry.
- **Every record has a business** (`unit_id`), with its own letterhead, bank details and
  document numbers. To add one: a row in `business_units`, then `UNITS` and the category
  lists in `src/lib/office/catalog.ts`.
- **Notifications start in the database.** Triggers and timed jobs write rows; the Worker
  only delivers them. Phones are a bonus: the list in the app is always complete.

## Receipt scanning on the phone

Tesseract runs in the browser, from files we serve ourselves. It costs nothing, works
offline after the first scan, and no receipt leaves AQRJ. The price is accuracy on crumpled
or faded paper, so a person always confirms the result next to the photo. If that turns out
to be too weak, `readPhoto` in `src/lib/office/ocr.ts` is the one function to replace.

Photos are kept in a private Supabase Storage bucket, not R2 as ADR 0002 planned for media:
they need the same access rules as the transactions, and 1 GB holds several thousand. They
are read with plain `fetch`, so the Storage client is still not in the bundle.

## Size budget

Staff pages may load 105 kB of JavaScript first, learners' pages stay at 90 kB. Staff open
the installed app every day, so the files are already on the phone. The scanner (about 8 MB)
and the PDF maker load only when used.

## The Worker

`worker/index.ts` wraps the file SvelteKit builds, to add the timer. The adapter therefore
reads `wrangler.adapter.jsonc`, and deploys use `wrangler.jsonc`.
