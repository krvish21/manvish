require('dotenv').config();
const { connectToWhatsApp } = require('./whatsapp');

console.log('====================================================');
console.log('   MANVISH - WHATSAPP PERSONAL DEVICE PAIRING       ');
console.log('====================================================');

(async () => {
  try {
    console.log('Initializing connection…');
    await connectToWhatsApp(true);
    console.log('\n🎉 Your WhatsApp session is saved in auth_info_baileys/');
    console.log('You can now run: npm start or npm run send-now\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error connecting to WhatsApp:', err.message);
    process.exit(1);
  }
})();
