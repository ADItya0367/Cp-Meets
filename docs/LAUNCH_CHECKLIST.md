# Cp Talks: from here to the Play Store

## Done in code (tested here where possible)
Accounts (18+ gate, login lockout, forgot/change password, edit profile, delete account), calls, rooms, captions, silent coach, AI coach review, Fix-it, Word Quest, Word Review, fluency fingerprint, plan, friends, leaderboard, twister, reminders, report/block, moderation page, privacy/terms/delete pages, release assets and build config.

## Only you can do these (in this order)
1. **Real-phone test (Android).** Follow app/README.md and send me what breaks. Calls and captions between two phones are the biggest unknown.
2. **Server on a VPS with a domain.** deploy/README.md. Set every value in .env. Check /privacy opens and / returns {"ok":true}.
3. **Email for password resets.** Create a mailbox, put its SMTP address in SMTP_URL. Test "Forgot password" with your own address.
4. **Moderation.** Open /admin with your ADMIN_TOKEN and make sure you can see a test report. Decide who reviews reports and how often.
5. **Legal.** Have a lawyer review the privacy policy and terms (they are templates). Set CONTACT_EMAIL to a real, monitored address.
6. **Google Play.** docs/PLAY_STORE.md. Developer account, closed test with 12+ testers for 14 days (personal accounts created after Nov 2023), data-safety form, content rating, screenshots from the real app.
7. **AI features (optional).** ANTHROPIC_API_KEY for Cody and the call review; without it the basic coach is used.

## Known limits to expect in v1
- One server instance only (matching and rooms live in memory). Fine for thousands of users, not for a huge launch.
- Room voice is a mesh: good for up to 4 people.
- The basic (no-key) coach knows about 7 kinds of mistakes.
- Android only. iPhone needs an Apple developer account and a separate test pass.
- Banning an account does not stop the same person from making a new one with another email.
