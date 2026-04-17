import { NexVector } from "./NexVector.ts";

// 1. Tumhara raw message array (jisme 30-40 lamba messages hain)
const rawMessages = [
    { role: "system", content: "You are an AI..." },
    { role: "user", content: "Here is a massive 20,000 word code file..." },
    // ... 20 more messages
];

// 2. Set your maximum token budget (e.g., 10,000 tokens for context)
const maxContextTokens = 10000;

// 3. Optimize instantly!
const optimizedMessages = NexVector.optimize(rawMessages, maxContextTokens, {
    safeZoneCount: 6, // Keep last 6 messages completely untouched
    headTailKeepLength: 150 // Keep 150 chars from start & end during compression
});

// Ab 'optimizedMessages' seedha Sarvam, OpenAI, ya Nvidia API ko bhej do!
