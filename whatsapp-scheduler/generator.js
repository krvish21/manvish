const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { GoogleGenerativeAI } = require('@google/generative-ai');

require('dotenv').config();

const SENDER = process.env.SENDER_NAME || 'Vishu';
const RECIPIENT = process.env.RECIPIENT_NAME || 'Sabaa';
const START_DATE = new Date(process.env.START_DATE || '2024-07-03T07:58:00+05:30');
const SITE_BASE_URL = (process.env.SITE_BASE_URL || 'https://manvish.netlify.app').replace(/\/$/, '');
const AUTO_GIT_PUSH = process.env.AUTO_GIT_PUSH === 'true';

// Path where daily letters are saved in the main repo
const LETTERS_DIR = path.join(__dirname, '..', 'letters');

const THEMES = [
  {
    id: 'starry-galaxy',
    name: 'Midnight Celestial',
    subtitle: 'Written Among The Stars',
    bg: '#070a14',
    cardBg: 'rgba(15, 23, 42, 0.75)',
    textColor: '#e2e8f0',
    accentColor: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.4)',
    fontTitle: "'Cinzel', serif",
    fontBody: "'Cormorant Garamond', Georgia, serif",
    googleFonts: 'Cinzel:wght@600;800&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500;1,700',
    tagIcon: '✨',
    badgeText: 'Starlight Edition',
    extraCss: `
      body { background: radial-gradient(ellipse at bottom, #1b2735 0%, #090a0f 100%); overflow-x: hidden; }
      .bg-canvas { position: fixed; inset: 0; pointer-events: none; z-index: 0; }
      .quote-mark { color: #38bdf8; opacity: 0.35; }
      .quote-text { font-size: 24px; line-height: 1.6; font-style: italic; text-shadow: 0 0 20px rgba(56, 189, 248, 0.3); }
      .theme-badge { background: rgba(56, 189, 248, 0.12); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.3); }
    `,
    canvasScript: `
      const canvas = document.getElementById('theme-canvas');
      if (canvas) {
        const ctx = canvas.getContext('2d');
        let w = canvas.width = window.innerWidth;
        let h = canvas.height = window.innerHeight;
        window.onresize = () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; };
        const stars = Array.from({length: 70}, () => ({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() * 1.5 + 0.4,
          alpha: Math.random(),
          speed: Math.random() * 0.02 + 0.005
        }));
        function draw() {
          ctx.clearRect(0,0,w,h);
          stars.forEach(s => {
            s.alpha += s.speed;
            const a = (Math.sin(s.alpha) + 1) / 2;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(224, 242, 254, " + a + ")";
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#38bdf8';
            ctx.fill();
          });
          requestAnimationFrame(draw);
        }
        draw();
      }
    `
  },
  {
    id: 'golden-hour',
    name: 'Sunset Glow',
    subtitle: 'Golden Hour In My Heart',
    bg: '#1a0f0a',
    cardBg: 'rgba(42, 24, 16, 0.8)',
    textColor: '#fff1e6',
    accentColor: '#f97316',
    glowColor: 'rgba(249, 115, 22, 0.4)',
    fontTitle: "'Playfair Display', serif",
    fontBody: "'Plus Jakarta Sans', sans-serif",
    googleFonts: 'Playfair+Display:ital,wght@0,600;0,800;1,600&family=Plus+Jakarta+Sans:wght@400;600;700',
    tagIcon: '🌅',
    badgeText: 'Golden Hour Edition',
    extraCss: `
      body { background: linear-gradient(135deg, #2b1108 0%, #170905 50%, #0d0402 100%); }
      .quote-text { font-family: 'Playfair Display', serif; font-size: 23px; line-height: 1.65; color: #ffedd5; font-weight: 600; }
      .theme-badge { background: rgba(249, 115, 22, 0.15); color: #fdba74; border: 1px solid rgba(249, 115, 22, 0.3); }
      .sun-orb { position: fixed; top: -80px; right: -80px; width: 320px; height: 320px; border-radius: 50%; background: radial-gradient(circle, rgba(251,146,60,0.35) 0%, rgba(234,88,12,0) 70%); filter: blur(40px); pointer-events: none; }
    `
  },
  {
    id: 'vintage-typewriter',
    name: 'Antique Letter',
    subtitle: 'Pressed On Parchment',
    bg: '#251c14',
    cardBg: '#f7f2e7',
    textColor: '#2c1e14',
    accentColor: '#8b263e',
    glowColor: 'rgba(139, 38, 62, 0.2)',
    fontTitle: "'Special Elite', cursive",
    fontBody: "'Courier Prime', monospace",
    googleFonts: 'Special+Elite&family=Courier+Prime:ital,wght@0,400;0,700;1,400',
    tagIcon: '📜',
    badgeText: 'Airmail Parchment',
    extraCss: `
      body { background: #1c150f; color: #2c1e14; }
      .card { border: 2px dashed #d6c6b2 !important; box-shadow: 0 12px 36px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3) !important; position: relative; }
      .card::before { content: "AIR MAIL · PAR AVION"; position: absolute; top: 12px; right: 16px; font-size: 10px; font-weight: 700; letter-spacing: 2px; color: #8b263e; opacity: 0.6; }
      .quote-text { font-size: 20px; line-height: 1.7; color: #22140a; letter-spacing: -0.2px; }
      .theme-badge { background: #8b263e; color: #fff; border: 0; }
    `
  },
  {
    id: 'neon-cyber',
    name: 'Midnight Neon',
    subtitle: 'Electric Pulse',
    bg: '#08080f',
    cardBg: 'rgba(18, 14, 28, 0.85)',
    textColor: '#f1f5f9',
    accentColor: '#ff2a85',
    glowColor: 'rgba(255, 42, 133, 0.5)',
    fontTitle: "'Syne', sans-serif",
    fontBody: "'Outfit', sans-serif",
    googleFonts: 'Syne:wght@700;800&family=Outfit:wght@400;600;700',
    tagIcon: '⚡',
    badgeText: 'Cyber Glow Edition',
    extraCss: `
      body { background: #06060c; }
      .card { border: 1px solid rgba(255, 42, 133, 0.5) !important; box-shadow: 0 0 30px rgba(255, 42, 133, 0.25), inset 0 0 20px rgba(0, 240, 255, 0.08) !important; }
      .quote-text { font-size: 22px; line-height: 1.6; font-weight: 700; color: #ffffff; text-shadow: 0 0 12px rgba(255, 42, 133, 0.6); }
      .theme-badge { background: rgba(255, 42, 133, 0.15); color: #ff66ad; border: 1px solid #ff2a85; }
    `
  },
  {
    id: 'botanical-garden',
    name: 'Pressed Rose',
    subtitle: 'Blossom & Briar',
    bg: '#0f1a14',
    cardBg: 'rgba(24, 38, 30, 0.85)',
    textColor: '#e8f0ea',
    accentColor: '#34d399',
    glowColor: 'rgba(52, 211, 153, 0.3)',
    fontTitle: "'Italiana', serif",
    fontBody: "'Marcellus', serif",
    googleFonts: 'Italiana&family=Marcellus',
    tagIcon: '🌿',
    badgeText: 'Botanical Edition',
    extraCss: `
      body { background: radial-gradient(circle at top, #14281e 0%, #08120c 100%); }
      .quote-text { font-family: 'Italiana', serif; font-size: 25px; line-height: 1.6; color: #f0fdf4; }
      .theme-badge { background: rgba(52, 211, 153, 0.15); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.3); }
      .falling-leaf { position: fixed; pointer-events: none; z-index: 0; animation: floatDown 8s linear infinite; }
      @keyframes floatDown { 0% { transform: translateY(-30px) rotate(0deg); opacity: 0; } 15% { opacity: 0.6; } 100% { transform: translateY(105vh) rotate(360deg); opacity: 0; } }
    `,
    canvasScript: `
      const emojis = ['🌸', '🍃', '🌹', '✨'];
      for (let i = 0; i < 14; i++) {
        const el = document.createElement('div');
        el.className = 'falling-leaf';
        el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        el.style.left = Math.random() * 95 + 'vw';
        el.style.animationDelay = (Math.random() * 8) + 's';
        el.style.animationDuration = (7 + Math.random() * 6) + 's';
        el.style.fontSize = (14 + Math.random() * 12) + 'px';
        document.body.appendChild(el);
      }
    `
  },
  {
    id: 'polaroid-tape',
    name: 'Memory Snap',
    subtitle: 'Forever Framed',
    bg: '#1c1714',
    cardBg: '#fffdfa',
    textColor: '#261b17',
    accentColor: '#e11d48',
    glowColor: 'rgba(225, 29, 72, 0.3)',
    fontTitle: "'Caveat', cursive",
    fontBody: "'Caveat', cursive",
    googleFonts: 'Caveat:wght@600;700',
    tagIcon: '📷',
    badgeText: 'Polaroid Memory',
    extraCss: `
      body { background: #14100d; }
      .card { border-radius: 4px !important; border: 0 !important; background: #fffdf9 !important; box-shadow: 0 16px 40px rgba(0,0,0,0.6) !important; transform: rotate(-1deg); position: relative; padding-bottom: 24px !important; }
      .tape-corner { position: absolute; top: -14px; left: 35%; width: 90px; height: 24px; background: rgba(254, 240, 138, 0.7); transform: rotate(-2deg); box-shadow: 0 2px 4px rgba(0,0,0,0.15); backdrop-filter: blur(2px); }
      .quote-text { font-family: 'Caveat', cursive; font-size: 29px; line-height: 1.45; color: #1c130f; font-weight: 700; }
      .theme-badge { background: #ffe4e6; color: #be123c; border: 1px solid #fecdd3; }
    `
  },
  {
    id: 'vogue-editorial',
    name: 'Haute Editorial',
    subtitle: 'The Romance Issue',
    bg: '#000000',
    cardBg: '#111111',
    textColor: '#f8fafc',
    accentColor: '#dc2626',
    glowColor: 'rgba(220, 38, 38, 0.3)',
    fontTitle: "'Bodoni Moda', serif",
    fontBody: "'Montserrat', sans-serif",
    googleFonts: 'Bodoni+Moda:ital,opsz,wght@0,6..96,700;1,6..96,600&family=Montserrat:wght@400;600;800',
    tagIcon: '🖤',
    badgeText: 'Editorial Issue',
    extraCss: `
      body { background: #000; letter-spacing: 0.2px; }
      .card { border: 1px solid #222 !important; border-top: 4px solid #dc2626 !important; border-radius: 0 !important; box-shadow: 0 20px 50px rgba(0,0,0,0.8) !important; }
      .quote-text { font-family: 'Bodoni Moda', serif; font-size: 26px; line-height: 1.5; font-style: italic; color: #ffffff; }
      .theme-badge { background: #dc2626; color: #fff; border-radius: 0 !important; letter-spacing: 2px; font-size: 10px; font-weight: 800; }
      .masthead { font-family: 'Bodoni Moda', serif; font-size: 12px; letter-spacing: 6px; text-transform: uppercase; color: #777; text-align: center; margin-bottom: 12px; border-bottom: 1px solid #222; padding-bottom: 8px; }
    `
  },
  {
    id: 'ocean-drift',
    name: 'Tidal Waves',
    subtitle: 'Deep As The Ocean',
    bg: '#04131d',
    cardBg: 'rgba(10, 35, 51, 0.85)',
    textColor: '#e0f2fe',
    accentColor: '#06b6d4',
    glowColor: 'rgba(6, 182, 212, 0.4)',
    fontTitle: "'Prata', serif",
    fontBody: "'Tenor Sans', sans-serif",
    googleFonts: 'Prata&family=Tenor+Sans',
    tagIcon: '🌊',
    badgeText: 'Tidal Ocean Edition',
    extraCss: `
      body { background: radial-gradient(circle at 50% 0%, #0e3b54 0%, #030f17 100%); }
      .quote-text { font-family: 'Prata', serif; font-size: 24px; line-height: 1.6; color: #f0fdfa; text-shadow: 0 0 16px rgba(6, 182, 212, 0.35); }
      .theme-badge { background: rgba(6, 182, 212, 0.15); color: #67e8f9; border: 1px solid rgba(6, 182, 212, 0.3); }
      .bubble { position: fixed; border-radius: 50%; background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4), rgba(6,182,212,0.1)); pointer-events: none; animation: floatUp 9s ease-in infinite; }
      @keyframes floatUp { 0% { transform: translateY(105vh) scale(0.6); opacity: 0; } 20% { opacity: 0.7; } 100% { transform: translateY(-50px) scale(1.2); opacity: 0; } }
    `,
    canvasScript: `
      for (let i = 0; i < 12; i++) {
        const b = document.createElement('div');
        b.className = 'bubble';
        const s = Math.random() * 26 + 10;
        b.style.width = s + 'px';
        b.style.height = s + 'px';
        b.style.left = Math.random() * 95 + 'vw';
        b.style.animationDelay = (Math.random() * 8) + 's';
        b.style.animationDuration = (8 + Math.random() * 6) + 's';
        document.body.appendChild(b);
      }
    `
  },
  {
    id: 'cozy-sunset-cafe',
    name: 'Warm Candlelight',
    subtitle: 'Quiet Moments',
    bg: '#1a100a',
    cardBg: 'rgba(38, 22, 14, 0.85)',
    textColor: '#fef3c7',
    accentColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.35)',
    fontTitle: "'Lora', serif",
    fontBody: "'Quicksand', sans-serif",
    googleFonts: 'Lora:ital,wght@0,600;1,600&family=Quicksand:wght@500;700',
    tagIcon: '☕',
    badgeText: 'Warm Hearth Edition',
    extraCss: `
      body { background: radial-gradient(ellipse at center, #2e1a0f 0%, #120b06 100%); }
      .quote-text { font-family: 'Lora', serif; font-size: 23px; line-height: 1.65; font-style: italic; color: #fffbeb; }
      .theme-badge { background: rgba(245, 158, 11, 0.15); color: #fde68a; border: 1px solid rgba(245, 158, 11, 0.3); }
    `
  },
  {
    id: 'paper-airplane',
    name: 'Sunset Sky',
    subtitle: 'Carried On The Wind',
    bg: '#141226',
    cardBg: 'rgba(32, 28, 58, 0.85)',
    textColor: '#f3e8ff',
    accentColor: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.4)',
    fontTitle: "'Outfit', sans-serif",
    fontBody: "'Outfit', sans-serif",
    googleFonts: 'Outfit:wght@400;600;700;800',
    tagIcon: '✈️',
    badgeText: 'Paper Airplane Edition',
    extraCss: `
      body { background: linear-gradient(160deg, #1f1b3d 0%, #100e1f 100%); }
      .quote-text { font-size: 23px; line-height: 1.6; font-weight: 700; color: #faf5ff; }
      .theme-badge { background: rgba(192, 132, 252, 0.15); color: #e9d5ff; border: 1px solid rgba(192, 132, 252, 0.3); }
    `
  }
];

function selectTheme(date = new Date(), preferredId = null) {
  if (preferredId) {
    const found = THEMES.find((t) => t.id === preferredId);
    if (found) return found;
  }
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((date - startOfYear) / 864e5);
  return THEMES[Math.abs(dayOfYear) % THEMES.length];
}

function getDaysTogether(targetDate = new Date()) {
  const diffMs = targetDate - START_DATE;
  const totalDays = Math.floor(diffMs / 864e5);

  let y = targetDate.getFullYear() - START_DATE.getFullYear();
  let m = targetDate.getMonth() - START_DATE.getMonth();
  let d = targetDate.getDate() - START_DATE.getDate();

  if (d < 0) {
    m--;
    const prevMonthDays = new Date(targetDate.getFullYear(), targetDate.getMonth(), 0).getDate();
    d += prevMonthDays;
  }
  if (m < 0) {
    y--;
    m += 12;
  }

  const isYearlyAnniversary = targetDate.getMonth() === 6 && targetDate.getDate() === 3;
  const isMonthversary = targetDate.getDate() === 3;

  return { totalDays, y, m, d, isYearlyAnniversary, isMonthversary };
}

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatPrettyDate(date) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function getFallbackContent(stats, prettyDate) {
  const oneLiners = [
    `In a world of infinite chaos, loving you is the one quiet certainty my heart returns to every sunrise.`,
    `Eight hundred days in, and my heart still does that little flutter every time your name lights up my screen.`,
    `If I had to live every single second since July 3, 2024 all over again, I would run to you even faster.`,
    `You aren’t just my favorite person, ${RECIPIENT}—you are the peace I look forward to in every tomorrow.`,
    `Some people search a lifetime for home; I found mine the exact second our eyes first met.`,
    `Loving you isn't something I do; it is simply who I am now.`,
    `No distance, no hour, no busy day could ever dim how deeply grateful I am to hold your hand through life.`
  ];

  const whispers = [
    `I still remember the exact butterfly feeling from our very first conversation.`,
    `You make even the most ordinary moments feel like poetry.`,
    `My favourite place in the whole world will always be right next to you.`,
    `I fell in love with you yesterday, I love you more today, and tomorrow won't stand a chance.`
  ];

  const randomOneLiner = oneLiners[Math.floor(Math.random() * oneLiners.length)];
  const randomWhisper = whispers[Math.floor(Math.random() * whispers.length)];

  return {
    whatsapp_message: `Good morning my love ${RECIPIENT} 💕\n\n"${randomOneLiner}"\n\nToday's card: {{LINK}}`,
    one_liner: randomOneLiner,
    whisper_secret: randomWhisper,
    theme: null
  };
}

async function generateLetterContent(date = new Date()) {
  const apiKey = process.env.GEMINI_API_KEY;
  const stats = getDaysTogether(date);
  const prettyDate = formatPrettyDate(date);

  if (!apiKey || apiKey.trim() === '' || apiKey.includes('your_gemini_api_key')) {
    console.warn('⚠️ No Gemini API key found in .env — using curated romantic one-liner fallback.');
    return getFallbackContent(stats, prettyDate);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey.trim());
    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash-lite' });

    const prompt = `
You are an expert romantic writer and poet assisting ${SENDER} in writing a breathtaking daily romantic one-liner note and micro-card for his beloved, ${RECIPIENT}.

Context:
- ${SENDER} and ${RECIPIENT} first met on July 3, 2024 at 07:58:00 AM.
- Today is ${prettyDate}.
- They have been together for exactly ${stats.totalDays} days (${stats.y}y, ${stats.m}m, and ${stats.d}d).
${stats.isYearlyAnniversary ? `- TODAY IS THEIR YEARLY ANNIVERSARY! Make it exceptionally profound and celebratory!` : ''}
${stats.isMonthversary ? `- Today is their monthly anniversary (the 3rd of the month)! Mention this milestone!` : ''}

CRITICAL REQUIREMENT:
The user wants a SHORT, PUNCHY ONE-LINER (15-30 words max), not long essays! It must feel deeply heartfelt, original, poetic, and memorable—something she can read in 5 seconds and smile about all day long.

Available visual themes:
["starry-galaxy", "golden-hour", "vintage-typewriter", "neon-cyber", "botanical-garden", "polaroid-tape", "vogue-editorial", "ocean-drift", "cozy-sunset-cafe", "paper-airplane"]

Respond with ONLY valid JSON with no markdown wrapping or backticks matching this schema:
{
  "whatsapp_message": "A short, sweet 1-2 sentence morning WhatsApp message from ${SENDER} to ${RECIPIENT} with {{LINK}} as the URL placeholder.",
  "one_liner": "A single breathtaking, unforgettable romantic line written specifically for ${RECIPIENT}. Deep, poetic, punchy, and original (15-30 words max).",
  "whisper_secret": "A cute, cheeky, or intimate mini-whisper (1 short sentence) hidden behind the 'Tap for today's secret whisper' button.",
  "theme": "Pick one of the available themes that best matches the tone of your one-liner"
}
`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim();

    const cleanedJson = responseText.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim();
    const match = cleanedJson.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    return JSON.parse(cleanedJson);
  } catch (err) {
    console.error(`⚠️ Gemini API error (${err.message}). Activating romantic fallback!`);
    return getFallbackContent(stats, prettyDate);
  }
}

function buildHtmlPage(data, date = new Date()) {
  const stats = getDaysTogether(date);
  const prettyDate = formatPrettyDate(date);
  const theme = selectTheme(date, data.theme);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Day ${stats.totalDays} · ${RECIPIENT} & ${SENDER}</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>💌</text></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=${theme.googleFonts}&display=swap" rel="stylesheet">
<style>
:root {
  --bg: ${theme.bg};
  --card: ${theme.cardBg};
  --text: ${theme.textColor};
  --accent: ${theme.accentColor};
  --glow: ${theme.glowColor};
  --font-title: ${theme.fontTitle};
  --font-body: ${theme.fontBody};
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-body), -apple-system, sans-serif;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 16px 40px;
  -webkit-tap-highlight-color: transparent;
  position: relative;
}
${theme.extraCss || ''}

.app {
  width: 100%;
  max-width: 480px;
  position: relative;
  z-index: 2;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  opacity: 0.75;
  text-decoration: none;
  padding: 6px 12px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px);
  transition: all 0.2s ease;
}
.back-btn:hover { opacity: 1; transform: translateY(-1px); }

.theme-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 5px 12px;
  border-radius: 20px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.card {
  background: var(--card);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 28px;
  padding: 32px 24px;
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.4), 0 0 24px var(--glow);
  position: relative;
  text-align: center;
}

.day-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 1.5px;
  color: var(--accent);
  margin-bottom: 12px;
}

.date-subtitle {
  font-size: 13px;
  opacity: 0.7;
  margin-bottom: 28px;
}

.quote-container {
  position: relative;
  padding: 10px 8px 16px;
}
.quote-mark {
  font-size: 48px;
  line-height: 1;
  font-family: Georgia, serif;
  display: block;
  margin-bottom: -10px;
}
.quote-text {
  position: relative;
  z-index: 1;
}

.signature {
  margin-top: 24px;
  font-size: 14px;
  font-style: italic;
  opacity: 0.85;
}
.signature b {
  color: var(--accent);
  font-style: normal;
}

/* Secret Whisper */
.whisper-box {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px dashed rgba(255, 255, 255, 0.15);
}
.whisper-btn {
  background: transparent;
  border: 1px solid var(--accent);
  color: var(--accent);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 20px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
}
.whisper-btn:hover {
  background: var(--accent);
  color: #fff;
}
.whisper-text {
  display: none;
  font-size: 13px;
  font-style: italic;
  line-height: 1.5;
  color: var(--text);
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.06);
  animation: fadeIn 0.4s ease;
}

/* Interactive Love Button */
.love-action {
  margin-top: 24px;
  text-align: center;
}
.love-btn {
  background: var(--accent);
  color: #ffffff;
  border: 0;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  padding: 12px 26px;
  border-radius: 30px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 8px 24px var(--glow);
  transition: all 0.15s ease;
}
.love-btn:active { transform: scale(0.95); }

/* Live Counter Footer */
.live-counter-pill {
  margin-top: 20px;
  font-size: 12px;
  opacity: 0.65;
  text-align: center;
  letter-spacing: 0.5px;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.floating-heart {
  position: fixed;
  pointer-events: none;
  z-index: 99;
  font-size: 24px;
  animation: floatUpBurst 1.8s ease-out forwards;
}
@keyframes floatUpBurst {
  0% { transform: translateY(0) scale(0.5); opacity: 1; }
  100% { transform: translateY(-160px) scale(1.6); opacity: 0; }
}
</style>
</head>
<body>
${theme.id === 'starry-galaxy' ? '<canvas id="theme-canvas" class="bg-canvas"></canvas>' : ''}
${theme.id === 'golden-hour' ? '<div class="sun-orb"></div>' : ''}
${theme.id === 'polaroid-tape' ? '<div class="tape-corner"></div>' : ''}

<div class="app">
  <div class="top-bar">
    <a href="https://manvish.netlify.app/" class="back-btn">← Manvish</a>
    <span class="theme-badge">${theme.tagIcon} ${theme.badgeText}</span>
  </div>

  <div class="card">
    ${theme.id === 'vogue-editorial' ? '<div class="masthead">THE DAILY MANVISH · ISSUE ' + stats.totalDays + '</div>' : ''}
    
    <div class="day-badge">Day ${stats.totalDays} With You 💕</div>
    <div class="date-subtitle">${prettyDate}</div>

    <div class="quote-container">
      <span class="quote-mark">“</span>
      <div class="quote-text">${data.one_liner}</div>
    </div>

    <div class="signature">
      Forever yours,<br>
      <b>${SENDER}</b>
    </div>

    ${data.whisper_secret ? `
    <div class="whisper-box">
      <button class="whisper-btn" onclick="toggleWhisper(this)">🤫 Tap for today's whisper</button>
      <div class="whisper-text" id="whisper-text">“${data.whisper_secret}”</div>
    </div>` : ''}
  </div>

  <div class="love-action">
    <button class="love-btn" id="love-btn" onclick="sendLove(event)">
      <span>Send Love Back</span>
      <span id="heart-count">❤️</span>
    </button>
  </div>

  <div class="live-counter-pill" id="live-timer">
    Calculating our heartbeats…
  </div>
</div>

<script>
function toggleWhisper(btn) {
  const w = document.getElementById('whisper-text');
  if (w.style.display === 'block') {
    w.style.display = 'none';
    btn.innerHTML = "🤫 Tap for today's whisper";
  } else {
    w.style.display = 'block';
    btn.innerHTML = "✨ Today's secret whisper";
  }
}

let hearts = 0;
function sendLove(e) {
  hearts++;
  const btn = document.getElementById('love-btn');
  btn.innerHTML = \`<span>Vishu received \${hearts} \${hearts === 1 ? 'heart' : 'hearts'}</span> 💕\`;

  for (let i = 0; i < 4; i++) {
    const h = document.createElement('div');
    h.className = 'floating-heart';
    h.textContent = ['💖', '💕', '✨', '❤️'][Math.floor(Math.random() * 4)];
    const rect = e.target.getBoundingClientRect();
    h.style.left = (rect.left + rect.width / 2 + (Math.random() * 60 - 30)) + 'px';
    h.style.top = rect.top + 'px';
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1800);
  }
}

// Live timer
const START = new Date("2024-07-03T07:58:00+05:30").getTime();
function updateTimer() {
  const diff = Date.now() - START;
  const days = Math.floor(diff / 864e5);
  const hours = Math.floor((diff % 864e5) / 36e5);
  const mins = Math.floor((diff % 36e5) / 6e4);
  const secs = Math.floor((diff % 6e4) / 1000);
  const el = document.getElementById('live-timer');
  if (el) {
    el.textContent = \`\${days} days, \${hours}h \${mins}m \${secs}s since July 3, 2024 · 7:58 AM\`;
  }
}
setInterval(updateTimer, 1000);
updateTimer();

${theme.canvasScript || ''}
</script>
</body>
</html>`;
}

async function generateAndDeployDailyLetter(date = new Date()) {
  const dateStr = formatDate(date);
  const content = await generateLetterContent(date);
  const html = buildHtmlPage(content, date);

  if (!fs.existsSync(LETTERS_DIR)) {
    fs.mkdirSync(LETTERS_DIR, { recursive: true });
  }

  const filePath = path.join(LETTERS_DIR, `${dateStr}.html`);
  fs.writeFileSync(filePath, html, 'utf8');
  console.log(`✅ Saved webpage to: ${filePath}`);

  const pageUrl = `${SITE_BASE_URL}/letters/${dateStr}.html`;
  const whatsappMessage = content.whatsapp_message.replace(/\{\{LINK\}\}/g, pageUrl);

  if (AUTO_GIT_PUSH) {
    try {
      console.log('🚀 Auto-committing and pushing to Git for Netlify deployment…');
      const repoRoot = path.join(__dirname, '..');
      const gitOpts = {
        stdio: 'inherit',
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        timeout: 15000
      };
      execSync(`git -C "${repoRoot}" add "letters/${dateStr}.html"`, gitOpts);
      try {
        execSync(`git -C "${repoRoot}" commit -m "Add love letter for ${dateStr}"`, gitOpts);
      } catch (commitErr) {
        // Nothing new to commit
      }
      try {
        execSync(`git -C "${repoRoot}" pull --rebase origin main`, gitOpts);
      } catch (pullErr) {
        // Continue to push
      }
      execSync(`git -C "${repoRoot}" push origin main`, gitOpts);
      console.log('✅ Pushed to Git! Netlify is publishing the page.');
    } catch (gitErr) {
      console.warn('⚠️ Git push warning (proceeding with message delivery):', gitErr.message);
    }
  }

  return {
    dateStr,
    pageUrl,
    whatsappMessage,
    filePath,
    content
  };
}

module.exports = {
  generateAndDeployDailyLetter,
  generateLetterContent,
  buildHtmlPage,
  getDaysTogether,
  THEMES
};
