# 💌 Manvish Romantic WhatsApp Scheduler

An automated daily romantic love letter generator & personal WhatsApp delivery system for **Vishu & Sabaa**.

Every day at your scheduled time, it:
1. Calculates exact time together since **July 3, 2024 (07:58 AM)** and upcoming anniversaries.
2. Uses **Gemini API** to design a bespoke romantic love letter & responsive HTML micro-site.
3. Automatically commits & publishes it to `https://manvish.netlify.app/letters/YYYY-MM-DD.html`.
4. Sends a personal WhatsApp message directly from your number to Sabaa with the link!

---

## 🚀 Setup & Configuration

### 1. Fill in your `.env` file
Inside the `whatsapp-scheduler/` folder, edit `.env`:

```env
# Your Google Gemini API Key from https://aistudio.google.com/app/apikey
GEMINI_API_KEY=AIzaSy...

# Sabaa's WhatsApp number with country code (e.g., 919876543210 for India +91)
RECIPIENT_PHONE_NUMBER=91XXXXXXXXXX

# Daily send time (24-hour HH:MM format)
SEND_TIME=08:00
```

### 2. Pair your WhatsApp (One-Time Setup)
Run this once in the terminal:
```bash
npm run login
```
Scan the terminal QR code with your phone:
**WhatsApp → Settings → Linked Devices → Link a Device**.

Your session will be saved in `auth_info_baileys/` (which is git-ignored for safety). You never need to scan again!

---

## 🧪 Testing Commands

- **Test webpage generation only** (no WhatsApp message sent):
  ```bash
  npm run test-letter
  ```
- **Test immediate send** (generates webpage + sends WhatsApp message immediately):
  ```bash
  npm run send-now
  ```
- **Start the daily scheduler**:
  ```bash
  npm start
  ```

---

## ☁️ Where to Deploy for Free (24/7)

Because this uses your **personal WhatsApp account** via multi-device WebSockets, it needs a continuous process and persistent folder for the session.

### Option 1: Oracle Cloud "Always Free" Tier (Recommended — 100% Free Forever)
- Oracle Cloud gives **4 ARM OCPUs + 24GB RAM** (or 2 AMD Micro VMs) completely free forever.
- No credit card charges, never sleeps, keeps your WhatsApp session connected 24/7.
- Just clone your repo, run `npm install`, pair once, and run with PM2: `pm2 start scheduler.js --name manvish-bot`.

### Option 2: Run as a background Linux service on your current machine (Simplest)
If your Linux laptop/PC is running during the morning:
Create a systemd service file:
```ini
[Unit]
Description=Manvish Romantic WhatsApp Scheduler
After=network.target

[Service]
Type=simple
User=vishwajeet
WorkingDirectory=/home/vishwajeet/dev/slop/manvish/whatsapp-scheduler
ExecStart=/usr/bin/node /home/vishwajeet/dev/slop/manvish/whatsapp-scheduler/scheduler.js
Restart=always

[Install]
WantedBy=multi-user.target
```
Enable and start it:
```bash
sudo systemctl enable --now manvish-bot
```

### Option 3: Fly.io (Free Tier with Volume)
- Fly.io supports persistent volumes on its free tier to preserve your `auth_info_baileys` folder.
