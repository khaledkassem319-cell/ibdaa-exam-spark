# Project memory

## Product intent & audience

- Vite-React web app (Arabic UI) — an exam/training platform with an admin dashboard.
- Core domains: authentication, students management, questions management & import, exams, results, announcements, settings, training tracks & attempts.
- Admin account: khaledkassem319@gmail.com (sole admin, seeded).
- Audience: admins manage exams/training; students are the end consumers of exam-taking screens.

## Brand personality & voice

- Arabic-language RTL interface; professional/operational tone.
- Content quality matters: Arabic wording in questions must be grammatically clean (user cares about phrasing quality, fixed awkward formulations).

## Visual design & UX direction

- Admin dashboard pattern: sidebar-based sections implied by functional groupings.
- Exam-taking UI: reading passage is displayed on-screen in front of the student alongside questions (text shown automatically with each question).
- Post-submission feedback: each question includes an explanation of the correct answer shown to the student after grading.

## Decisions, constraints & rationale

- Backend: 45 server functions bound to frontend (auth, dashboard, students, questions/import, exams, announcements, results, settings, training, attempts).
- Original gap was an empty DB; created and seeded (5 training tracks, 23 sections, 196 questions, 6 mock exams, 8 announcements). Type-check clean, 7 test suites pass; login and admin CRUD verified.
- Added "اختبار نافس — الفهم القرائي العميق (1)" in the نافس track: 45 min, 12 MCQs on a single long passage ("بيت الحكمة"), questions distributed 3/3/3/3 across the four reading-comprehension levels: literal (حرفي), inferential (تفسيري), critical (نقدي), creative (إبداعي). Published and available on the نافس exams page.
- During seeding, lesson learned: insert-then-link questions requires verifying the linking query (initial link failed silently); also watch for corrupted/attached Arabic characters when inserting long texts — verify text integrity in DB after insert.

## Open questions & assumptions

- Student-facing flows beyond this exam screen not yet fully verified.
- Styling/component library, hosting, and auth mechanism details not yet established.
- Whether question import format and exam scheduling rules need further specification.
- Whether more deep-reading exams (level 2+, other passages) are wanted to extend the نافس series.