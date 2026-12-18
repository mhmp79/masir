-- Supplemental migration for exam timing and analysis time.
-- Safe to re-run on existing databases. Never drops columns or data.

ALTER TABLE exams ADD COLUMN IF NOT EXISTS start_min int;
ALTER TABLE exams ADD COLUMN IF NOT EXISTS end_min int;
ALTER TABLE exams ADD COLUMN IF NOT EXISTS analysis_min int NOT NULL DEFAULT 0;
