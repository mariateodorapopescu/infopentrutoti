CREATE TABLE "content_seed" (
	"slug" varchar(80) PRIMARY KEY NOT NULL,
	"seeded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "articles" DROP CONSTRAINT "articles_category";--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "subject" varchar(20);--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_subject" CHECK (("articles"."category" = 'facultate') = ("articles"."subject" is not null));--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_category" CHECK ("articles"."category" in ('diverse', 'tic', 'lectii', 'probleme', 'facultate'));--> statement-breakpoint
-- Într-o bază care avea deja articolele inițiale, le marcăm ca importate, ca un articol
-- șters între timp din /admin să nu reapară. Într-o bază nouă (goală) nu se întâmplă nimic.
INSERT INTO "content_seed" ("slug") SELECT v.slug FROM (VALUES ('algoritm-cifre'),('android-vs-ios'),('cydia-si-jailbreak'),('echivalenta-structurilor'),('fisiere-cpp'),('functii-matematice-cpp'),('imagine-log-on'),('instalare-windows-10'),('instalare-windows-7'),('instructiuni-repetitive'),('notiuni-algoritm'),('primele-n-valori'),('programe-si-functionalitati'),('recuperare-date'),('reprezentarea-algoritmilor'),('schimbare-extensii'),('usb-3-1')) AS v(slug) WHERE EXISTS (SELECT 1 FROM "articles");
