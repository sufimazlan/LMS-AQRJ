# ADR 0005: Attendance by card, and progress heard on the phone

Date: 2026-12-25. Status: accepted.

## Decision

- **A card with a QR code** marks attendance. Staff scan it at the door with any phone or tablet.
  The code is random, says nothing about the student, and only works for signed-in staff.
- **Progress** is one row for each surah or Iqra' page read (`progress`). A teacher's word moves
  a student on. Practice at home is shown beside it and never counts as passed.
- **The listener** ([Tilawa](https://github.com/yazinsai/tilawa) 3.0, MIT) works out the surah
  and verses on the phone. It fills in the form; a person decides.

We left out face recognition: it would keep children's faces for a job that a card does.

## Rules that follow

- **No sound leaves the phone or is kept.** Only the verses, the number of slips and the length
  arrive in the database. The library's usage reports are off (`telemetry: false`).
- **We serve the listener's files ourselves**, about 55 MB, fetched on first use and kept by the
  service worker. `scripts/copy-listener.mjs` downloads the models and checks their fingerprints.
  Its version and `onnxruntime-web` are pinned, because the files belong together.
- **Whole words only.** Tajwid is not judged. On the makers' 388 learner clips it found 42 of 70
  mistakes when it knew the passage and 20 of 70 when it did not, so it listens a second time
  once it knows the place. Nothing is published about young children: try it with our own first.
- **It cannot hear Iqra' books.** The teacher taps the page.
- **After class** `run_jobs` marks whoever is missing, but only when someone else was marked.
- **Pages follow the 604-page Madinah mushaf.** Verse counts and page starts are from the
  [Tanzil Project](https://tanzil.net), CC BY 3.0. No Quran text is shown.
