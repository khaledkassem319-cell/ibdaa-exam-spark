# Project memory

## Product intent & audience

- Vite-React web app (Arabic UI) — an exam/training platform with an admin dashboard.
- Core domains: authentication (login/signup), students management, questions management & import, exams, results, announcements, settings, training tracks & attempts.
- Admin account: khaledkassem319@gmail.com (sole admin user, seeded).
- Audience: administrators managing exams/training; students presumably the end consumers (admin-side UI confirmed so far).

## Brand personality & voice

- Arabic-language interface (RTL assumed); professional/operational tone in assistant responses.

## Visual design & UX direction

- Admin dashboard pattern: sidebar-based sections implied by functional groupings (students, questions, exams, results, announcements, settings, training).
- No explicit styling system confirmed yet.

## Decisions, constraints & rationale

- Backend implemented as 45 server functions bound to frontend calls: auth, dashboard data, students (activate/deactivate/password/delete), questions & import, exams, announcements, results, settings, training, attempts.
- Code was complete from the start; real gap was an empty database — database was created and seeded.
- Seeded DB contents: 5 training tracks, 23 sections, 196 questions, 6 mock exams (158 questions total), 8 announcements.
- Type-check passes with no errors; 7 test suites all pass.
- Verified end-to-end: login works; admin dashboard reads/writes against populated DB.

## Open questions & assumptions

- Student-facing app/flows not yet confirmed (only admin side verified).
- Styling/component library, hosting, and auth mechanism details not yet established.
- Whether question import format and exam scheduling rules need further specification.