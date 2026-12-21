# Cp Meets

Browser-based video meetings (audio, video, screen share, chat) on LiveKit. Installable as an app
(PWA) and publishable to Google Play as a Trusted Web Activity.

## Quick start (free)
1. LiveKit Cloud (cloud.livekit.io): create a project > Settings > Keys. Copy the WebSocket URL
   (wss://...), API key and API secret.
2. Put this folder in a GitHub repo (keep `package-lock.json`).
3. Render (render.com) > New > Blueprint > pick the repo. Enter LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET.
4. Open https://YOUR-APP.onrender.com/ready: it must say `{"ok":true}`. Then open the site, tap
   "New meeting code", join, and share https://YOUR-APP.onrender.com/abc-defg-hij

Any host that runs Docker works too (`docker build -t cp-meets .`, set the same variables, port 3000).

## Configuration
| Variable | Required | Purpose |
|---|---|---|
| LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET | yes | audio/video and host keys |
| ANTHROPIC_API_KEY | no | AI summaries, catch-up, caption-translation fallback |
| SUMMARY_MODEL | no | override the AI model |
| PORT | no | default 3000 |
| LOG=off | no | silence request logs |

## Operations
- `GET /health` liveness, `GET /ready` readiness (503 lists missing settings).
- Logs are JSON lines (requests, errors, anonymous browser error reports from `/api/log`).
- Rate limits on every API route; request size caps; graceful shutdown on SIGTERM.
- Security headers are on. A Content-Security-Policy is sent in report-only mode: open the browser
  console on a real call, and if no violations appear, change the header name in server.js from
  `Content-Security-Policy-Report-Only` to `Content-Security-Policy` to enforce it.
- The LiveKit browser library is served from this server (pinned, `/vendor/`), not a CDN.
- `npm test` runs 33 automated checks (server API, waiting room, lock, host security, page/ID wiring, a full
  page-load test in a simulated browser, QR scanning, keys and invite links, agenda math, report escaping,
  recording layout). GitHub Actions runs them on every push (`.github/workflows/ci.yml`).

## Design system
Pure black and white (taken from the CODEPECT logo) with one blue used only for active states, red
for muted/leave/recording. The Sora typeface is served from this server. A bracket motif from the
logo marks whoever is speaking, and breathes with your voice on the join screen. Icons are an inline
vector set (no emoji in the controls). Motion: animated splash, view transitions between screens,
spring-in tiles, sheet slide-ups, press feedback and touch haptics; all of it is switched off for
people who prefer reduced motion. Tiles re-flow by participant count (no overlap on phones).
On phones the less-used controls move into the More menu so End call is always visible.

## Features
Audio/video on all modern browsers and phones, screen share, chat, reactions, raise hand, speaker/grid
view, live captions with translation, live polls, Q&A with upvotes, shared whiteboard, shared timer,
recording (saved on the recorder's device, with a REC banner for everyone), scheduling with calendar
invites, device settings, mic meter, keyboard shortcuts (M, V, H), late-join sync and "Catch me up".
Private meetings: switch on "Private meeting" before creating a code and audio, video and screen sharing
are end-to-end encrypted (LiveKit insertable streams). The 256-bit key is generated in the browser and lives
only in the invite link after the # sign, which browsers never send to the server. People who open the
code without the key cannot decrypt. Chat, polls and captions still pass through the server, so AI features
are switched off in private meetings. Smart invite links carry the start time and title, so each guest sees
the time in their own time zone with a countdown and an Add to calendar button. Agenda: the host adds items
with time budgets, everyone sees the current item and time left (turns red when over), and the report shows
planned vs actual. Talk coach: a private nudge if you are doing most of the talking (or have not spoken).
Smart tools: QR code to join (scan from a phone or projector), Ask about this meeting (AI answers from
the captions, or a transcript search when AI is off), an activity timeline and busiest minute in the
meeting report, numbered raise-hand queue with Lower all hands, and screen sharing with system audio.
Pro tools: background blur or dark studio (computed on the device), picture in picture, join and leave
chimes, per-person voice rings on tiles, and a connection check on the join screen.
Host tools (the browser that created the code): lock meeting, co-hosts, waiting room, mute all, remove, end for everyone,
transcribe meeting, attendance CSV, talk-time pulse and a one-page meeting report.

## Known limits (read before a big launch)
- Private meetings protect the media streams only, and anyone with the full link can join. Calendar invites that contain the link also contain the key, so only send them to people you trust.
- Co-hosts receive the meeting's host key over the call's data channel, so a co-host can also add co-hosts.
- Background effects need WebAssembly and a reasonably recent phone or laptop; they fall back to no effect on old devices.
- Waiting-room and lock state is in server memory: run one instance, and it resets on restart. Media itself
  scales through LiveKit. To run several instances, move `rooms` to Redis.
- Host = the browser that created the code (key kept in that browser). There are no user accounts yet.
- Polls, timer, Q&A and "transcribe" messages are sent between participants and are not verified by
  the server. Fine for classes and teams; not for adversarial public meetings.
- Free Render services sleep when idle (first load can take about a minute).

## Google Play (Trusted Web Activity)
1. Deploy and confirm the "Install Cp Meets app" button appears (custom domain recommended).
2. Replace YOUR-EMAIL@example.com in public/privacy.html (Play needs https://YOUR-APP/privacy).
3. `npm i -g @bubblewrap/cli`, then `bubblewrap init --manifest https://YOUR-APP/manifest.webmanifest`
   (package id com.codepect.cpmeets) and `bubblewrap build` to get the signed .aab.
4. Put your SHA-256 signing fingerprint in public/assetlinks.json and redeploy
   (served at /.well-known/assetlinks.json).
5. Play Console (one-time $25): upload the .aab, complete the Data safety form (camera, microphone,
   name) and add the privacy URL. Replace public/icon-512.png with a sharp 512x512 logo first.
