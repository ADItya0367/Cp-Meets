const contact = () => process.env.CONTACT_EMAIL || 'support@example.com';
const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} – Cp Talks</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px;color:#17181c}h1{font-size:28px}h2{margin-top:28px;font-size:18px}.m{color:#74777f}</style></head>
<body><h1>${title}</h1><p class="m">Cp Talks · Last updated: 19 December 2026</p>${body}<p class="m">Contact: <a href="mailto:${contact()}">${contact()}</a></p></body></html>`;

export const privacyHtml = () => page('Privacy Policy', `
<p>Cp Talks lets adults practise spoken English with other people and an AI tutor. This policy explains what we collect and why.</p>
<h2>What we collect</h2>
<ul><li><b>Account:</b> your name, email address, English level, goals, and a salted hash of your password (we never store the password itself). We also record that you confirmed you are 18 or older and accepted these terms.</li>
<li><b>Activity:</b> call duration, partner’s display name, clarity score, words you save, daily-challenge scores, friends, blocks and the XP calculated from these.</li>
<li><b>Reports:</b> if you report someone, we store your reason and the last few caption lines of that call so our team can review it.</li>
<li><b>Messages to Cody:</b> your messages are sent to our server and, if enabled, to an AI provider to produce a reply.</li>
<li><b>Call review:</b> after a call, the text of what <i>you</i> said (turned into text by your phone’s speech recognition) is sent to our server and, if enabled, to an AI provider so a coach can suggest corrections. We keep only the corrected sentences you see in Fix-it, with the reason. Your partner’s words are not sent.</li>
<li><b>Reminders:</b> daily reminders are scheduled on your phone and need no personal data from us.</li></ul>
<h2>What we do not store</h2>
<ul><li>Voice audio. Calls and rooms are sent directly between devices (peer to peer); a relay server may pass encrypted audio when a direct connection is impossible, but we do not record it.</li>
<li>Captions. Speech is converted to text by your phone’s speech recognition service (on Android this is provided by Google) and relayed to the other person. We do not save captions except the few lines attached to a report.</li></ul>
<h2>Who can see what</h2>
<p>Other users see your display name and English level. Friends see whether you are online. We never sell your data and we show no ads.</p>
<h2>Retention and deletion</h2>
<p>You can delete your account at any time in the app (Me → Delete account) or at /delete-account. Deletion removes your profile and all your activity, friends, blocks, saved words and scores. We may keep reports made <i>about</i> a user, without other personal details, to protect people from abuse.</p>
<h2>Safety</h2><p>Cp Talks is for people aged 18 and over. You can report or block anyone. Please do not share personal information with people you meet.</p>
<h2>Your rights</h2><p>You may ask to access, correct or delete your data by contacting us.</p>`);

export const termsHtml = () => page('Terms of Use', `
<p>By creating an account you confirm that you are <b>18 or older</b> and agree to these terms.</p>
<ul><li>Be respectful. Harassment, hate speech, sexual content, spam and impersonation are not allowed and can lead to removal.</li>
<li>Do not record other people without their consent, and do not share their personal details.</li>
<li>Cody, the AI tutor, can make mistakes. Do not rely on it for legal, medical or exam-critical advice.</li>
<li>We may suspend accounts that break these rules. You can delete your account at any time.</li>
<li>The service is provided as is, without guarantees of availability.</li></ul>`);

export const deleteHtml = () => page('Delete your account', `
<h2>In the app</h2><p>Open <b>Me</b>, scroll down and tap <b>Delete account</b>, then confirm with your password.</p>
<h2>Without the app</h2><p>Email us from your registered address with the subject “Delete my account”. We will delete it within 30 days.</p>
<h2>What is deleted</h2><p>Your profile, calls, saved words, scores, friends, blocks and reports you filed. Reports about other users that involved you may be kept without your personal details for safety.</p>`);
