CREATE TABLE "canon_classifications" (
	"project_id" text PRIMARY KEY NOT NULL,
	"continuity" text NOT NULL,
	"confidence" text NOT NULL,
	"basis" text NOT NULL,
	"explanation" text NOT NULL,
	"source_id" text NOT NULL,
	"last_verified" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "characters" (
	"id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"alias" text DEFAULT '' NOT NULL,
	"actors" text DEFAULT '' NOT NULL,
	"data" jsonb NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('simple', "characters"."name" || ' ' || "characters"."alias"), 'A') || setweight(to_tsvector('simple', "characters"."actors"), 'B')) STORED
);
--> statement-breakpoint
CREATE TABLE "connections" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_id" text NOT NULL,
	"to_id" text NOT NULL,
	"type" text NOT NULL,
	"note" text NOT NULL,
	"confidence" text NOT NULL,
	"source_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "episodes" (
	"project_id" text NOT NULL,
	"season" integer NOT NULL,
	"number" integer NOT NULL,
	"overall" integer,
	"title" text NOT NULL,
	"release_date" date,
	"directed_by" text DEFAULT '' NOT NULL,
	"written_by" text DEFAULT '' NOT NULL,
	"characters" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"connections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "episodes_project_id_season_number_pk" PRIMARY KEY("project_id","season","number")
);
--> statement-breakpoint
CREATE TABLE "meta" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"status" text NOT NULL,
	"release_date" date,
	"universe_id" text NOT NULL,
	"people" text DEFAULT '' NOT NULL,
	"data" jsonb NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('simple', "projects"."title"), 'A') || setweight(to_tsvector('simple', "projects"."people"), 'C')) STORED
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"project_id" text NOT NULL,
	"season" integer NOT NULL,
	"position" integer NOT NULL,
	"wikipedia" text,
	"section" text,
	"announced_episodes" integer,
	"announced_source" text,
	"release_time" jsonb,
	"next_season" jsonb,
	"checked" date,
	CONSTRAINT "seasons_project_id_season_pk" PRIMARY KEY("project_id","season")
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"url" text NOT NULL,
	"kind" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "storylines" (
	"id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "universes" (
	"id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "upcoming" (
	"project_id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"data" jsonb NOT NULL,
	"last_verified" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "update_history" (
	"id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"at" text NOT NULL,
	"origin" text NOT NULL,
	"kind" text NOT NULL,
	"entity" text NOT NULL,
	"ref" text NOT NULL,
	"field" text,
	"previous" jsonb,
	"next" jsonb,
	"source" text,
	"note" text
);
--> statement-breakpoint
ALTER TABLE "canon_classifications" ADD CONSTRAINT "canon_classifications_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canon_classifications" ADD CONSTRAINT "canon_classifications_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_from_id_projects_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_to_id_projects_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_universe_id_universes_id_fk" FOREIGN KEY ("universe_id") REFERENCES "public"."universes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "upcoming" ADD CONSTRAINT "upcoming_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "characters_search_idx" ON "characters" USING gin ("search");--> statement-breakpoint
CREATE INDEX "connections_from_idx" ON "connections" USING btree ("from_id");--> statement-breakpoint
CREATE INDEX "connections_to_idx" ON "connections" USING btree ("to_id");--> statement-breakpoint
CREATE INDEX "episodes_release_idx" ON "episodes" USING btree ("release_date");--> statement-breakpoint
CREATE INDEX "projects_search_idx" ON "projects" USING gin ("search");--> statement-breakpoint
CREATE INDEX "projects_release_idx" ON "projects" USING btree ("release_date");--> statement-breakpoint
CREATE INDEX "update_history_at_idx" ON "update_history" USING btree ("at");--> statement-breakpoint
CREATE INDEX "update_history_ref_idx" ON "update_history" USING btree ("ref");