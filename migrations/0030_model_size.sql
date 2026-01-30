-- ABOUTME: Adds size column to models table.
-- ABOUTME: Tracks model parameter count tier (small/medium/large).

ALTER TABLE models ADD COLUMN size TEXT;
