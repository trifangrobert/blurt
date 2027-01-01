# Blurt

A soundboard for short sounds, made to be shared into chats: https://blurt.roberttrifan.dev.
Guests can listen and share, members can like, uploaders can add sounds, and one admin manages it all.
Phones come first, above all the iPhone.

This file is for coding agents. The repo is public: no secrets, private addresses or personal details
in code, docs, commits or pull requests.

## Working here

- Discuss the approach before starting something new, and build and test it locally first.
- Ask before pushing, deploying, creating accounts, or touching live data or the fetcher's computer.
- One branch and pull request per change. The owner merges. Merging to `main` deploys to Vercel.
- Add tests along with each feature.
- Commit with the GitHub noreply address that `git log` shows, never a personal one.
- Keep text in the app, comments and commits short and plain. Comments say why.

## Commands

Node 24. [pixi](https://pixi.sh) provides it, so nothing is installed system-wide.

| Command | What it does |
| --- | --- |
| `pixi run install` | npm packages |
| `pixi run dev` | the site on http://localhost:3000 |
| `pixi run typecheck` | types |
| `pixi run test` | unit tests in `tests/` |
| `pixi run build` | production build |
| `pixi run e2e-install` | the browser for the browser checks, once |
| `pixi run e2e` | browser checks; one suite: `pixi run e2e --project=people` (`pads`, `people`, `sounds`) |
| `pixi run fetcher` | the fetcher for YouTube, TikTok and Instagram links, locally |

`pixi.toml` only lists `osx-arm64`. On another system, add its platform or use Node 24 and the npm
scripts in `package.json`, as GitHub does.

Settings go in `.env.local`; `.env.example` explains each one. With the database and Blob settings
empty, everything stays in `.local/`. `SITE_URL` in the example is the live site: locally,
leave it empty or use `http://localhost:3000`, or signing in fails. To sign in without Google, set
`SESSION_SECRET` (32+ characters) and `DEV_ADMIN_PASSWORD` (12+). The browser checks use their own data and ignore your `.env` files.

GitHub runs the types, unit tests and build next to the three browser suites, all in parallel. None are
required for merging, and Vercel does not wait for them. That is on purpose for now.

## Where things are

Next.js (App Router) and React, on Vercel, with Neon Postgres and two Vercel Blob stores.

- `src/app`: pages and API routes. `s/[slug]` is a sound's page and its chat preview.
- `src/components`: the interface. `SoundCard.tsx` holds the share buttons.
- `src/lib`: shared and server code. `limits.ts` has the limits, `db.ts` the database schema, `roles.ts`
  who may do what, `convert.ts` the ffmpeg work.
- `src/fetcher`: a separate program that gets sounds from YouTube, TikTok and Instagram links.
- `e2e`: browser checks, with stand-ins for Google, YouTube, TikTok and Instagram.

## Things that look wrong but are not

Sharing was tested on real phones. Test there again before changing it.

- **`og:video` is only for Discord.** iMessage and Discord get the sound's link and build a preview. Given both, iMessage picks the video, plays it muted and drops the
  play button that `og:audio` gives.
- **WhatsApp and Messenger get the M4A file alone.** With text next to it, WhatsApp never sends it. On
  Macs the main button sends the MP4, because WhatsApp there shows audio files as documents.
- **The M4A type differs by browser.** Chromium refuses to share `audio/mp4` even though `canShare()`
  says yes, so it gets `audio/x-m4a`.
- **There is a button per app** because the Web Share API does not say which app was picked.
- **Files load before the tap.** Safari can refuse to share after waiting on the network.
- **There is no button to share to Instagram.** It only takes video, and Blurt is about sound. Adding a
  sound from a reel does work.

Choices already made:

- Loudness is evened out to -16 LUFS; -14 was a bit too loud. The preview before uploading keeps the
  original volume.
- Sounds are at most 30 seconds, and uploads to the server 4 MB. Larger files are cut in the browser first.
- Audio and video never go in git.
- Sign-in is Google only. The admin comes from `ADMIN_GOOGLE_ID`, never from the database.
  `ADMIN_GITHUB_ID` only recognizes older uploads.

## The fetcher

YouTube refuses most requests from data centers, so `src/fetcher` runs on a computer at home and the
site sends it signed requests. Merging does not update it right away: every Monday it gets `main` and the
newest yt-dlp by itself. To update it sooner, run `~/Projects/blurt-fetcher/update.sh my-branch` on that
computer; ask first. A comment on the pull request reminds of that.

- When the site needs something new from it, update it from the branch before merging.
- It must keep understanding the live site, so add to what it accepts instead of changing it. To remove
  something, first merge a site that no longer uses it.
- `run.sh`, `update.sh` and the systemd files run outside the container, so they are only copied by hand.

If links stop working, try an update before anything else. Commands are in
[its README](src/fetcher/README.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
