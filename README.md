# Between the Love...🥰

A private birthday-site starter with an entry gate, MohanaRubha quiz/survey, separate ADMIN and MohanaRubha accounts, private media gallery, chat, and admin results.

## Important
This is a deployable **starter project**, not a live public website yet. The requested domain `msrm2926.com` must be registered and connected to a hosting provider before anyone can visit it. Do not publish private photos/videos until hosting, HTTPS, backups, and access controls have been checked.

## Setup (Node.js 20+)
1. Extract this ZIP.
2. Copy `.env.example` to `.env`.
3. Set a long random `SESSION_SECRET`.
4. Set `ENTRY_PASSWORD` to the private website entry password.
5. Set `ADMIN_PASSWORD` and `MOHANA_PASSWORD` to the same chosen password (as requested). Usernames are `ADMIN` and `MohanaRubha`.
6. Run `npm install`, then `npm start`.
7. Open `http://localhost:3000`.

For public hosting, use HTTPS, persistent disk storage for `data/`, a managed database/backups, and a hosting provider that supports Node.js. Keep `.env` private and never upload it to a public repository.

## Features
- Entry password gate before the site.
- Three-dot menu with Log In.
- Separate ADMIN and MohanaRubha roles for private media, chat, and the admin dashboard.
- Survey and quiz are available after the entry gate; quiz displays a percentage. Survey responses and quiz records are visible to ADMIN.
- Survey runs one prompt at a time; responses are optional text.
- Personal Image accepts common image/video formats, up to 50 MB per file.
- Private text chat between the two signed-in accounts.
- Uploaded profile photo is included as `public/profile.jpg`.

## Notes to review before launch
- The user supplied all quiz questions and survey wording. The quiz question text/options are transcribed into the page; please proofread them once before publishing.
- Quiz scoring for the final all-options question treats any selection as accepted, and question 25 expects both correct options. The last question is a just-for-fun question and is counted as accepted once answered.
- The heart is currently a decorative heart with the percentage below it; proportional heart-fill animation is still a visual enhancement to add before launch.
- This starter stores media on the server disk. For a production deployment, configure private persistent storage, a persistent session store (not Express's default memory store), HTTPS, and regular backups.
- Do not share the entry password or account password in a public post.
