ALTER TABLE "rooms"
    ADD COLUMN "ruleset_id" VARCHAR(80) NOT NULL DEFAULT 'mini-v1',
    ADD COLUMN "duration_mode" VARCHAR(16) NOT NULL DEFAULT 'unlimited';

ALTER TABLE "matches"
    ADD COLUMN "duration_mode" VARCHAR(16) NOT NULL DEFAULT 'unlimited',
    ADD COLUMN "gameplay_state" JSONB,
    ADD COLUMN "next_transition_at" TIMESTAMPTZ(6);

CREATE INDEX "matches_status_next_transition_at_idx" ON "matches" ("status", "next_transition_at");

ALTER TABLE "rooms" ADD CONSTRAINT "rooms_duration_mode_check"
    CHECK ("duration_mode" IN ('quick', 'standard', 'unlimited'));
ALTER TABLE "matches" ADD CONSTRAINT "matches_duration_mode_check"
    CHECK ("duration_mode" IN ('quick', 'standard', 'unlimited'));

ALTER TABLE "property_ownerships" DROP CONSTRAINT IF EXISTS "property_ownerships_houses_check";
ALTER TABLE "property_ownerships" DROP CONSTRAINT IF EXISTS "property_ownerships_is_mortgaged_check";
ALTER TABLE "property_ownerships" ADD CONSTRAINT "property_ownerships_houses_check" CHECK ("houses" BETWEEN 0 AND 5);
