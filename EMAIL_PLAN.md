# Noted. email: plan for the real inbox

## What v1 does today (web app)
- Each activity folder can hold **planned emails**: from account, to, subject, message, send time.
- You can add **several accounts from different providers** (Gmail, Outlook, Yahoo, iCloud, other). In v1 they are labels that pick which mail app opens.
- At the planned time Noted. shows a reminder and opens the email **ready to send** in Gmail, Outlook or Yahoo on the web, or in your default mail app. You send it there and tap "Mark as sent".
- All data stays on the device. No passwords or tokens are stored.

## Why the real inbox needs more than a web page
Reading and sending mail inside Noted. needs signed-in access to each provider, and that requires:
1. **OAuth sign-in** per provider: Google (Gmail API), Microsoft (Graph API for Outlook/Hotmail/365), Yahoo and iCloud/others via IMAP/SMTP with app passwords.
2. **A small backend** to keep refresh tokens safely and to send scheduled emails at the right time, even when the phone is off.
3. **Provider verification**: Google requires a security review (CASA) for apps that read Gmail. Microsoft requires app registration and publisher verification.

## Proposed architecture (v2)
- **Native app** (React Native or Flutter) for iOS and Android, reusing the current screens.
- **Backend**: a small Node or Python service plus a database (for example Supabase or Firebase). It stores encrypted tokens and handles scheduled sends.
- **Connectors**: Gmail API, Microsoft Graph, and generic IMAP/SMTP.
- **Features**: unified inbox across accounts, filter by activity, link a thread to an activity folder, schedule send, follow-up reminders.

## Steps
1. Choose the native stack and the backend host.
2. Register the Google Cloud and Azure apps, and set up OAuth consent screens.
3. Build sign-in plus a read-only inbox for one provider (Gmail) as the pilot.
4. Add sending and scheduled send.
5. Add Outlook, then IMAP for the others.
6. Run Google's verification before a public launch.
