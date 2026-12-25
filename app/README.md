# Cp Talks app (Expo SDK 58, React Native)

## 1. Server first (Node 22.5+)
    cd ../server && npm install && npm start      # http://localhost:3000
    npm test                                      # 15 suites (~235 checks); start the server with DB_FILE=:memory: first. Admin, recovery, privacy and coach suites start their own servers.; start the server with DB_FILE=:memory: first. test-privacy and test-coach start their own servers.
Set JWT_SECRET in production; for AI replies from Cody set ANTHROPIC_API_KEY. See ../deploy/README.md for HTTPS + TURN.

## 2. Create the app project (once). These exact commands were tested against SDK 58.
    npx create-expo-app@latest cp-talks-app --template blank-typescript
    cd cp-talks-app
    npx expo install expo-notifications expo-router expo-linking expo-constants expo-dev-client expo-system-ui expo-status-bar react-native-safe-area-context react-native-screens react-native-webrtc @config-plugins/react-native-webrtc @react-native-async-storage/async-storage expo-speech-recognition expo-speech react-native-reanimated react-native-worklets react-native-svg expo-haptics expo-linear-gradient expo-font expo-splash-screen @expo-google-fonts/plus-jakarta-sans @expo-google-fonts/fraunces @expo/vector-icons
    npm i zustand socket.io-client react-native-incall-manager --legacy-peer-deps
Then: copy this folder's `app/`, `src/`, `assets/` and `eas.json` into the project; delete the template's App.tsx and index.ts; set `"main": "expo-router/entry"` in package.json; copy app.json.example over app.json.

## 3. Run (needs a development build: Expo Go cannot do calls)
    npx expo prebuild
    EXPO_PUBLIC_SERVER_URL=http://YOUR_PC_IP:3000 npx expo run:android
Use two devices to test a real call. If live captions stay empty during a call, tell me the phone model and Android version (captions and the call both use the microphone).

## What was verified (and what was not)
Verified in a clean SDK 58 project: TypeScript compiles with zero errors; Metro bundles the Android app (1,828 modules); `expo prebuild` generates the Android project with a clean permission list (microphone, audio settings, network, vibrate; camera and overlay blocked).
Not verified: running on a device or emulator, real calls, the animations as they look on screen, captions on specific phones.

## UI system (Day 12)
src/ui.tsx: Text (maps weights to Plus Jakarta Sans, big headings to Fraunces), Pressable (spring press + haptic), Appear (staggered entrance), Bar, Skeleton, Breathe, Rings, Wave, Logo. src/splash.tsx: animated splash (the C draws itself, the play button pops in). src/TabBar.tsx: animated tab bar. The native splash screen is plain black on purpose so the JS splash continues it seamlessly.
Features by day are listed in ../docs and the git-style notes below.

## Features
Calls (mood matching, captions, silent coach, talk balance, replay), Rooms, Cody (AI tutor), Vault + Word Review, Fix-it loop, Fluency fingerprint, Fair-airtime matching, Friends + direct calls, Leaderboard, Daily twister, Missions and XP, Report/Block, 18+ gate, Delete account.

## Day 13
- **Word Quest:** before a call you get 3 words from your Vault; using them in the conversation (detected from captions) credits +5 XP each and counts as a review. Max 5 a day, calls of 30 s or more.
- **Response time:** how quickly you start answering after your partner finishes (median per call, measured from captions, so it includes a little caption delay). Shown in the Fluency fingerprint.
- **Coach plan:** set a goal (IELTS speaking, Job interview, College, Travel, Confidence), an optional date and daily minutes. The daily plan adds Review / Fix-it only when there is work, plus one focus chosen from your own numbers (fillers, sentence length, mistakes, response time, vocabulary).
- **Privacy fix:** deleting an account now also removes review, fix-it, quest and goal data (they were missed before). test-privacy.js inspects the database file after deletion and fails if any table still points at the user.

## Day 14
- **AI Coach deep review:** after a call, everything you said goes to POST /review-call. With ANTHROPIC_API_KEY set, an AI picks up to 5 corrections that matter (with a short reason) and one thing you said well; without a key the basic rules are used. Model output is validated (the "before" must be a sentence you really said; no-op, invented or over-long answers are dropped; profanity masked), saved into Fix-it, and limited to 12 reviews per user per hour. Live in-call tips stay rule-based and instant.
- **Daily reminders:** Me > Daily reminder (8 AM, 12 PM, 6 PM, 9 PM). Scheduled on the phone (no server): the next 3 days, skipping today if you've already practised; the first message mentions your streak. Re-planned each time you open Home.

## Day 15: dark premium look
Dark-first palette (ink black, electric indigo + violet; light and system modes under Me > Appearance, stored in the app). Home: gradient "Your week" XP card, round action buttons, mood pills + one big call button, Friends online row, Recent calls with +XP (GET /activity). Matching screen is now a radar: rings, a sweeping line, glowing dots for people online, friends' initials on the outer ring. Design references: dark fintech wallet layouts (balance card, recent contacts, transactions list), re-interpreted for learning.

## Day 16: finishing touches
Moderation page (/admin, needs ADMIN_TOKEN): review reports with the caption lines, dismiss or suspend; suspended people are kicked out of calls at once and cannot log in. Password recovery by 6-digit emailed code (15 min, 5 guesses, 3 emails/hour), change password (signs out other devices), edit name and level (live matching updates immediately), Settings screen with support email, privacy and terms, in-call Speaker button, a "Reconnecting…" banner, login lockout after 8 wrong passwords, and the server refuses to start in production with a weak secret. See ../docs/LAUNCH_CHECKLIST.md.

## Day 17: a more human look
Faces instead of initials: src/avatarSvg.ts draws an original illustrated person from any name (same name = same face; the web demo uses the same code). Warm "ink and signal" palette (near-black, bone type, one coral accent; light mode is warm paper). Faint film grain over the app (assets/grain.png), surfaces with a hairline border and soft top light, custom tab icons (src/icons.tsx), a flame icon instead of an emoji, an editorial Home (date line, serif greeting, "This week" minutes chart from real call data via GET /activity `week`, count-up numbers), a confetti burst on a great call (clarity 80+ or a finished Word Quest), and the radar now shows friends as faces. To change the accent colour, edit `brand` in src/theme.ts.
Photographic realism needs real photos: the Avatar component is the single place to swap in profile pictures later.

## Day 18: personal touches
- **Your face:** Settings > Your profile shows a grid of illustrated faces; pick one (or "Show more faces"). Stored as a short seed (`face`), validated on the server (letters, digits, space, _ : -, max 32), and sent to everyone who sees you: friends, ranking, matches, rooms and call history. People who never choose keep the face drawn from their name. No photo uploads on purpose (unmoderated photos between strangers are a safety and Play Store risk).
- **Explain in my language:** Settings > "Explain corrections in my language" (Hindi, Spanish, Arabic, Portuguese, Bengali, French, Indonesian). The AI call review writes each "why" in that language (sentences stay English) and Cody adds one short line in it after a correction. Needs the AI key; the basic no-key coach stays English.
