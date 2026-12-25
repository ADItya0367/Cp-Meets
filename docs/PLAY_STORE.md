# Play Store checklist for Cp Talks

## 1. Account (check this first: it decides your timeline)
Verified on Google's help page (Dec 2026): a **personal** developer account created **after 13 Nov 2023** must run a **closed test with at least 12 testers, opted in for 14 continuous days**, before it can apply for production access. Internal testing does not count. Organisation accounts and older personal accounts are exempt.
Plan: upload a first build to closed testing as early as possible and recruit 15-20 testers so a few drop-outs don't reset the clock.

## 2. Before you build
- [ ] Deploy the server over HTTPS (deploy/README.md). Release Android builds block plain http.
- [ ] Set JWT_SECRET, TURN_SECRET, CONTACT_EMAIL (a real address) on the server.
- [ ] Put your domain in eas.json (EXPO_PUBLIC_SERVER_URL).
- [ ] Copy app/app.json.example into app.json; run `eas init`; then `eas build -p android --profile production` (gives an .aab).
- [ ] Use the latest Expo SDK: Play raises its minimum target API level every year. Check Play Console's warning on upload.
- [ ] Replace assets/*.png with your high-resolution logo when you have one (the file you sent is 100x100 px; the icons here are redrawn).

## 3. Play Console forms
- **Privacy policy URL:** https://YOUR-DOMAIN/privacy
- **Account deletion URL:** https://YOUR-DOMAIN/delete-account (in-app deletion is already built: Me > Delete account).
- **Target audience:** 18+ only (the app enforces an 18+ confirmation at sign-up).
- **User-generated content:** declare it. Safeguards to mention: in-app report and block, profanity masking, 18+ gate, and a moderation page where reports are reviewed and accounts can be suspended (https://YOUR-DOMAIN/admin). Review reports regularly; Google expects you to act on them.
- **Data safety form** (answer from what the app really does; double-check each line in Console):
  collected: name, email, user ID, app activity (calls, scores, saved words, friends); messages to the AI tutor; the text of the user's own spoken sentences after a call (sent for the AI coach review; only corrected sentences are kept); reports (with a few caption lines).
  shared with a third party: the AI provider receives those messages and sentences when AI replies are enabled. Say so in the form and in the privacy policy.
  Voice audio travels between users in real time and is not recorded or stored: declare it conservatively and read Google's current wording.
  Encrypted in transit: yes (HTTPS and WebRTC). Deletion: yes, in the app and on the web.
- **Content rating:** answer the questionnaire honestly (users talk to strangers; user-generated content).
- **Permissions to justify:** microphone (calls and captions).

## 4. Store listing drafts
Title (28/30): Cp Talks: Speak English Live
Short description (80/80): Practice spoken English with real people and an AI tutor. Free live voice calls.
Full description:
Talk, don't just study. Cp Talks connects you with other learners for live English conversations, any time, for free.
- Live voice calls matched by level and mood (chill, debate, story, interview)
- Rooms for small group chats: Café, Arena, Campfire and Studio
- Live captions: tap any word to save it to your vault
- A private silent coach that suggests better phrasing while you speak
- A call replay with your clarity score and the moments worth fixing
- Cody, your AI tutor, for when nobody is online
- Daily missions, levels, a weekly leaderboard, friends and a daily tongue twister
For adults (18+). Report or block anyone, any time. Delete your account whenever you like.

Graphics: docs/play-store-icon-512.png, docs/play-feature-graphic-1024x500.png. You still need 2-8 phone screenshots, taken from the real app.

## 5. Not verified from here
Docker deployment, the Android build, calls between two real phones, captions during a call on specific phones, and the exact current wording of Google's forms.
