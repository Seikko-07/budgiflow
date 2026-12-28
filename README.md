# BudgiFlow

A budgeting app for university students in Ghana. It answers one question first:
**how much can I safely spend today?** You can also ask Ceddy, a voice assistant
that knows your budget, and hear the answer.

Built with React Native, Expo and TypeScript.

![BudgiFlow: login, home, chat with Ceddy, voice conversation and adding income](docs/screens.png)

## What it does

- **Safe to spend:** divides what you have left by the days until your next allowance.
- **Ceddy, the assistant:** talk or type. Ceddy listens, notices when you stop
  talking, answers aloud, then listens again.
- **Allowance tracking:** when you add income, the app asks if it is your allowance
  and works out the next date for you.
- **Spending by category** and a full history grouped by day.
- **Works offline**, apart from the assistant. Your records stay in a database on your phone.

## How it works

| Part | Built with |
| --- | --- |
| App | Expo SDK 54, React Native 0.81, TypeScript |
| Storage | SQLite on the device (`expo-sqlite`) |
| Navigation | React Navigation 7 |
| Speech to text | Deepgram Nova-3 |
| Assistant | Deepgram Voice Agent API with GPT-4o mini, over a WebSocket |
| Text to speech | Deepgram Aura-2, with the phone's own voice as a backup |

Some details worth a look:

- **Fast answers** ([`aiService.ts`](src/services/aiService.ts)): the app connects while
  you are still typing or talking, and shows and speaks each sentence as it arrives.
- **Knowing when you stop talking** ([`silenceDetector.ts`](src/logic/silenceDetector.ts)):
  it measures the background noise, so it also works in a noisy room.
- **Allowance dates** ([`allowance.ts`](src/logic/allowance.ts)): handles late and early
  payments and months of different lengths.
- **Ceddy** ([`Ceddy.tsx`](src/components/Ceddy.tsx)): drawn and animated in code, with no image files.

### Safe to spend

```
safe to spend today = (total income - total expenses) / days until the next allowance
```

If nothing is left, it shows 0 and says so. If the allowance date has passed, it shows
the whole balance and asks for a new date.

## Try it in your browser

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install
npm run preview
```

This opens the app with sample data and a simulated assistant, so it needs no API key.
The passcode is **1234**. Changes you save appear straight away.

Run the tests with `npm test` (Node.js 22.18 or newer).

## Run it on Android

The assistant needs a [Deepgram](https://console.deepgram.com/) API key. To build an APK
with your own free Expo account:

1. In `app.config.js`, remove the `eas: { projectId: ... }` part, then run
   `npx eas-cli init` and add the project ID it gives you.
2. Save your key and check it, then build:

```bash
npx eas-cli env:set preview          # name: EXPO_PUBLIC_DEEPGRAM_API_KEY
npx eas-cli env:exec preview "node check-key.js"
npx eas-cli build -p android -e preview
```

The key ends up inside the APK, so share the APK only with people you trust. A public
release would need a small server to hold the key.

For local development, copy `.env.example` to `.env` and put the key there.

## Privacy

Your records are stored only on your device. Each question to the assistant sends
Deepgram:

- your question (as audio when you use voice),
- total income, total expenses, balance, top category, Safe-to-Spend value and
  days until next income,
- your name and profile answers, and up to 25 recent transactions with notes,
- the last few messages of the conversation.

## Project structure

```
src/
├── screens/      # Home, History, Ceddy (chat), Add, Settings, login and sign-up
├── components/   # Ceddy, the voice screen, shared rows
├── hooks/        # The voice conversation: listen, answer, speak, repeat
├── logic/        # Safe to spend, allowance dates, silence detection
├── services/     # Deepgram and the microphone
├── database/     # SQLite tables and queries
└── styles/       # Colours, fonts and shared styles
preview/          # Sample data and simulated assistant for the browser preview
tests/            # Tests for the date and silence logic
```

---

*Final-year university project. Ceddy is not a licensed financial advisor.*
