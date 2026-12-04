require('dotenv').config();
const { generateAndDeployDailyLetter } = require('./generator');

console.log('====================================================');
console.log('   TESTING ROMANTIC WEBPAGE GENERATOR (GEMINI)      ');
console.log('====================================================');

(async () => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      console.error('❌ Please set GEMINI_API_KEY in whatsapp-scheduler/.env first!');
      process.exit(1);
    }

    const result = await generateAndDeployDailyLetter(new Date());
    console.log('\n🎉 Webpage successfully created!');
    console.log('   File location:', result.filePath);
    console.log('   Live URL:', result.pageUrl);
    console.log('\n📱 WhatsApp Preview Message:');
    console.log('----------------------------------------------------');
    console.log(result.whatsappMessage);
    console.log('----------------------------------------------------');
  } catch (err) {
    console.error('❌ Generator failed:', err);
    process.exit(1);
  }
})();
