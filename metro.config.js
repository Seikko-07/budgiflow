// The browser preview (npm run preview) can't use the phone's database, microphone
// or Deepgram, so on web only we swap those three files for the stand-ins in
// preview/. Phone and APK builds always use the real files in src/.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const STAND_INS = {
  db: /\/database\/db$/,
  recorder: /\/services\/recorder$/,
  aiService: /\/services\/aiService$/,
};

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web') {
    for (const [file, pattern] of Object.entries(STAND_INS)) {
      if (pattern.test(moduleName)) {
        return { type: 'sourceFile', filePath: path.join(__dirname, 'preview', `${file}.ts`) };
      }
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
