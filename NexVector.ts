/**
 * @library NexVector
 * @version 1.0.0
 * @description Pure Mathematics Context Optimizer & Token Compressor for LLMs.
 * @author Piyush (Nexari AI)
 * @license MIT
 */

export interface ContextOptions {
    safeZoneCount?: number;      // Number of recent messages to keep 100% intact (Default: 6)
    charsPerToken?: number;      // Mathematical estimation of 1 token (Default: 4)
    headTailKeepLength?: number; // How many chars to keep at start and end during compression (Default: 150)
}

export interface ChatMessage {
    role: string;
    content: string;
    [key: string]: any; // To support extra fields like tool_calls, attachments, name, etc.
}

export class NexVector {
    private static DEFAULT_OPTIONS: Required<ContextOptions> = {
        safeZoneCount: 6,
        charsPerToken: 4,
        headTailKeepLength: 150
    };

    /**
     * 🧮 Fast Token Estimator (Zero API cost)
     */
    public static estimateTokens(text: string, charsPerToken: number = 4): number {
        if (!text) return 0;
        return Math.ceil(text.length / charsPerToken);
    }

    /**
     * 🗜️ The "Head & Tail" Compression Engine
     * Keeps the intent (start) and conclusion (end), replaces the middle.
     */
    public static compressText(text: string, keepLength: number): string {
        if (!text || text.length <= keepLength * 2) return text;

        const head = text.substring(0, keepLength);
        const tail = text.substring(text.length - keepLength);
        const removedCount = text.length - (keepLength * 2);

        return `${head.trim()}\n\n... [NexVector Compressed: ${removedCount} characters removed for token optimization] ...\n\n${tail.trim()}`;
    }

    /**
     * 🚀 MAIN ENGINE: Orchestrates the Sliding Window & Rolling Compression
     * @param messages Full conversation history array
     * @param maxTokens Maximum token budget for context (e.g., 12000)
     * @param options Configuration for safe zones and compression rules
     */
    public static optimize(messages: ChatMessage[], maxTokens: number, options?: ContextOptions): ChatMessage[] {
        const config = { ...this.DEFAULT_OPTIONS, ...options };
        
        if (!messages || messages.length === 0) return [];

        // 1. Separate System Prompt (Always kept untouched)
        let systemPrompt: ChatMessage | null = null;
        let chatHistory = [...messages];

        if (chatHistory[0]?.role === "system") {
            systemPrompt = chatHistory.shift() as ChatMessage;
        }

        // Calculate initial token budget used by System Prompt
        let currentTokens = systemPrompt ? this.estimateTokens(systemPrompt.content, config.charsPerToken) : 0;

        // 2. Extract the "Safe Zone" (Most recent messages that dictate current flow)
        const safeZoneMessages: ChatMessage[] = [];
        const safeZoneLimit = Math.min(config.safeZoneCount, chatHistory.length);
        
        for (let i = 0; i < safeZoneLimit; i++) {
            const msg = chatHistory.pop() as ChatMessage;
            safeZoneMessages.unshift(msg); // Add to front of safe zone
            currentTokens += this.estimateTokens(msg.content, config.charsPerToken);
        }

        // 3. Process remaining middle/old messages (Greedy Token Filler + Compression)
        const optimizedOldMessages: ChatMessage[] = [];
        
        // Loop from newest to oldest among the remaining messages
        while (chatHistory.length > 0) {
            const msg = chatHistory.pop() as ChatMessage; // Taking from the end of remaining
            const msgTokens = this.estimateTokens(msg.content, config.charsPerToken);

            if (currentTokens + msgTokens <= maxTokens) {
                // It fits perfectly! Add it fully intact.
                optimizedOldMessages.unshift(msg);
                currentTokens += msgTokens;
            } else {
                // Token limit reached! Apply "Blind Compression"
                // Clone the message to avoid mutating the original array
                const compressedMsg = { ...msg };
                
                // Compress content
                compressedMsg.content = this.compressText(compressedMsg.content, config.headTailKeepLength);
                
                // We add the compressed message. (Its token size is now extremely small, so we just add it)
                optimizedOldMessages.unshift(compressedMsg);
                currentTokens += this.estimateTokens(compressedMsg.content, config.charsPerToken);
            }
        }

        // 4. Reconstruct the final highly-optimized array
        const finalPayload: ChatMessage[] = [];
        if (systemPrompt) finalPayload.push(systemPrompt);
        finalPayload.push(...optimizedOldMessages);
        finalPayload.push(...safeZoneMessages);

        return finalPayload;
    }
}
