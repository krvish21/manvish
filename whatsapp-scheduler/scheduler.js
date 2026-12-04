require('dotenv').config();
const cron = require('node-cron');
const { execSync } = require('child_process');
const { connectToWhatsApp, sendWhatsAppMessage } = require('./whatsapp');
const { generateAndDeployDailyLetter } = require('./generator');

function getTargetRecipient(isManualTest = false) {
  const args = process.argv.slice(2);

  // 1. Explicit CLI argument: --to 91XXXXXXXXXX or --to=91XXXXXXXXXX
  const toIdx = args.indexOf('--to');
  if (toIdx !== -1 && args[toIdx + 1]) {
    return {
      number: args[toIdx + 1].trim(),
      source: 'CLI explicit override (--to)'
    };
  }
  const toEq = args.find((a) => a.startsWith('--to='));
  if (toEq) {
    return {
      number: toEq.split('=')[1].trim(),
      source: 'CLI explicit override (--to=)'
    };
  }

  // 2. Standalone positional phone number in CLI
  const phoneArg = args.find((a) => /^\+?[0-9]{10,13}$/.test(a));
  if (phoneArg) {
    return {
      number: phoneArg.replace(/\D/g, ''),
      source: 'CLI positional phone number'
    };
  }

  // 3. For ALL manual tests (--now, --test, manual CLI execution):
  // ALWAYS prefer TEST_RECIPIENT_NUMBER if set in .env
  if (isManualTest) {
    const testNum = process.env.TEST_RECIPIENT_NUMBER;
    if (testNum && testNum.trim() !== '') {
      return {
        number: testNum.trim(),
        source: '.env TEST_RECIPIENT_NUMBER (Safe test mode)'
      };
    }
  }

  // 4. Production recipient for daily 8:00 AM scheduled send
  return {
    number: process.env.RECIPIENT_PHONE_NUMBER,
    source: '.env RECIPIENT_PHONE_NUMBER (Production)'
  };
}

const SEND_TIME = process.env.SEND_TIME || '08:00';

async function executeDailyTask(overrideNumber = null, isManualTest = false) {
  const target = overrideNumber
    ? { number: overrideNumber, source: 'Manual override' }
    : getTargetRecipient(isManualTest);

  console.log('\n====================================================');
  console.log(`⏰ [${new Date().toLocaleString()}] RUNNING DAILY LOVE LETTER TASK`);
  console.log(`📬 Destination: ${target.number} (${target.source})`);
  console.log('====================================================');

  try {
    if (!target.number) {
      throw new Error(
        'No recipient phone number found! Set TEST_RECIPIENT_NUMBER or RECIPIENT_PHONE_NUMBER in .env'
      );
    }

    // Step 1: Generate & deploy romantic one-liner webpage
    console.log('1️⃣ Generating romantic one-liner & dynamic theme…');
    const { pageUrl, whatsappMessage, content } = await generateAndDeployDailyLetter();

    console.log(`\n💌 Today's One-Liner: "${content.one_liner}"`);

    // Step 2: Give Netlify ~15 seconds to finish static site build & deploy
    console.log('\n2️⃣ Waiting 15 seconds for Netlify deployment to go live…');
    for (let s = 15; s > 0; s -= 5) {
      process.stdout.write(`   ⏳ ${s}s remaining…\r`);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    process.stdout.write('   ✅ Netlify deployment ready!   \n');

    // Step 3: Send personal WhatsApp message
    console.log(`\n3️⃣ Sending personal WhatsApp message to ${target.number}…`);
    await sendWhatsAppMessage(target.number, whatsappMessage);

    console.log(`\n🎉 Message delivered successfully!`);
    console.log(`   Recipient: ${target.number}`);
    console.log(`   Live URL:  ${pageUrl}\n`);
  } catch (err) {
    console.error('❌ Error executing daily task:', err.message || err);
  }
}

async function main() {
  const args = process.argv.slice(2);

  // If ANY phone argument or --now or --test is passed, it is a manual test
  const hasPhoneArg =
    args.includes('--to') ||
    args.some((a) => a.startsWith('--to=')) ||
    args.some((a) => /^\+?[0-9]{10,13}$/.test(a)) ||
    args.includes('--test') ||
    args.includes('--self');

  const isSendNow = args.includes('--now') || hasPhoneArg;
  const target = getTargetRecipient(isSendNow);

  console.log('====================================================');
  console.log('   MANVISH - AUTOMATED ROMANTIC WHATSAPP SCHEDULER  ');
  console.log('====================================================');

  if (isSendNow) {
    console.log(`🧪 MODE: MANUAL TEST`);
    console.log(`📱 Test Recipient: ${target.number} [${target.source}]`);
    if (process.env.RECIPIENT_PHONE_NUMBER && target.number !== process.env.RECIPIENT_PHONE_NUMBER) {
      console.log(`🛡️  Safe Guard: Production recipient (${process.env.RECIPIENT_PHONE_NUMBER}) will NOT receive this test.`);
    }
  } else {
    console.log(`⏰ MODE: 24/7 BACKGROUND SCHEDULER`);
    console.log(`📱 Production Recipient: ${target.number} [${target.source}]`);
  }

  // If running a manual test, pause PM2 background daemon to avoid session conflict
  let stoppedPm2 = false;
  if (isSendNow) {
    try {
      const pm2Check = execSync('pm2 pid manvish-bot 2>/dev/null', { encoding: 'utf8' }).trim();
      if (pm2Check && pm2Check !== '0' && pm2Check !== '') {
        console.log('⏸️ Pausing background PM2 bot to prevent WhatsApp session conflict…');
        execSync('pm2 stop manvish-bot 2>/dev/null', { stdio: 'ignore' });
        stoppedPm2 = true;
      }
    } catch (e) {
      // PM2 not active
    }
  }

  // Connect to WhatsApp
  console.log('Connecting to your personal WhatsApp account…');
  await connectToWhatsApp(true);

  if (isSendNow) {
    console.log('\n🚀 Triggering test send right now…');
    await executeDailyTask(target.number, true);
    console.log('⏳ Keeping connection alive for 12s to ensure delivery and key synchronization…');
    await new Promise((resolve) => setTimeout(resolve, 12000));
    console.log('👋 Finished test send.');

    if (stoppedPm2) {
      console.log('▶️ Resuming background PM2 bot…');
      try {
        execSync('pm2 start manvish-bot 2>/dev/null', { stdio: 'ignore' });
        console.log('✅ Background bot resumed successfully.');
      } catch (e) {
        // Ignore
      }
    }

    process.exit(0);
  } else {
    // Parse HH:MM from SEND_TIME
    const [hours, minutes] = SEND_TIME.split(':').map((s) => s.trim());
    const cronExpression = `${parseInt(minutes, 10) || 0} ${parseInt(hours, 10) || 8} * * *`;
    const timezone = process.env.TIMEZONE || 'Asia/Kolkata';

    console.log(`\n📅 Daily scheduler active!`);
    console.log(`   Schedule:  Every day at ${SEND_TIME}`);
    console.log(`   Cron:      ${cronExpression} (Timezone: ${timezone})`);
    console.log(`   Recipient: ${target.number || '(not configured yet)'}`);
    console.log(`   Status:    Waiting for next scheduled trigger… (Press Ctrl+C to stop)\n`);

    cron.schedule(
      cronExpression,
      () => {
        executeDailyTask(null, false);
      },
      {
        timezone: timezone
      }
    );
  }
}

main().catch((err) => {
  console.error('Fatal scheduler error:', err);
});
