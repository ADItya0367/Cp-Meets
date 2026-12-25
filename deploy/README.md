# Deploying the Cp Talks server (template, not tested here)
Needs a small VPS with a domain pointing at it, Docker, and open ports 80, 443, 3478 (tcp+udp) and 49160-49200 (udp).
    cp .env.example .env     # fill in every value; use long random strings
    docker compose up -d --build
Then in the app: EXPO_PUBLIC_SERVER_URL=https://YOUR-DOMAIN (also in eas.json).
Check: https://YOUR-DOMAIN/privacy opens, and https://YOUR-DOMAIN/ returns {"ok":true}.
Back up the `data` volume (the SQLite database). One server instance only: matchmaking and rooms live in memory.

## Also set (all in .env)
- ADMIN_TOKEN: opens https://YOUR-DOMAIN/admin where you review reports and suspend or restore accounts. Treat it like a password; it is not shown anywhere else.
- SMTP_URL and MAIL_FROM: the mailbox that sends password-reset codes (any SMTP account, for example one from your hosting). Without it, nobody can recover a forgotten password.
- The server refuses to start in production without a JWT_SECRET of 24+ characters.
- Back up the `data` volume regularly (accounts, calls, words and reports all live in one SQLite file).
