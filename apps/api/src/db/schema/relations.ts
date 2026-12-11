import { relations } from "drizzle-orm";

import { comment, ingredient, notebook, notebookRecipe, profile, recipe, recipeIngredient, recipePhoto, recipeStep, stamp } from "./app";
import { user } from "./auth";

export const userRelations = relations(user, ({ one, many }) => ({
  profile: one(profile, { fields: [user.id], references: [profile.userId] }),
  recipes: many(recipe),
  stamps: many(stamp),
  notebooks: many(notebook),
}));

export const profileRelations = relations(profile, ({ one }) => ({
  user: one(user, { fields: [profile.userId], references: [user.id] }),
}));

export const recipeRelations = relations(recipe, ({ one, many }) => ({
  author: one(user, { fields: [recipe.authorId], references: [user.id] }),
  photos: many(recipePhoto),
  ingredients: many(recipeIngredient),
  steps: many(recipeStep),
  stamps: many(stamp),
  comments: many(comment),
}));

export const recipePhotoRelations = relations(recipePhoto, ({ one }) => ({
  recipe: one(recipe, { fields: [recipePhoto.recipeId], references: [recipe.id] }),
}));

export const recipeIngredientRelations = relations(recipeIngredient, ({ one }) => ({
  recipe: one(recipe, { fields: [recipeIngredient.recipeId], references: [recipe.id] }),
  ingredient: one(ingredient, { fields: [recipeIngredient.ingredientId], references: [ingredient.id] }),
}));

export const recipeStepRelations = relations(recipeStep, ({ one }) => ({
  recipe: one(recipe, { fields: [recipeStep.recipeId], references: [recipe.id] }),
}));

export const stampRelations = relations(stamp, ({ one }) => ({
  recipe: one(recipe, { fields: [stamp.recipeId], references: [recipe.id] }),
  user: one(user, { fields: [stamp.userId], references: [user.id] }),
}));

export const commentRelations = relations(comment, ({ one }) => ({
  recipe: one(recipe, { fields: [comment.recipeId], references: [recipe.id] }),
  author: one(user, { fields: [comment.authorId], references: [user.id] }),
}));

export const notebookRelations = relations(notebook, ({ one, many }) => ({
  owner: one(user, { fields: [notebook.ownerId], references: [user.id] }),
  recipes: many(notebookRecipe),
}));

export const notebookRecipeRelations = relations(notebookRecipe, ({ one }) => ({
  notebook: one(notebook, { fields: [notebookRecipe.notebookId], references: [notebook.id] }),
  recipe: one(recipe, { fields: [notebookRecipe.recipeId], references: [recipe.id] }),
}));
