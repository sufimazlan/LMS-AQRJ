# ADR 0004: Classes, fees and families on the same records

Date: 2026-12-24. Status: accepted.

## Decision

A **student** is AQRJ's own record (class, attendance, fees). A **learner** is a profile inside
a family's account (lessons, recordings). They are linked once, with an eight-letter code that
staff send by WhatsApp. Either can exist without the other: most students' families never need
an account, and an online learner may never come to a class.

## Rules that follow

- **A fee payment is an ordinary transaction** (`transactions.fee_id`), so the daily money, the
  finance check and the fee list can never disagree. Voiding it reopens the fee.
- **A plan opens only when staff confirm the money.** `private.account_plan()` reads `passes`;
  the browser cannot give itself a plan.
- **WhatsApp messages are typed for the person, never sent by the app.** A person presses send.
- **The finance check is plain arithmetic** in `src/lib/office/health.ts`. Its limits are there.
- **Recordings** are private, two a week for each learner, and need recorded consent.
- **No Quran text or recitation is generated.** The read-aloud button reads our own
  instructions only.
- **Text starts large** for learners up to 8, from 45, or of unknown age. A person's own choice wins.

## The demo

`npm run demo` builds the same screens on the same migrations with a database inside the browser
and made-up people. `npm run test:db` uses the same engine. Neither touches a real project.
