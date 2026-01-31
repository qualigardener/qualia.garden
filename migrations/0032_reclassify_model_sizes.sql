-- Reclassify model sizes per Artificial Analysis tiers:
-- Tiny: ≤4B params
-- Small: 4B–40B params
-- Medium: 40B–150B params
-- Large: >150B params (frontier)

-- First, reset all sizes to NULL
UPDATE models SET size = NULL;

-- Small (4–40B)
UPDATE models SET size = 'small' WHERE id IN (
    '24kRR1QgX-zv',   -- Claude 3 Haiku (~20B)
    'R2T8oYpr-rAO',   -- Claude Haiku 4.5 (~20B)
    'gpt-4o-mini',     -- GPT-4o Mini (~8B)
    'C3qhep7GdZHO',   -- Ministral 3 14B (14B)
    'EpGXfS2DZjbt',   -- Qwen3 32B (32B)
    'gemini-1.5-pro',  -- Gemini 2.5 Flash (~5B est.)
    'gemini-1.5-flash' -- Gemini 2.5 Flash Lite (~5B est.)
);

-- Medium (40–150B)
UPDATE models SET size = 'medium' WHERE id IN (
    'llama-3.1-70b',   -- Llama 3.1 70B (70B)
    'qwen-2.5-72b',    -- Qwen3 Max (72B, was Qwen 2.5 72B)
    '3B0Cc7jPsSJF',    -- Command R+ (104B)
    '5l4aBYvmB6Ng',    -- gpt-oss-120b (120B)
    'ZhaNJo7xlE9j',    -- Devstral 2 (123B dense)
    'mistral-large'    -- Mistral Large (~123B)
);

-- Large (>150B / frontier proprietary)
-- Catch-all: everything not yet classified is large
UPDATE models SET size = 'large' WHERE size IS NULL;
