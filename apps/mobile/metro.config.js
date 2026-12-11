// Expo configure lui-même Metro pour le monorepo (watchFolders, résolution des paquets de l'espace de travail).
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, { input: "./src/theme/global.css" });
