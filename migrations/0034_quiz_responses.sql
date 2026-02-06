-- Quiz response data collection
CREATE TABLE quiz_responses (
    id TEXT PRIMARY KEY,
    respondent_type TEXT NOT NULL CHECK (respondent_type IN ('human', 'ai')),
    score REAL NOT NULL,
    score_label TEXT NOT NULL,
    answers TEXT NOT NULL,          -- JSON array of {questionId, answer, category}
    category_scores TEXT NOT NULL,  -- JSON array of {category, score, questionCount}
    model_matches TEXT NOT NULL,    -- JSON array of {modelId, modelName, modelFamily, agreementRate}
    question_count INTEGER NOT NULL,
    -- Human demographics (nullable)
    continent TEXT,
    age_group TEXT,
    gender TEXT,
    education_level TEXT,
    -- AI demographics (nullable)
    ai_model_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_quiz_responses_respondent_type ON quiz_responses(respondent_type);
CREATE INDEX idx_quiz_responses_created_at ON quiz_responses(created_at);
