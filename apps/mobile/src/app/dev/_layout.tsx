import { Redirect, Stack } from "expo-router";

/**
 * Pages réservées au développement (catalogue du design system). En production (__DEV__ faux), toute
 * adresse sous /dev renvoie à l'accueil : le catalogue n'est jamais accessible aux utilisateurs.
 */
export default function DevLayout() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
