// Checks your Deepgram key without showing it.
//   node check-key.js                                    paste a new key to test it
//   npx eas-cli env:exec preview "node check-key.js"     test the key saved on Expo
const URL_BASE = process.env.DEEPGRAM_URL || 'https://api.deepgram.com';

async function check(key) {
  const clean = key.trim().replace(/^["']|["']$/g, '');
  console.log(`\nThe key has ${key.length} characters.`);
  if (clean !== key) console.log('PROBLEM: it has extra spaces or quotes around it. Save it again without them.');
  if (!/^[\x21-\x7e]+$/.test(clean)) return console.log('PROBLEM: this is not a key. The paste did not work.');
  try {
    const { status } = await fetch(`${URL_BASE}/v1/auth/token`, { headers: { Authorization: `Token ${clean}` } });
    if (status === 200) console.log('GOOD: Deepgram accepts this key.');
    else if (status === 401) console.log('REJECTED: Deepgram does not know this key. Create a new one and copy all of it.');
    else console.log(`Deepgram answered with code ${status}. Send this message to Claude.`);
  } catch (e) {
    console.log('Could not reach Deepgram. Check your internet connection and try again.');
  }
}

const saved = process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY;
if (saved) {
  check(saved);
} else {
  const ask = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  ask.question('Right-click to paste your Deepgram key, then press Enter: ', (key) => {
    ask.close();
    check(key);
  });
}
