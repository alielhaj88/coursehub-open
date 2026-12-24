# CourseHub

CourseHub is an open source course app you can run for yourself, where you design your own course with your own AI LLM then import the course into the app to work through it. See it running at [trycoursehub.vercel.app](https://trycoursehub.vercel.app) and explore it by checking out our demo course. You follow a course lesson by lesson along a map, finish exercises, earn a certificate and claim a reward you set for yourself. It is a PWA, so it installs on a Mac and an iPhone.

Progress is saved on the device first and works offline. If you sign in, it syncs to Supabase and across devices. If you never sign in, everything stays on that device.

Stack: Next.js 16 (App Router), React 19, TypeScript, plain CSS, zustand, zod, Supabase, MDX.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000. The app works without any setup. It runs in local-only mode until Supabase is configured.

To try sync locally, create `.env.local` in the repo root:

```bash
NEXT_PUBLIC_SUPABASE_URL=<your-project-url>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

Use the publishable (anon) key only. Never use the `service_role` key. Never commit `.env.local`. `.env.example` lists every variable the app reads.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm test` | Run the unit tests (vitest) |
| `npm run typecheck` | Generate route types, then run `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm run icons` | Re-render the PWA icons in `public/icons` |
| `npm run publish:private` | Check private courses and write their SQL |

## Authoring a course

Courses are folders of files. The ones in `content/courses/` are built into the app and public: anyone with the link can read them. A bad file fails the build with the file name and the reason. For courses only you can read, see [Private courses](#private-courses).

```
content/courses/<course-id>/course.json
content/courses/<course-id>/lessons/<lesson-id>.mdx
```

Rules:

- Ids use lowercase letters, digits and hyphens only.
- The `id` in `course.json` must equal the folder name.
- The `id` in each lesson's frontmatter must equal its file name.
- Every lesson listed in `course.json` needs a file. A lesson id may appear only once in a course.
- Do not write durations, "X min" or end times anywhere.

The schemas live in `src/lib/content/schema.ts`. The loader is `src/lib/content/load.ts`.

### course.json

```json
{
  "id": "control-systems",
  "title": "Control Systems",
  "subtitle": "One line about the course.",
  "code": "CS",
  "reward": { "title": "What you get when you finish", "why": "Optional. Why it matters." },
  "sections": [
    { "id": "modeling", "title": "Modeling Dynamic Systems", "lessons": ["why-feedback", "check-modeling"] }
  ]
}
```

- `code` is exactly two capital letters. It is used in credential ids.
- `reward.why` is optional.
- `passPercent` is optional. With it, a check counts only when the learner scores that share of its points (one for a right first try, half for a right second try), and an exercise only when every step is ticked.
- Each section needs at least one lesson.
- Unknown keys are rejected.

### Lesson files

A lesson is an MDX file with YAML frontmatter, then the body. Every lesson has `id`, `title`, `type` and `source` (`name` required, `url` optional: the byline under the title). `sources` lists every work the lesson's material comes from (`name`, plus `url` and `kind` where there is a page to open); it appears at the end of the lesson, and a check or exercise with none of its own shows its section's. `links` is optional: a list of `label`, `url` and optional `kind` (`article`, `pdf`, `docs`, `video` or `book`).

There are four lesson types.

**video**

```yaml
---
id: "why-feedback"
title: "Why feedback?"
type: "video"
source: { name: "Channel or author", url: "https://..." }
youtubeId: "O-OqgFE9SD4"     # exactly 11 characters
start: 0                      # optional, seconds
focus:                        # optional: what to watch for
  - "One thing to look for."
---
Notes in Markdown below the video.
```

**reading**

```yaml
---
id: "block-diagram-algebra"
title: "Block diagram algebra"
type: "reading"
source: { name: "Source name", url: "https://..." }
lede: "Optional one-sentence summary."
---
The reading, in Markdown.
```

**mixed** (private courses): the same fields as a reading with `type: "mixed"`. Use it for a reading that has `<Video />` embeds in the text. It shows the video icon and the label "Video + reading".

**check** (a quiz)

```yaml
---
id: "check-pid"
title: "Check: PID"
type: "check"
source: { name: "CourseHub" }
questions:
  - prompt: "The question."
    options: ["A", "B", "C", "D"]   # 2 to 5 options
    answer: 0                        # index of the correct option
    hint: "A nudge, not the answer."  # shown on request, 300 characters at most
    explanation: "Why it is correct."
    figure: "SineSteadyState"        # optional, a name from src/components/lesson/figures
---
```

**exercise**

```yaml
---
id: "model-a-dc-motor"
title: "Model a DC motor"
type: "exercise"
source: { name: "CourseHub" }
goal: "What you will have done at the end."
steps:
  - "First step."
  - "Second step."
hints:                # optional
  - "A hint."
---
```

### Body syntax

- GitHub-flavoured Markdown, including tables.
- Math with KaTeX: `$inline$` and `$$ display $$`.
- `<Callout title="Key result">...</Callout>` for a highlighted note.
- `<Figure name="SineSteadyState" n={1} caption="..." />` for a named figure.
- `<Formula>` wraps a display equation in a frame.
- `<SourceCard title="..." by="..." href="https://..." />` links to an outside source.
- `<Video id="0rzQhSXVq60" title="..." by="..." />` embeds a YouTube video inside a lesson of any type (`start` in seconds is optional). It shows a poster, plays on click, and falls back to an "Open on YouTube" link if the creator blocks embedding. Check an id first: `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json` must return a title.
- Private courses only: `<Lab spec={...} />` is an interactive calculator whose spec is exported from the lesson file, and `<Commit id="...">` hides a key until the learner commits an answer. In exercises, text after a `{/* after-steps */}` line is shown below the steps.

To add a public course, create its folder in `content/courses/`, then add the files. It shows up in the Library on the next dev reload or build. The bundled example is `content/courses/control-systems`.

### Write a course with Claude

Paste this into Claude and fill in the brackets.

```text
Write a CourseHub course on [topic] for [who it is for, and what they know already].

Create these files:
- content/private/[course-id]/course.json
- content/private/[course-id]/lessons/[lesson-id].mdx, one per lesson

Follow the schema in src/lib/content/schema.ts exactly. Read
content/courses/control-systems for a working example of every lesson type.

Structure:
- [N] sections. Each section holds 4 to 7 lessons.
- Mix the types: video, reading, check and exercise.
- End each section with a check lesson, then an exercise that uses what it taught.
- The course has a two-letter code, a one-line subtitle and a reward:
  [reward title], because [why].

Rules:
- Lesson ids are lowercase with hyphens. File names match the ids.
- Video lessons use real YouTube ids from channels you are sure exist.
  If you are not sure, write a reading lesson instead.
- Every reading and video names the works its material comes from in `sources`. Every source and link must be real; give a book or standard that isn't online without a `url`.
- Check lessons: 3 to 5 questions, 4 options each, with a hint and an explanation. A hint points to the idea or first step and never gives the answer.
- No durations, no "X min", no end times.
- No emoji.

When done, run npm run publish:private and fix any content errors it reports.
```

## Private courses

Courses published this way live in the database and are private unless you say otherwise.

Put the course in `content/private/<course-id>/` instead, in the same format. That folder is never built into the app, never uploaded to Vercel and never committed to Git.

1. Run `npm run publish:private`. It checks every private course and writes `.private-build/<course-id>.sql`.
2. Run that SQL in the Supabase SQL editor (or ask Claude Code to).

No redeploy is needed. Sign in and the course appears; sign out and it leaves the device. Your progress, notes and photos stay as they do today. To remove a course, delete its row: `delete from public.courses where id = '<course-id>';`.

- New courses are private: only your account can read them. With more than one account in the project, publish with `OWNER_EMAIL=you@example.com`.
- To show one to visitors, open it while signed in and choose "Make public"; "Make private" takes it back (anything already seen or copied can't be). Republishing keeps the setting.
- Its certificate has no public link until you choose "Create public link" on the certificate page. The public page then shows your name, the course title and subtitle, section titles and dates.
- A new figure component in `src/components/lesson/figures` is part of the public app. Keep private material in the lesson files.
- Git ignores everything in `content/private/` except its README, so a private course never ends up in a commit or a public fork. Keep your own copy of the files somewhere safe.

## Importing a course (for any signed-in user)

Anyone can bring a course written with their own AI, so CourseHub never pays for generation. Open **Library, Import**:

1. Copy the prompt (optionally with a topic filled in) into Claude, ChatGPT or Gemini. The AI interviews you, shows an outline, then writes the course in several replies.
2. Paste the replies, in order, into the box (or choose a saved `.md`, `.txt` or `.json`). The file is checked as you paste, with every problem listed by lesson and line. "Copy a message for your AI" turns the problems into a fix request; the corrected lessons pasted after the file take the broken lessons' places.
3. Choose **Import course**. It is saved to the person's own account (`courses` row with `imported = true`) and appears in their Library on every device. They can delete it from the course page.

How it is kept safe: an imported lesson is plain Markdown (GFM and KaTeX), rendered without MDX, so a file can't run code, embed HTML or images, or carry a non-web link. Imported courses are never public, are capped at 2.5 MB and 150 lessons each, and 30 per person. Courses you publish with `npm run publish:private` are unchanged (they keep MDX and are trusted).

Files: the format and limits are in `src/lib/import/parse.ts`, the prompt and its example in `src/lib/import/prompt.ts` (a test parses the example, so the prompt can't drift from the parser), the safe renderer in `src/lib/import/render.tsx`, storage in `src/lib/private/store.ts`.

Needs `supabase/migrations/0004_user_imports.sql` (run it once in the SQL editor). Until then the app keeps working and Import says the database needs the update.

Once more than one account exists, publish your own private courses with `OWNER_EMAIL=you@example.com npm run publish:private`.

## Sharing a course with particular people

A private course can be shared with named accounts, without making it public.

1. Make each person an account: in Supabase, go to Authentication, then Users, then Add user, then Create new user. Enter their email and a temporary password and tick Auto Confirm User. This works with sign-ups switched off.
2. In the SQL editor, share the course by its id (the last part of its address):

   ```sql
   select public.share_course('your-course-id', array['friend@example.com']);
   ```

3. They open your app, go to Settings, choose "Use a password instead", sign in, then change the password. Each person keeps their own progress and certificate.

`public.unshare_course` with the same arguments takes access away. To reset a forgotten password, run `update auth.users set encrypted_password = extensions.crypt('a-new-password', extensions.gen_salt('bf')) where email = 'friend@example.com';`.

Needs `supabase/migrations/0008_course_sharing.sql`. `supabase/tests/run.sh` checks its access rules on a local PostgreSQL.

## The lesson tutor

Every lesson has an "Ask about this lesson" chat. It is off until you add a key, and the keys only ever live on the server (never `NEXT_PUBLIC_`, never in the repo).

Select text in a lesson to have the tutor explain it, quiz you on it, or answer a question about it.

| Variable | Who it answers |
| --- | --- |
| `ANTHROPIC_API_KEY` | Signed-in people on `TUTOR_ALLOWED_EMAILS` (everyone signed in, if that list is unset), with Claude |
| `TUTOR_ALLOWED_EMAILS` | Comma-separated emails that get the Claude tutor |
| `GEMINI_API_KEY` | Everyone else, including visitors who never sign in, with Gemini's free tier |
| `GEMINI_MODEL` | Optional: override the default Gemini model |
| `GUEST_TUTOR_PER_IP_PER_DAY` | Optional: tutor questions a day per visitor (default 15) |
| `GUEST_AI_PER_DAY` | Optional: all guest AI requests a day in total: tutor, grading and Teach me (default 500; the older `GUEST_TUTOR_PER_DAY` still works) |
| `GRADE_MODEL` | Optional: the Claude model for grading written answers and Teach me |
| `CREATE_SECRET` | Optional: the key that signs courses made with Create a course (falls back to the AI keys) |

The same keys power AI grading of written answers, Teach me in Practice, and Create a course (in the Library, and first on Today for visitors), which plans and writes a full course from a topic. Signed-in people on the list use Claude; visitors use Gemini's free tier, and a visitor's created courses stay on their device. Each guest feature has its own daily allowance per visitor (see `src/lib/tutor/guest.ts` for the variable names).

Set either key, or both. The free guest tutor is limited per visitor and per day so one person can't use up the shared quota; the daily counters live in Supabase and need `supabase/migrations/0005_guest_tutor.sql` (without it, they are counted in memory per server instead). Addresses are never stored, only keyed hashes. The server loads the lesson text itself, so the browser can't change what the model is told.

## One-time setup checklist

Do these once, in order. You need a Supabase project and a Vercel account.

For private courses, also run `supabase/migrations/0002_private_courses.sql` and `0003_course_visibility.sql` after the first migration, `0004_user_imports.sql` to let people import their own, `0005_guest_tutor.sql` for the guest tutor's daily limits, then `0006_practice_records.sql` and `0007_tutor_chats.sql` so practice progress and saved tutor chats sync, and `0008_course_sharing.sql` to share a private course with particular people.

### 1. Run the SQL migration

1. Open your project in the Supabase dashboard.
2. Go to SQL Editor, then New query.
3. Paste the full contents of `supabase/migrations/0001_init.sql`.
4. Click Run.

This creates the `records` and `public_certificates` tables, the row-level security policies and a private `work` storage bucket for exercise photos. It is safe to run again.

The certificate table is private to its owner. The public `/c/<credential id>` page reads exactly one certificate through the `get_public_certificate` function (an RPC), so nobody can list the table. If you ran an earlier version of this file, run it again to get the function and the tighter policy.

Until you do this, the app shows a "needs setup" state in Settings and keeps working locally.

### 2. Know how sign-in works

The default email carries a magic link, and the link only works in the browser that asked for it. An installed app (iPhone home screen or Mac Dock) may not receive it, so you sign in there with a password.

There is no template to edit. New free Supabase projects that use the built-in email [cannot customise auth email templates](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier).

### 3. Set the auth URLs

1. Go to Authentication, then URL Configuration.
2. Set Site URL to your Vercel URL: `https://<your-vercel-domain>`
3. Under Redirect URLs, add both of these:

   ```text
   http://localhost:3000/**
   https://<your-vercel-domain>/**
   ```

The app sends the link to `/auth/callback` on whichever origin you are using, so both origins must be allowed.

### 4. Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, choose Add New, then Project, and import the repo. Or run `npx vercel` in the repo.
3. Under Environment Variables, add both for Production, Preview and Development:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=<your-project-url>
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
   ```

   Both are in Supabase under Project Settings, then API. Use the publishable (anon) key. Never use the `service_role` key.
4. Deploy.
5. Copy the production domain and put it into step 3 if you have not already.

### 5. Sign in, set a password, close signups

No custom SMTP is needed. Supabase's built-in email only reaches the project owner, so anyone else you give an account signs in with a password (see [Sharing a course](#sharing-a-course-with-particular-people)). Visitors who open your link use the app without an account, and their progress stays in their own browser.

1. Open the deployed app in your browser, go to Settings, enter the email you use for Supabase and choose "Email me a link".
2. Open the link from the email in that same browser.
3. Set a password in Settings (Sync, then Password). Use it through "Use a password instead" in installed apps. The email link stays as the fallback in the browser.
4. Turn off "Allow new users to sign up": in Supabase, go to Authentication, then Sign In / Providers (or Settings), and switch it off after your first sign-in. This keeps your project private. Your existing account still signs in. Visitors never need an account.

### 6. Install the app

Mac:

1. Open your Vercel URL in Safari, then choose File, then Add to Dock.
2. Or in Chrome, open the menu, then Cast, save and share, then Install page as app.

iPhone:

1. Open your Vercel URL in Safari.
2. Tap Share, then Add to Home Screen.
3. Open it from the home screen, go to Settings and choose "Use a password instead".

## Project layout

```
content/courses/        public course files (see above)
content/private/        private course files, published to Supabase
supabase/migrations/    SQL for the Supabase project
src/app/                routes: Today, Library, courses, trophies, certificates, settings
src/lib/content/        course schema and loader
src/lib/domain/         progress, streaks, milestones, map layout
src/lib/store/          local-first state (zustand)
src/lib/sync/           last-write-wins sync with Supabase
src/components/         UI
design/                 the approved HTML mockups and design kit
docs/                   a sample course for the importer
```

## Disclaimer

Certificates are unofficial self-paced learning records, not accredited credentials. The sample course is a demo that links to other people's material, and tutor answers come from AI and can be wrong. Read [DISCLAIMER.md](DISCLAIMER.md) before you run your own copy or publish courses.

## Contributing

Issues and pull requests are welcome. Run `npm run typecheck`, `npm run lint` and `npm test` before you open one, and see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). The sample course in `content/courses/control-systems` links to third-party videos and articles that belong to their authors; see [DISCLAIMER.md](DISCLAIMER.md).
