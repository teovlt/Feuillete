import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 4000;

/**
 * URL de l'API. Ordre de priorité :
 * 1. EXPO_PUBLIC_API_URL (preview, production) ;
 * 2. en dev sur téléphone : l'IP de l'ordinateur qui sert le bundle Metro, port 4000 ;
 * 3. en dev web : localhost.
 */
export function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (Platform.OS === "web") return `http://localhost:${API_PORT}`;
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  return `http://${host ?? "localhost"}:${API_PORT}`;
}

export const API_URL = resolveApiUrl();
