-- Extensions nécessaires à la recherche floue (« Dans mon frigo », recherche de recettes) et aux accents.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS unaccent;
