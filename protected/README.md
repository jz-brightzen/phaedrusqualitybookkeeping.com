# Password-protected pages

The Vercel build locks these pages itself (`scripts/lock-pages.mjs`, run after `hugo`).

For each `protected/<slug>/`:

- `gate.html`: the password prompt. `__PQB_LOCKED_DATA__` marks where the locked data goes.
- `content.html`: the page to protect, unlocked. Only add this once the repository is private
  (or the sources live in a private repository): anything committed here is readable by anyone who can read the repo.

The password comes from the Vercel environment variable `PQB_LOCK_<SLUG>`
(e.g. `PQB_LOCK_NBI`, `PQB_LOCK_MICROMART`, `PQB_LOCK_ANIMALZ`), set in
Project > Settings > Environment Variables for Production and Preview.
If a page has `content.html` and its variable is missing, the build stops and nothing is published.

A folder with only `gate.html` keeps serving the locked copy committed in `static/<slug>/index.html`.
