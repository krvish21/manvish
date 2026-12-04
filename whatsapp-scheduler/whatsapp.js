const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
  makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const NodeCache = require('node-cache');
const qrcode = require('qrcode-terminal');
const pino = require('pino');
const path = require('path');
const fs = require('fs');

const AUTH_FOLDER = path.join(__dirname, 'auth_info_baileys');
const STORE_FILE = path.join(AUTH_FOLDER, 'messages_store.json');

// Global cache for message retry counters (prevents infinite retry loops & fixes E2EE sync)
const msgRetryCounterCache = new NodeCache({ stdTTL: 86400, checkperiod: 3600 });

// In-memory message store for getMessage callback
const messageStore = new Map();

// Load persistent store if exists
function loadStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      for (const [id, msg] of Object.entries(data)) {
        messageStore.set(id, msg);
      }
    }
  } catch (err) {
    // Ignore store load errors
  }
}

function saveStore() {
  try {
    if (!fs.existsSync(AUTH_FOLDER)) {
      fs.mkdirSync(AUTH_FOLDER, { recursive: true });
    }
    // Keep only the last 100 messages to save space
    const entries = Array.from(messageStore.entries()).slice(-100);
    const obj = Object.fromEntries(entries);
    fs.writeFileSync(STORE_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (err) {
    // Ignore store save errors
  }
}

loadStore();

function storeMessage(key, message) {
  if (!key || !key.id) return;
  messageStore.set(key.id, message);
  saveStore();
}

function getStoredMessage(key) {
  if (!key || !key.id) return undefined;
  return messageStore.get(key.id);
}

let sockInstance = null;
let connectionPromise = null;

function formatJid(number) {
  let cleaned = String(number || '').replace(/\D/g, '');
  // Auto-prefix Indian country code '91' if 10-digit mobile is provided
  if (cleaned.length === 10 && /^[6-9]/.test(cleaned)) {
    cleaned = '91' + cleaned;
  }
  return `${cleaned}@s.whatsapp.net`;
}

async function connectToWhatsApp(showQr = true) {
  if (sockInstance && sockInstance.user) {
    return sockInstance;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = new Promise(async (resolve, reject) => {
    try {
      const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
      const logger = pino({ level: 'silent' });

      const sock = makeWASocket({
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, logger)
        },
        logger,
        printQRInTerminal: false,
        browser: Browsers.ubuntu('Chrome'),
        msgRetryCounterCache,
        syncFullHistory: false,
        markOnlineOnConnect: true,
        generateHighQualityLinkPreview: true,
        getMessage: async (key) => {
          const stored = getStoredMessage(key);
          if (stored) {
            return stored;
          }
          return undefined;
        }
      });

      sock.ev.on('creds.update', saveCreds);

      // Track incoming/outgoing messages so Baileys can re-encrypt on retry requests
      sock.ev.on('messages.upsert', async ({ messages }) => {
        for (const m of messages) {
          if (m.key && m.key.id && m.message) {
            storeMessage(m.key, m.message);
          }
        }
      });

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr && showQr) {
          console.log('\n📲 Scan this QR code with WhatsApp on your phone:');
          console.log('   (WhatsApp > Settings > Linked Devices > Link a Device)\n');
          qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
          console.log(
            '⚠️ WhatsApp connection closed. Reason:',
            lastDisconnect?.error?.message || 'Unknown',
            shouldReconnect ? '(Reconnecting…)' : '(Logged out)'
          );

          sockInstance = null;
          connectionPromise = null;

          if (shouldReconnect) {
            setTimeout(() => connectToWhatsApp(false), 3000);
          } else {
            reject(new Error('WhatsApp session logged out. Please re-scan QR.'));
          }
        } else if (connection === 'open') {
          console.log('\n✅ WhatsApp connected successfully!');
          console.log('   Logged in as:', sock.user?.name || sock.user?.id || 'User');
          sockInstance = sock;
          resolve(sock);
        }
      });
    } catch (err) {
      connectionPromise = null;
      reject(err);
    }
  });

  return connectionPromise;
}

async function sendWhatsAppMessage(recipientNumber, messageText) {
  const sock = await connectToWhatsApp(true);
  const jid = formatJid(recipientNumber);
  const myJid = sock.user?.id ? (sock.user.id.split(':')[0] + '@s.whatsapp.net') : null;
  const isSelf = myJid && jid === myJid;

  console.log(`\n💌 Verifying WhatsApp registration for: ${recipientNumber} (${jid})…`);

  // Verify number is registered on WhatsApp (skip for self)
  if (!isSelf) {
    try {
      const onWa = await sock.onWhatsApp(jid);
      if (!onWa || onWa.length === 0 || !onWa[0].exists) {
        throw new Error(`Phone number ${recipientNumber} (${jid}) is NOT registered on WhatsApp! Please verify the country code and number.`);
      }
      console.log(`   ✅ Number confirmed on WhatsApp: ${onWa[0].jid}`);
    } catch (checkErr) {
      if (checkErr.message.includes('NOT registered')) {
        throw checkErr;
      }
      console.warn('   ⚠️ onWhatsApp verification warning:', checkErr.message);
    }
  } else {
    console.log('   ℹ️ Sending to self ("Message Yourself" chat).');
  }

  console.log(`💌 Dispatching message to ${jid}…`);

  // Send presence indicator (composing) for external contacts to warm up prekey exchange
  if (!isSelf) {
    try {
      await sock.presenceSubscribe(jid);
      await sock.sendPresenceUpdate('composing', jid);
      await new Promise((res) => setTimeout(res, 1200));
      await sock.sendPresenceUpdate('paused', jid);
    } catch (presenceErr) {
      // Non-fatal, proceed with sending
    }
  }

  const result = await sock.sendMessage(jid, { text: messageText });

  if (result && result.key && result.message) {
    storeMessage(result.key, result.message);
  }

  console.log('✅ Message sent successfully! Message ID:', result.key.id);

  // Short grace period to immediately service any retry receipts from companion devices/web
  await new Promise((res) => setTimeout(res, 3500));

  return result;
}

module.exports = {
  connectToWhatsApp,
  sendWhatsAppMessage,
  formatJid
};
