-- V26: Time to beat and stores of a game on the shared catalog snapshot (Oriens #240). Strictly additive.
-- IGDB's average times, in minutes: to the credits without extras, and to 100%. Null when the source has none.
ALTER TABLE media_item ADD COLUMN main_story_minutes integer CHECK (main_story_minutes > 0);
ALTER TABLE media_item ADD COLUMN completion_minutes integer CHECK (completion_minutes > 0);
-- The game's page at each store as [{"store": "STEAM", "url": "https://…"}]: HTTPS, on that store's hosts only.
ALTER TABLE media_item ADD COLUMN stores jsonb NOT NULL DEFAULT '[]'::jsonb;
