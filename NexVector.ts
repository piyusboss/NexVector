/**
 * @library NexVector
 * @version 1.0.2
 * @description Pure Mathematics Context Optimizer & Token Compressor for LLMs.
 * @author Piyush (Nexari AI)
 * @license MIT
 */

export interface ContextOptions {
    safeZoneCount?: number;      // Number of recent messages to keep 100% intact (Default: 6)
    charsPerToken?: number;      // Mathematical estimation of 1 token (Default: 4)
    headTailKeepLength?: number; // How many chars to keep at start and end during compression (Default: 150)
}

// 🛡️ STRICT INTERFACE: Removed [key: string]: any to block random data
export interface ChatMessage {
    role: string;
    content: string;
    name?: string; // Standard LLM field, allowed for system/function roles
}

export class NexVector {
    private static DEFAULT_OPTIONS: Required<ContextOptions> = {
        safeZoneCount: 6,
        charsPerToken: 4,
        headTailKeepLength: 150
    };

    /**
     * 🛡️ STRICT VALIDATOR: Ensures only pure conversation text passes.
     * Blocks attachments, tool calls, sources, or any multimodal objects.
     */
    private static validateMessageStrict(msg: any): void {
        if (!msg || typeof msg !== 'object') {
            throw new Error("NexVector Error: Invalid message format. Expected an object.");
        }
        
        if (typeof msg.role !== 'string' || typeof msg.content !== 'string') {
            throw new Error(`NexVector Error: Message must strictly contain string 'role' and 'content'. Found: ${JSON.stringify(msg)}`);
        }
        
        // Block forbidden keys that indicate multimodal or tool data
        const forbiddenKeys = ['attachments', 'tool_calls', 'tool_call_id', 'sources', 'AI_thought'];
        for (const key of forbiddenKeys) {
            if (key in msg && msg[key] !== null && msg[key] !== undefined) {
                throw new Error(`NexVector Security Block: Message contains forbidden key '${key}'. NexVector only processes pure text conversations. Filter your array before passing it.`);
            }
        }
    }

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
        const warningTemplateSize = 90; // Approx characters added by our warning string
        const minimumCompressibleSize = (keepLength * 2) + warningTemplateSize;

        // 🛡️ Math Fix: Only compress if removing the middle actually saves space
        if (!text || text.length <= minimumCompressibleSize) {
            return text; 
        }

        const head = text.substring(0, keepLength);
        const tail = text.substring(text.length - keepLength);
        const removedCount = text.length - (keepLength * 2);

        return `${head.trim()}\n\n... [NexVector Compressed: ${removedCount} characters removed for token optimization] ...\n\n${tail.trim()}`;
    }

    /**
     * 🚀 MAIN ENGINE: Orchestrates the Sliding Window & Rolling Compression
     * @param messages Full conversation history array (STRICTLY TEXT ONLY)
     * @param maxTokens Maximum token budget for context (e.g., 12000)
     * @param options Configuration for safe zones and compression rules
     */
    public static optimize(messages: any[], maxTokens: number, options?: ContextOptions): ChatMessage[] {
        const config = { ...this.DEFAULT_OPTIONS, ...options };
        
        if (!messages || messages.length === 0) return [];

        // 1. 🛡️ FIREWALL: Validate every message before processing
        messages.forEach(msg => this.validateMessageStrict(msg));

        // 2. Separate System Prompt (Always kept untouched)
        let systemPrompt: ChatMessage | null = null;
        let chatHistory = [...messages] as ChatMessage[];

        if (chatHistory[0]?.role === "system") {
            systemPrompt = chatHistory.shift() as ChatMessage;
        }

        // Calculate initial token budget used by System Prompt
        let currentTokens = systemPrompt ? this.estimateTokens(systemPrompt.content, config.charsPerToken) : 0;

        // 3. Extract the "Safe Zone" (Most recent messages that dictate current flow)
        const safeZoneMessages: ChatMessage[] = [];
        const safeZoneLimit = Math.min(config.safeZoneCount, chatHistory.length);
        
        for (let i = 0; i < safeZoneLimit; i++) {
            const msg = chatHistory.pop() as ChatMessage;
            safeZoneMessages.unshift(msg); // Add to front of safe zone
            currentTokens += this.estimateTokens(msg.content, config.charsPerToken);
        }

        // 4. Process remaining middle/old messages (Greedy Token Filler + Compression)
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

        // 5. Reconstruct the final highly-optimized array
        const finalPayload: ChatMessage[] = [];
        if (systemPrompt) finalPayload.push(systemPrompt);
        finalPayload.push(...optimizedOldMessages);
        finalPayload.push(...safeZoneMessages);

        return finalPayload;
    }
}
