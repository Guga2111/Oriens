-- V24: Book authors and source page on the shared catalog snapshot (Oriens #228). Strictly additive.
-- Authors keep the source's order; other sources leave the list empty.
ALTER TABLE media_item ADD COLUMN authors jsonb NOT NULL DEFAULT '[]'::jsonb;
-- The item's page at its source (the Google Books page of a book), HTTPS on an allowed host only.
ALTER TABLE media_item ADD COLUMN source_url varchar(2048);
