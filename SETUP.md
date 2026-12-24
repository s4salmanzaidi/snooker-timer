# Snooker Timer: setup

## 1. Try it first (demo mode, 2 minutes)
In this folder run:  `python -m http.server 8000`
Open two tabs in the same browser:
- Owner:    http://localhost:8000/owner.html
- Customer: http://localhost:8000/table.html?t=1

Tap "Request to start" on the customer tab, approve it on the owner tab, then Stop and mark paid.
(Demo data stays in that one browser. Real phones need step 2.)

## 2. Go live (free Firebase plan)
1. Open https://console.firebase.google.com and create a project.
2. Project settings > Your apps > add a **Web app**. Copy the config values
   (apiKey, authDomain, projectId, appId) into `config.js`.
3. **Build > Firestore Database** > Create database.
4. **Build > Authentication** > Get started > enable **Email/Password** > Users tab > Add user (your owner email and a strong password).
5. Firestore > **Rules** tab: paste the contents of `firestore.rules`, replace `owner@example.com` with your owner email, click Publish.
6. Install the tools and deploy:
   ```
   npm install -g firebase-tools
   firebase login
   firebase use --add        (pick your project)
   firebase deploy --only hosting
   ```
7. Open `https://YOUR-PROJECT.web.app/owner.html`, sign in, and keep it open on your phone or PC.
8. Open `https://YOUR-PROJECT.web.app/qr.html`, print the codes, laminate, stick one on each table.

## Setting up a venue (no code edits)
Sign in to `owner.html` and tap **Settings**. There you can change:
- venue name, currency symbol, number format
- payment methods (Cash, UPI, Card, anything you like)
- bill rounding (per minute, or round up to 5/10/15/30/60 minutes)
- tables: add, rename, set the game (Snooker, Pool, Billiards...), set the rate per hour, remove

Changes go live on every phone immediately. No redeploy needed. Then open **Print QR codes**.
A table's QR code stays valid as long as the table exists. Rate changes only affect games started afterwards.

`config.js` now only holds your Firebase keys and the first-run defaults.

## Using it at another venue
Each venue gets its own copy and its own Firebase project (steps 2.1 to 2.8 above), so their data and owner login are fully separate. Copy this folder, paste that venue's Firebase keys into `config.js`, put their owner email into `firestore.rules`, and deploy.

To start the server manually
python -m http.server 8080 --directory "c:\Users\SyedZaidi\Downloads\snooker-timer\snooker-timer"

Also worth knowing
- The parent folder (...\snooker-timer) still has the leftover firebase.json, public/ and .firebaserc from the earlier init. They're harmless. Always deploy from the inner folder.
- The GitHub deploy step from firebase init was never completed, so there is no auto-deploy. After any code change, run firebase deploy --only hosting from the inner folder, or ask me to.
- The code isn't committed. Tell me if you want me to commit these changes.