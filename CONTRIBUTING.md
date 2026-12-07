# Contributing

Thanks for helping. A few things keep changes easy to review.

1. Open an issue first for anything bigger than a small fix, so we agree on the idea before you build it.
2. `npm install`, then `npm run dev`. See the README for the optional Supabase and tutor keys.
3. Before you open a pull request, run `npm run typecheck`, `npm run lint` and `npm test`. All three must pass.
4. Read `DESIGN.md` before changing the look. The app uses plain CSS and the tokens in `src/styles`.
5. Never commit secrets. `.env*` files are ignored; keep API keys in your own environment.
6. Courses: public ones live in `content/courses/` and are checked at build time. Only add a course there if you have the right to share its text, and link to videos and articles rather than copying them.

Please report security problems privately (see [SECURITY.md](SECURITY.md)) instead of opening a public issue.
