import { LIMITS, type Me, profileUpdateSchema } from "@feuillete/shared";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { TextArea, TextField } from "@/components/Field";
import { ListRow } from "@/components/Rows";
import { Screen } from "@/components/Screen";
import { BottomSheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { pickPhoto, type PhotoSource, preparePhoto } from "@/features/creation/media";
import { UploadError, uploadPhoto } from "@/features/creation/upload";
import { ListSkeleton } from "@/features/discover/parts";
import { useUpdateProfile } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { ApiError, errorMessage, isOfflineError, serverFieldError } from "@/lib/api";
import { fieldErrors } from "@/lib/forms";
import { useMe } from "@/lib/me";

type Field = "name" | "username" | "bio" | "city";
type Errors = Partial<Record<Field | "avatar" | "form", string>>;

/** La photo choisie : en cours d'envoi (aperçu local) ou envoyée (clé à donner à PATCH /v1/me). */
type AvatarDraft =
  | { state: "kept" }
  | { state: "removed" }
  | { state: "uploading"; uri: string; progress: number }
  | { state: "ready"; uri: string; key: string };

/** Modifier le profil (docs/SPEC.md, écran 33) : photo, nom affiché, @pseudo, bio courte (Caveat), ville. */
export default function EditProfile() {
  const me = useMe();
  return (
    <Screen section="carnet" header={<TopBar title="Modifier mon profil" left="close" onLeft={goBack} />}>
      {me.data ? <EditForm me={me.data} /> : <ListSkeleton count={2} variant="list" />}
    </Screen>
  );
}

function EditForm({ me }: { me: Me }) {
  const toast = useToast();
  const update = useUpdateProfile();
  const [values, setValues] = useState<Record<Field, string>>({
    name: me.name,
    username: me.username ?? "",
    bio: me.profile.bio ?? "",
    city: me.profile.city ?? "",
  });
  const [avatar, setAvatar] = useState<AvatarDraft>({ state: "kept" });
  // Arrivée en touchant ma photo sur le profil : le choix de la photo s'ouvre tout de suite.
  const [photoSheet, setPhotoSheet] = useState(useLocalSearchParams<{ photo?: string }>().photo === "1");
  const [errors, setErrors] = useState<Errors>({});

  const set = (field: Field) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  async function choosePhoto(source: PhotoSource) {
    setPhotoSheet(false);
    const picked = await pickPhoto(source);
    if ("denied" in picked) {
      setErrors((e) => ({ ...e, avatar: "Autorise l'appareil photo dans les réglages du téléphone pour prendre une photo." }));
      return;
    }
    if ("canceled" in picked) return;
    const uri = picked.photo.uri;
    setErrors((e) => ({ ...e, avatar: undefined }));
    setAvatar({ state: "uploading", uri, progress: 0 });
    try {
      const file = await preparePhoto(picked.photo);
      const { promise } = uploadPhoto(file, (progress) =>
        setAvatar((a) => (a.state === "uploading" && a.uri === uri ? { ...a, progress } : a)),
      );
      const uploaded = await promise;
      setAvatar((a) => (a.state === "uploading" && a.uri === uri ? { state: "ready", uri, key: uploaded.key } : a));
    } catch (e) {
      setAvatar({ state: "kept" });
      setErrors((prev) => ({ ...prev, avatar: e instanceof UploadError ? e.message : "La photo n'a pas pu être envoyée." }));
    }
  }

  function save() {
    const input = {
      name: values.name,
      username: values.username,
      bio: values.bio.trim() ? values.bio : null,
      city: values.city.trim() ? values.city : null,
      ...(avatar.state === "ready" ? { avatarKey: avatar.key } : avatar.state === "removed" ? { avatarKey: null } : {}),
    };
    const parsed = profileUpdateSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(fieldErrors<Field>(parsed.error));
      return;
    }
    // On n'envoie que ce qui a changé.
    const current = { name: me.name, username: me.username, bio: me.profile.bio, city: me.profile.city };
    const patch = Object.fromEntries(
      Object.entries(parsed.data).filter(([k, v]) => k === "avatarKey" || current[k as keyof typeof current] !== v),
    );
    if (!Object.keys(patch).length) {
      goBack();
      return;
    }
    setErrors({});
    update.mutate(patch, {
      onSuccess: () => {
        toast.show({ message: "Profil enregistré", variant: "success" });
        goBack();
      },
      onError: (e) => {
        if (e instanceof ApiError && e.code === "USERNAME_TAKEN") {
          setErrors({ username: e.message });
          return;
        }
        const byField: Errors = {};
        for (const f of ["name", "username", "bio", "city"] as const) byField[f] = serverFieldError(e, f);
        if (serverFieldError(e, "avatarKey")) byField.avatar = serverFieldError(e, "avatarKey");
        const placed = Object.values(byField).some(Boolean);
        setErrors(placed ? byField : { form: isOfflineError(e) ? "Pas de réseau : réessaie dans un instant." : errorMessage(e) });
      },
    });
  }

  const shownImage = avatar.state === "ready" || avatar.state === "uploading" ? avatar.uri : avatar.state === "removed" ? null : me.image;
  const hasPhoto = Boolean(shownImage);
  const uploading = avatar.state === "uploading";

  return (
    <>
      <View className="items-center gap-2">
        <Avatar user={{ id: me.id, name: values.name || me.name, image: shownImage }} size={96} label="Ma photo de profil" />
        {uploading ? (
          <Text variant="caption" tone="soft" accessibilityLiveRegion="polite">
            Envoi de la photo… {Math.round(avatar.progress * 100)} %
          </Text>
        ) : null}
        <Button
          label={hasPhoto ? "Changer la photo" : "Ajouter une photo"}
          variant="ghost"
          size="sm"
          icon="camera"
          onPress={() => setPhotoSheet(true)}
        />
        {errors.avatar ? (
          <Text variant="bodySmall" tone="tomato" accessibilityRole="alert" className="text-center">
            {errors.avatar}
          </Text>
        ) : null}
      </View>
      <TextField
        label="Nom affiché"
        value={values.name}
        onChangeText={set("name")}
        error={errors.name}
        maxLength={60}
        autoComplete="name"
      />
      <TextField
        label="Pseudo"
        value={values.username}
        onChangeText={set("username")}
        error={errors.username}
        hint="3 à 24 caractères : lettres, chiffres, point ou tiret bas."
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={24}
        left={<Text tone="soft">@</Text>}
      />
      <TextArea
        label="Bio"
        value={values.bio}
        onChangeText={set("bio")}
        error={errors.bio}
        maxLength={LIMITS.bioMax}
        placeholder="Cuisine de saison et gâteaux du dimanche"
        handwritten
      />
      <TextField label="Ville (facultatif)" value={values.city} onChangeText={set("city")} error={errors.city} maxLength={60} />
      {errors.form ? (
        <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
          {errors.form}
        </Text>
      ) : null}
      <Button label="Enregistrer" onPress={save} loading={update.isPending} disabled={uploading} />

      <BottomSheet visible={photoSheet} onClose={() => setPhotoSheet(false)} title="Photo de profil">
        <Text variant="bodySmall" tone="soft">
          Le lieu de prise de vue est retiré de la photo avant l&apos;envoi.
        </Text>
        <ListRow icon="search" label="Choisir dans la galerie" onPress={() => void choosePhoto("library")} />
        <ListRow icon="camera" label="Prendre une photo" onPress={() => void choosePhoto("camera")} last={!hasPhoto} />
        {hasPhoto ? (
          <ListRow
            icon="trash"
            label="Retirer la photo"
            danger
            last
            onPress={() => {
              setPhotoSheet(false);
              setAvatar({ state: "removed" });
            }}
          />
        ) : null}
      </BottomSheet>
    </>
  );
}
