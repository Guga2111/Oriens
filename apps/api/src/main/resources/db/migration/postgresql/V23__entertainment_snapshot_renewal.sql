-- V23: Entertainment snapshot renewal (Oriens #225). Strictly additive.
-- A series the source still produces expects more episodes: it awaits release and never completes by itself.
ALTER TABLE media_item ADD COLUMN in_production boolean NOT NULL DEFAULT false;
-- The weekly renewal looks up snapshots older than 150 days.
CREATE INDEX idx_media_item_fetched_at ON media_item(fetched_at);
