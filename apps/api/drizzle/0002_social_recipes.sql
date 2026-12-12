CREATE TABLE "upload" (
	"key" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "ingredient_name_unique";--> statement-breakpoint
DROP INDEX "ingredient_name_trgm_idx";--> statement-breakpoint
DROP INDEX "recipe_title_trgm_idx";--> statement-breakpoint
ALTER TABLE "ingredient" ADD COLUMN "key" text;--> statement-breakpoint
-- Ingrédients déjà présents : clé approchée en SQL (le seed et l'API calculent la clé exacte avec ingredientKey).
UPDATE "ingredient" SET "key" = regexp_replace(lower(unaccent(replace(replace("name", 'œ', 'oe'), 'Œ', 'oe'))), '\s+', ' ', 'g');--> statement-breakpoint
ALTER TABLE "ingredient" ALTER COLUMN "key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "total_minutes" integer GENERATED ALWAYS AS (prep_minutes + cook_minutes) STORED NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "season_months" smallint[] DEFAULT '{}'::smallint[] NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "allergens" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "search_text" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "stampers_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "rating_avg" numeric(3, 2);--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "rating_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "recipe" ADD COLUMN "comment_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "upload" ADD CONSTRAINT "upload_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "upload_user_idx" ON "upload" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_username_trgm_idx" ON "user" USING gin ("username" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "user_name_trgm_idx" ON "user" USING gin (lower("name") gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ingredient_key_unique" ON "ingredient" USING btree ("key");--> statement-breakpoint
CREATE INDEX "ingredient_key_trgm_idx" ON "ingredient" USING gin ("key" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "recipe_search_trgm_idx" ON "recipe" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "recipe_popular_idx" ON "recipe" USING btree ("stampers_count");