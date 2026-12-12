import { type Comment, LIMITS } from "@feuillete/shared";
import { useLocalSearchParams } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, type TextInput, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { TextField } from "@/components/Field";
import { listContentStyle, Screen } from "@/components/Screen";
import { Dialog } from "@/components/Sheet";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListFooter, LoadError } from "@/features/discover/parts";
import { flatPages } from "@/features/discover/queries";
import { goBack } from "@/features/recipe/parts";
import { useAddComment, useComments, useDeleteComment, useRecipe } from "@/features/recipe/queries";
import { ReportSheet } from "@/features/recipe/sheets";
import { errorMessage, isOfflineError, serverFieldError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { relativeTime } from "@/lib/format";

type Reply = Comment["replies"][number];

function CommentItem({
  comment,
  isReply,
  mine,
  onReply,
  onDelete,
  onReport,
  highlighted,
}: {
  comment: Comment | Reply;
  isReply?: boolean;
  /** Le commentaire ouvert depuis une notification : sur fond carte, marqué « nouveau ». */
  highlighted?: boolean;
  mine: boolean;
  onReply?: () => void;
  onDelete: () => void;
  onReport: () => void;
}) {
  return (
    <View
      testID={highlighted ? "comment-highlighted" : undefined}
      className={`flex-row gap-3 py-2 ${isReply ? "pl-11" : ""} ${highlighted ? "rounded-card bg-card pr-2" : ""}`}
    >
      <Avatar user={comment.author} size={isReply ? 28 : 36} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row flex-wrap items-center gap-x-2">
          <Text variant="bodySmall" className="font-semibold">
            {comment.author.name}
          </Text>
          <Text variant="caption" tone="soft">
            {relativeTime(comment.createdAt)}
            {comment.edited ? " · modifié" : ""}
          </Text>
          {highlighted ? (
            <Text variant="caption" tone="tomato" className="font-semibold">
              nouveau
            </Text>
          ) : null}
        </View>
        <Text>{comment.body}</Text>
        <View className="flex-row gap-4">
          {onReply ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Répondre à ${comment.author.name}`}
              onPress={onReply}
              className="min-h-11 justify-center"
            >
              <Text variant="bodySmall" tone="tomato" className="font-semibold">
                Répondre
              </Text>
            </Pressable>
          ) : null}
          {comment.canDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Supprimer le commentaire"
              onPress={onDelete}
              className="min-h-11 justify-center"
            >
              <Text variant="bodySmall" tone="soft">
                Supprimer
              </Text>
            </Pressable>
          ) : null}
          {!mine ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Signaler le commentaire de ${comment.author.name}`}
              onPress={onReport}
              className="min-h-11 justify-center"
            >
              <Text variant="bodySmall" tone="soft">
                Signaler
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/**
 * Commentaires d'une recette (docs/SPEC.md, écran 19) : un niveau de réponse, suppression par son auteur ou
 * l'auteur de la recette, signalement des autres. La visibilité est vérifiée par le serveur.
 */
export default function CommentsScreen() {
  // `commentId` : ouvert depuis une notification de commentaire ou de réponse (lot 7).
  const { id = "", commentId } = useLocalSearchParams<{ id: string; commentId?: string }>();
  const { data: session } = useSession();
  const me = session?.user.id;
  const recipe = useRecipe(id);
  const comments = useComments(id);
  const add = useAddComment(id);
  const remove = useDeleteComment(id);
  const toast = useToast();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);

  const items = flatPages(comments.data);

  function send() {
    const text = body.trim();
    if (!text) return;
    add.mutate(
      { body: text, parentId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setBody("");
          setReplyTo(null);
        },
      },
    );
  }

  const sendError = add.isError
    ? (serverFieldError(add.error, "body") ??
      (isOfflineError(add.error) ? "Pas de réseau : ton commentaire n'est pas parti." : errorMessage(add.error)))
    : undefined;

  const composer = (
    <View className="gap-1">
      {replyTo ? <Chip label={`Réponse à ${replyTo.author.name}`} onRemove={() => setReplyTo(null)} /> : null}
      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <TextField
            ref={input}
            accessibilityLabel={replyTo ? `Ta réponse à ${replyTo.author.name}` : "Ton commentaire"}
            placeholder={replyTo ? "Ta réponse…" : "Un mot pour l'auteur…"}
            value={body}
            onChangeText={setBody}
            maxLength={LIMITS.commentMax}
            multiline
            error={sendError}
          />
        </View>
        <IconButton icon="forward" label="Envoyer" variant="ink" onPress={send} disabled={!body.trim() || add.isPending} />
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen list section="recettes" header={<TopBar title="Commentaires" onLeft={goBack} />} footer={composer}>
        {comments.isPending ? (
          <View style={listContentStyle}>
            <SkeletonGroup label="Chargement des commentaires">
              <Skeleton height={48} />
              <Skeleton height={48} />
            </SkeletonGroup>
          </View>
        ) : comments.isError && !comments.data ? (
          <View style={listContentStyle}>
            <LoadError error={comments.error} onRetry={() => void comments.refetch()} title="Impossible de charger les commentaires" />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ ...listContentStyle, gap: 0, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            onEndReached={() => {
              if (comments.hasNextPage && !comments.isFetchingNextPage) void comments.fetchNextPage();
            }}
            ListHeaderComponent={
              recipe.data ? (
                <Text variant="bodySmall" tone="soft" className="pb-2" numberOfLines={1}>
                  {recipe.data.title}
                </Text>
              ) : undefined
            }
            ListEmptyComponent={
              <EmptyState
                kind="empty"
                title="Pas encore de commentaire"
                note="un petit mot fait toujours plaisir"
                actionLabel="Écrire un commentaire"
                onAction={() => input.current?.focus()}
              />
            }
            ListFooterComponent={
              <ListFooter
                loading={comments.isFetchingNextPage}
                failed={comments.isFetchNextPageError}
                onRetry={() => void comments.fetchNextPage()}
              />
            }
            renderItem={({ item }) => (
              <View className="border-b-[1.5px] border-dashed border-grid">
                <CommentItem
                  comment={item}
                  highlighted={item.id === commentId}
                  mine={item.author.id === me}
                  onReply={() => {
                    setReplyTo(item);
                    input.current?.focus();
                  }}
                  onDelete={() => setDeleting(item.id)}
                  onReport={() => setReporting(item.id)}
                />
                {item.replies.map((r) => (
                  <CommentItem
                    key={r.id}
                    comment={r}
                    isReply
                    highlighted={r.id === commentId}
                    mine={r.author.id === me}
                    onReply={() => {
                      setReplyTo(item);
                      input.current?.focus();
                    }}
                    onDelete={() => setDeleting(r.id)}
                    onReport={() => setReporting(r.id)}
                  />
                ))}
              </View>
            )}
          />
        )}
      </Screen>
      <Dialog
        visible={deleting !== null}
        title="Supprimer ce commentaire ?"
        message="Ses réponses seront supprimées aussi."
        confirmLabel="Supprimer"
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(deleting!, {
            onSuccess: () => {
              setDeleting(null);
              toast.show({ message: "Commentaire supprimé" });
            },
            onError: (e) => {
              setDeleting(null);
              toast.show({ message: errorMessage(e), variant: "error" });
            },
          })
        }
        onCancel={() => setDeleting(null)}
      />
      <ReportSheet
        target={reporting ? { targetType: "comment", targetId: reporting } : null}
        visible={reporting !== null}
        onClose={() => setReporting(null)}
      />
    </KeyboardAvoidingView>
  );
}
