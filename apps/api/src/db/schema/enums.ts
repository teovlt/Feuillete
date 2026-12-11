import {
  AISLES,
  DIFFICULTIES,
  DISH_TYPES,
  FOLLOW_STATUSES,
  NOTIFICATION_TYPES,
  RECIPE_STATUSES,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  UNITS,
  VISIBILITIES,
} from "@feuillete/shared";
import { pgEnum } from "drizzle-orm/pg-core";

// Enums Postgres générés depuis les constantes partagées (packages/shared/src/constants.ts).
export const unitEnum = pgEnum("unit", UNITS);
export const aisleEnum = pgEnum("aisle", AISLES);
export const difficultyEnum = pgEnum("difficulty", DIFFICULTIES);
export const visibilityEnum = pgEnum("visibility", VISIBILITIES);
export const recipeStatusEnum = pgEnum("recipe_status", RECIPE_STATUSES);
export const dishTypeEnum = pgEnum("dish_type", DISH_TYPES);
export const followStatusEnum = pgEnum("follow_status", FOLLOW_STATUSES);
export const reportTargetEnum = pgEnum("report_target", REPORT_TARGETS);
export const reportReasonEnum = pgEnum("report_reason", REPORT_REASONS);
export const reportStatusEnum = pgEnum("report_status", REPORT_STATUSES);
export const notificationTypeEnum = pgEnum("notification_type", NOTIFICATION_TYPES);
export const ingredientStatusEnum = pgEnum("ingredient_status", ["approved", "pending"]);
export const platformEnum = pgEnum("platform", ["android", "ios", "web"]);
