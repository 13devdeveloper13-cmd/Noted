# Noted.

A focused productivity app for your phone, with a light game feel.

- **Activities:** every folder is an activity, with its own picture from your device. It can hold notes, sub-folders, documents (any file), its own reminders and planned emails.
- **Three dots on an activity:** edit its name, share it with your partner, or delete it. If you are not paired yet, Share starts pairing and shares that activity as soon as you are.
- **Planned emails:** several accounts and providers; at the planned time Noted. opens the email ready to send in Gmail, Outlook, Yahoo or your mail app. See [EMAIL_PLAN.md](EMAIL_PLAN.md) for the real inbox.
- **Home:** activities only: Drafts plus your own activity folders, and a search button. The app starts empty, with no sample data.
- **Quick alarm (Alarms tab):** +5 min to +8 h shortcuts, built-in ringtones or a song from your phone.
- **Smart notes:** search, pin, colour labels, #tags, checklists, voice notes, copy, undo delete.
- **Checklists in one tap:** the Checklist button in a note adds a tickable item. Enter adds the next item, Enter on an empty item ends the list, Backspace on an empty item removes it, and pasting several lines makes one item per line. Typing `[ ] ` or `- [ ] ` at the start of a line still works.
- **Alarms with a sound mixer:** time and repeat days, a mix of background sounds (chime, rain, lo-fi, cinematic, ambient, birds), plus your own recorded voice note with its own volume, delay and repeat. Fade-in, snooze and vibration.
- **Calendar:** a month view in the main menu with everything that has a date: alarms, planned emails, and notes or checklist lines that mention a date ("24/12", "Dec 24", "2026-12-24", "tomorrow"). Lines that say deadline, due, by or before show as deadlines. Tap a day to see its list, tap an item to open it, + writes a note for that day.
- **Momentum:** a daily goal ring and streak for checklist items you complete.

- **Everything is connected:**
  - An activity holds its notes, checklists, voice notes, alarms, emails and documents, with filter chips to see one kind at a time.
  - A ringing alarm shows its linked note or checklist. You can tick items off right there, or open the note. Ticking off the item a reminder was set for stops the alarm, and a reminder for an item that is already done does not ring.
  - One tap turns a checklist item into a reminder (the bell next to it) and a note into an alarm or a planned email. Dictate turns speech into note text where the browser supports it.
  - **Today** on the home screen gathers alarms, planned emails and notes tagged #today from every activity, in time order.

- **Share with a partner:** tap the people button on Home. One phone shows a code and QR code, the other scans or types it. Then choose which activities to share. See [Sharing with a partner](#sharing-with-a-partner).

This is v1, a web app with no build step, served by GitHub Pages. Open it on your phone and choose "Add to Home Screen".

Limits of the web version: alarms ring only while the app is open on screen, and data stays in that browser on that device, apart from what you share with your partner.

Two looks, picked under Alarms > Look: **Soft** (default: white and soft lavender, a lavender-pink-peach gradient for progress, the main actions and the ringing time, pastel activity rows tinted by their colour, round outlined icon buttons, a dark pill tab bar, Plus Jakarta Sans) and **Pop** (the original comic look). Each look is its own `<style>` block in index.html, and both follow the phone's light or dark mode.

## Android app (test build)

The same app, wrapped for Android with [Capacitor](https://capacitorjs.com). Alarms are handed to the phone's own alarm system, so they **ring with the app closed and the phone locked**, show full screen over the lock screen, and have Stop and Snooze buttons. With the app open, an alarm plays its own sound mix; with the app closed it plays the phone's alarm sound.

**Install on your phone:** open <https://github.com/13devdeveloper13-cmd/noted/releases/latest/download/noted.apk> in Chrome on the phone, open the downloaded file, allow "Install unknown apps" for Chrome when asked, then tap Install. To update, do the same again: your notes and alarms stay.

**How builds happen:** every push to `main` runs `.github/workflows/android.yml` on GitHub, which builds the APK and publishes it as the latest release. No tools are needed on a computer. Pushes to `claude/**` branches build too, with the APK attached to the run only.

**Signing:** the key is never in the repo. If the `NOTED_KEYSTORE_B64`, `NOTED_KEYSTORE_PASSWORD`, `NOTED_KEY_ALIAS` and `NOTED_KEY_PASSWORD` secrets are set, they are used. Otherwise the first build makes a key and keeps it in the repo's private Actions cache, so each new build installs as an update. That cache is dropped if no build runs for 7 days; the next build then needs the app removed and installed again. Set the secrets before a real release.

| Path | What it does |
| --- | --- |
| `js/native.js` | runs only in the Android app: sends alarms to the phone, handles Stop/Snooze from the notification, setup card |
| `android/app/src/main/java/app/noted/phone/` | `AlarmStore` (schedules exact alarms), `AlarmReceiver` (alarm time, restart), `RingService` (sound, vibration, full-screen notification), `NotedAlarmPlugin` (bridge to the web app) |
| `scripts/copy-web.js` | copies the web files into `www/` for Capacitor |

## Sharing with a partner

Two phones pair once, with an 8-character code that works once and for 10 minutes. After that they find each other whenever Noted. is open on both, and changes travel straight from phone to phone (WebRTC, encrypted).

- **Shared:** an activity and everything in it (sub-folders, notes, checklists, voice notes, images, documents, reminders), or a single note through its "Share with" switch. Everything else stays private, and planned emails are never shared.
- **Calendar:** each person keeps one calendar. Shared appointments are teal and say who they are shared with, and the Shared filter shows only those.
- **Reminders** from your partner show in your lists and calendar, but ring on your phone only if you switch them on.
- **Changes made apart** are merged the next time both apps are open. The newest version wins, and if you both edited the same note, the other text is kept as a second note.
- **Deleting** something shared needs both people: the other one gets a request on Home and chooses Delete or Keep, and nothing is removed until they agree. Turning sharing off, moving an item out of a shared activity, or unpairing leaves both with a copy.

Limits: both apps must be open at the same time to exchange changes, one partner at a time, and files up to 200 MB. To introduce the phones the app uses the free public PeerJS server, which stores no notes or files. On networks that block direct traffic the encrypted data passes through its relay. A server of our own would be needed to deliver changes while the other phone is closed.

`node scripts/pair-test.js` opens the app as two phones and checks pairing and sharing (see the top of the file). GitHub runs it on every push.

## Code layout

Styles stay in `index.html`. The script is split by feature into plain files under `js/`, loaded in order with ordinary `<script>` tags (no build tools):

| File | What it does |
| --- | --- |
| `core.js` | helpers, storage, toast |
| `links.js` | the link layer: which activity an item belongs to, what a note is linked to, what is due today |
| `sync.js` | what is shared with the partner, and merging both phones' changes |
| `partner.js` | pairing by code or QR, the connection, the partner sheet |
| `vendor/` | third-party code for the connection and QR codes |
| `audio.js` | sound engine, recorder, ringtones |
| `today.js` | daily progress and the Today list |
| `notes.js` | notes, note editor, checklist reminders, dictation |
| `activities.js` | home screen, activities, documents |
| `emails.js` | planned emails |
| `alarms.js` | quick alarm, alarms, ringing screen |
| `native.js` | Android app only: phone alarms (see above) |
| `app.js` | navigation and start-up |

Modules ask `Links` how things connect instead of reading each other's data. Links come from a few fields: `folder` on notes, docs, alarms and emails, `noteId` on alarms and emails, and `item` on an alarm set for a checklist line.
