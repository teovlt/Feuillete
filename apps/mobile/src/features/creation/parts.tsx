import { type ReactNode, useState } from "react";
import { Image, Pressable, View } from "react-native";

import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { Loader } from "@/components/Loader";
import { BottomSheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { useTheme } from "@/theme";

import { type PhotoState, WIZARD_STEPS, type WizardStep } from "./form";
import { type PickedPhoto, pickPhoto, type PhotoSource } from "./media";
import { type SyncState } from "./useRecipeEditor";

/**
 * Progression du parcours (maquette « Créer » de la DA) : pastilles numérotées Infos · Ingrédients · Étapes,
 * l'étape courante en tomate. Chaque pastille ramène à son écran ; une étape avec une erreur est signalée.
 */
export function WizardProgress({
  step,
  onSelect,
  withErrors,
}: {
  step: WizardStep;
  onSelect: (step: WizardStep) => void;
  withErrors: WizardStep[];
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" className="flex-row gap-1.5">
      {WIZARD_STEPS.slice(0, 3).map((label, i) => {
        const index = i as WizardStep;
        const current = index === step;
        const done = index < step;
        const error = withErrors.includes(index);
        return (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={`Étape ${i + 1} sur 3 : ${label}${error ? ", à corriger" : ""}`}
            accessibilityState={{ selected: current }}
            onPress={() => onSelect(index)}
            className="min-h-12 flex-1 flex-row items-center gap-1.5"
          >
            <View
              className={`h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] ${
                error ? "border-tomato bg-card" : current ? "border-ink bg-tomato" : done ? "border-ink bg-ink" : "border-ink bg-card"
              }`}
            >
              {error ? (
                <Icon name="alert" size={14} color={colors.tomato} />
              ) : done ? (
                <Icon name="check" size={12} strokeWidth={3} color={colors.paper} />
              ) : (
                <Text variant="caption" tone={current ? "onTomato" : "ink"} className="font-semibold" maxFontSizeMultiplier={1.2}>
                  {i + 1}
                </Text>
              )}
            </View>
            <Text variant="bodySmall" className={current ? "font-semibold" : ""} numberOfLines={1} style={{ flexShrink: 1 }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** État de l'enregistrement, discret sous la barre du haut et annoncé au lecteur d'écran. */
export function SaveStatus({ sync, savedLocally, published }: { sync: SyncState; savedLocally: boolean; published: boolean }) {
  const { colors } = useTheme();
  let icon: IconName | null = null;
  let text: string | null = null;
  let tone: "soft" | "tomato" | "basil" = "soft";
  if (published) {
    if (savedLocally) {
      icon = "check";
      text = "Modifications gardées sur ton téléphone, pas encore en ligne.";
    }
  } else if (sync.kind === "saving") {
    text = "Enregistrement…";
  } else if (sync.kind === "synced") {
    icon = "check";
    tone = "basil";
    text = "Brouillon enregistré dans ton carnet.";
  } else if (sync.kind === "offline") {
    icon = "wifioff";
    text = "Hors ligne : brouillon gardé sur ton téléphone, il partira au retour du réseau.";
  } else if (sync.kind === "error") {
    icon = "alert";
    tone = "tomato";
    text = `Brouillon gardé sur ton téléphone. ${sync.message}`;
  } else if (savedLocally) {
    icon = "check";
    text = "Brouillon gardé sur ton téléphone.";
  }
  if (!text) return <View className="min-h-5" />;
  return (
    <View accessibilityLiveRegion="polite" className="min-h-5 flex-row items-center gap-1.5">
      {sync.kind === "saving" ? <Loader size={14} label="Enregistrement" /> : null}
      {icon ? (
        <Icon name={icon} size={14} color={tone === "basil" ? colors.basil : tone === "tomato" ? colors.tomato : colors.inkSoft} />
      ) : null}
      <Text variant="caption" tone={tone} className="flex-1">
        {text}
      </Text>
    </View>
  );
}

/** Message d'erreur d'un groupe de champs (puces, liste), comme sous un champ de texte. */
export function FieldError({ message }: { message?: string | null }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View className="flex-row items-start gap-1.5" accessibilityLiveRegion="polite">
      <Icon name="alert" size={16} color={colors.tomato} />
      <Text variant="bodySmall" tone="tomato" className="flex-1 font-semibold">
        {message}
      </Text>
    </View>
  );
}

/** Titre de section d'un écran du formulaire. */
export function SectionLabel({ children, hint }: { children: string; hint?: string }) {
  return (
    <View className="gap-0.5">
      <Text variant="label" accessibilityRole="header">
        {children}
      </Text>
      {hint ? (
        <Text variant="bodySmall" tone="soft">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** Petit bouton rond (48 dp) : monter, descendre, retirer. L'icône est tournée pour les flèches haut / bas. */
export function SmallIconButton({
  icon,
  label,
  onPress,
  disabled,
  rotate,
  tone = "ink",
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  rotate?: number;
  tone?: "ink" | "tomato";
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className={`h-12 w-12 items-center justify-center rounded-full active:bg-mie ${disabled ? "opacity-30" : ""}`}
    >
      <View style={rotate ? { transform: [{ rotate: `${rotate}deg` }] } : undefined}>
        <Icon name={icon} size={20} color={tone === "tomato" ? colors.tomato : colors.ink} />
      </View>
    </Pressable>
  );
}

/**
 * Vignette d'une photo : aperçu, avancement de l'envoi, erreur avec « Réessayer », bouton pour la retirer.
 */
export function PhotoTile({
  photo,
  label,
  size = 96,
  onRetry,
  onRemove,
}: {
  photo: PhotoState;
  label: string;
  size?: number;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  const uri = photo.uri ?? photo.url;
  const percent = Math.round(photo.progress * 100);
  const state =
    photo.status === "uploading"
      ? `envoi en cours, ${percent} %`
      : photo.status === "error"
        ? `échec de l'envoi : ${photo.error ?? ""}`
        : "envoyée";
  return (
    <View className="gap-1" style={{ width: size }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${label}, ${state}`}
        className={`overflow-hidden rounded-[4px] border-[1.5px] bg-mie ${photo.status === "error" ? "border-tomato" : "border-ink"}`}
        style={{ width: size, height: size }}
      >
        {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%", opacity: photo.status === "done" ? 1 : 0.55 }} /> : null}
        {photo.status === "uploading" ? (
          <View className="absolute inset-x-1.5 bottom-1.5 h-[5px] overflow-hidden rounded-full bg-card">
            <View className="h-full rounded-full bg-tomato" style={{ width: `${Math.max(4, percent)}%` }} />
          </View>
        ) : null}
        {photo.status === "error" ? (
          <View className="absolute inset-0 items-center justify-center">
            <Icon name="alert" size={28} color={colors.tomato} />
          </View>
        ) : null}
      </View>
      {photo.status === "error" ? (
        <>
          <Text variant="caption" tone="tomato" className="font-semibold" numberOfLines={3}>
            {photo.error}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Réessayer l'envoi, ${label}`}
            onPress={onRetry}
            className="min-h-12 justify-center"
          >
            <Text variant="bodySmall" tone="tomato" className="font-semibold underline">
              Réessayer
            </Text>
          </Pressable>
        </>
      ) : null}
      <View className="absolute -right-3 -top-3">
        <SmallIconButton icon="close" label={`Retirer ${label}`} onPress={onRemove} />
      </View>
    </View>
  );
}

/**
 * Choix de la source d'une photo. La feuille explique la permission avant que le système ne la demande
 * (principe produit n° 4) ; un refus est expliqué par un toast.
 */
export function usePhotoPicker(onPicked: (photo: PickedPhoto) => void) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const pick = async (source: PhotoSource) => {
    setOpen(false);
    try {
      const result = await pickPhoto(source);
      if ("photo" in result) onPicked(result.photo);
      else if ("denied" in result)
        toast.show({
          variant: "error",
          message: "Pas d'accès à l'appareil photo",
          detail: "Tu peux l'autoriser dans les réglages du téléphone, ou choisir une photo de ta galerie.",
        });
    } catch {
      toast.show({ variant: "error", message: "Impossible d'ouvrir les photos." });
    }
  };
  const sheet = (
    <BottomSheet visible={open} onClose={() => setOpen(false)} title="Ajouter une photo">
      <Text tone="soft">Même ratée, c&apos;est la vraie ! L&apos;appareil photo ne sert qu&apos;à prendre cette photo.</Text>
      <Button label="Choisir dans ma galerie" icon="plus" variant="secondary" onPress={() => void pick("library")} />
      <Button label="Prendre une photo" icon="camera" variant="secondary" onPress={() => void pick("camera")} />
    </BottomSheet>
  );
  return { open: () => setOpen(true), sheet };
}

/** Bloc à remplir en pointillés (DA §7 : « les zones à remplir sont en pointillés »). */
export function DashedZone({ children, error }: { children: ReactNode; error?: boolean }) {
  return (
    <View
      className={`items-center justify-center gap-1.5 rounded-[8px] border-2 border-dashed px-4 py-5 ${error ? "border-tomato" : "border-ink"}`}
    >
      {children}
    </View>
  );
}
