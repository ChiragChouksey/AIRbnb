ALTER TABLE "profiles" ADD COLUMN "onboarding_completed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "onboarding_choice" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "active_mode" text DEFAULT 'driver' NOT NULL;
