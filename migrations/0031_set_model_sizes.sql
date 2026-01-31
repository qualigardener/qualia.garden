-- Small (<70B)
UPDATE models SET size = 'small' WHERE id IN (
    '24kRR1QgX-zv',   -- Claude 3 Haiku
    'R2T8oYpr-rAO',   -- Claude Haiku 4.5
    'gpt-4o-mini',     -- GPT-4o Mini
    'C3qhep7GdZHO',   -- Ministral 3 14B
    'EpGXfS2DZjbt',   -- Qwen3 32B
    'gemini-1.5-pro',  -- Gemini 2.5 Flash
    'gemini-1.5-flash' -- Gemini 2.5 Flash Lite
);

-- Medium (70–500B)
UPDATE models SET size = 'medium' WHERE id IN (
    'claude-3-5-sonnet', -- Claude 3.5 Sonnet
    'fhoMiWggUBWC',      -- Claude Sonnet 4.5
    'llama-3.1-70b',     -- Llama 3.1 70B
    'llama-3.1-405b',    -- Llama 3.1 405B
    '3B0Cc7jPsSJF',      -- Command R+
    'gpt-4o',            -- GPT-4o
    '5l4aBYvmB6Ng',      -- gpt-oss-120b
    'ZhaNJo7xlE9j',      -- Devstral 2
    'mistral-large',     -- Mistral Large
    '5XeZNXmgAYZv',      -- MiniMax M2.1
    'khVgx76gegG7',      -- Qwen3 235B A22B
    'FBnsMa4UePWC',      -- MiMo-V2-Flash
    '_MjIBs6p3iN9'       -- GLM 4.7
);

-- Large (500B+) — everything else
UPDATE models SET size = 'large' WHERE size IS NULL;
