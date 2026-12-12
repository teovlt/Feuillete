import { Redirect } from "expo-router";

import { useMe } from "@/lib/me";

/** Entrée de l'onboarding : le @pseudo d'abord s'il manque (compte créé avec Google), sinon les goûts. */
export default function OnboardingStart() {
  const { data: me } = useMe();
  return <Redirect href={me?.username ? "/tastes" : "/username"} />;
}
