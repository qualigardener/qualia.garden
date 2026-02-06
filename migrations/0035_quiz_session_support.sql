-- Make quiz_responses fields nullable to support incremental saving
-- SQLite can't ALTER COLUMN, so recreate the table

CREATE TABLE quiz_responses_new (
    id TEXT PRIMARY KEY,
    respondent_type TEXT CHECK (respondent_type IN ('human', 'ai')),
    score REAL,
    score_label TEXT,
    answers TEXT NOT NULL,
    category_scores TEXT,
    model_matches TEXT,
    question_count INTEGER NOT NULL,
    continent TEXT,
    age_group TEXT,
    gender TEXT,
    education_level TEXT,
    ai_model_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO quiz_responses_new SELECT * FROM quiz_responses;
DROP TABLE quiz_responses;
ALTER TABLE quiz_responses_new RENAME TO quiz_responses;

CREATE INDEX idx_quiz_responses_respondent_type ON quiz_responses(respondent_type);
CREATE INDEX idx_quiz_responses_created_at ON quiz_responses(created_at);
