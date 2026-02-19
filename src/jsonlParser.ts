import * as fs from 'fs';
import { SessionData, AssistantEntry, JournalEntry } from './types';
import { extractSessionId } from './sessionDetector';
import { getModelContextWindowSize } from './utils';

/**
 * Parse a JSONL session file and aggregate session data.
 * Supports incremental parsing via offset parameter.
 */
export class JsonlParser {
  private lastOffset = 0;
  private seenMessageIds = new Set<string>();
  private data: SessionData = this.emptySession('');

  constructor(private filePath: string) {
    this.data.sessionId = extractSessionId(filePath);
  }

  /** Get current aggregated session data */
  getSessionData(): SessionData {
    return { ...this.data, tokens: { ...this.data.tokens }, contextWindow: { ...this.data.contextWindow } };
  }

  /** Reset parser state for a new file */
  reset(filePath: string): void {
    this.filePath = filePath;
    this.lastOffset = 0;
    this.seenMessageIds.clear();
    this.data = this.emptySession(extractSessionId(filePath));
  }

  /** Parse the file (full or incremental) */
  async parse(): Promise<SessionData> {
    try {
      const stat = await fs.promises.stat(this.filePath);
      if (stat.size <= this.lastOffset) {
        return this.getSessionData();
      }

      const buffer = Buffer.alloc(stat.size - this.lastOffset);
      const fd = await fs.promises.open(this.filePath, 'r');
      try {
        await fd.read(buffer, 0, buffer.length, this.lastOffset);
      } finally {
        await fd.close();
      }

      this.lastOffset = stat.size;
      const content = buffer.toString('utf-8');
      const lines = content.split('\n');

      for (const line of lines) {
        if (!line.trim()) { continue; }
        try {
          const entry = JSON.parse(line) as JournalEntry;
          this.processEntry(entry);
        } catch {
          // Skip malformed lines
        }
      }
    } catch {
      // File not accessible
    }
    return this.getSessionData();
  }

  private processEntry(entry: JournalEntry): void {
    if (entry.type === 'user' && (entry as { userType?: string }).userType === 'external') {
      this.data.messageCount++;
      const ts = entry.timestamp ? new Date(entry.timestamp) : null;
      if (ts) {
        if (!this.data.startTime || ts < this.data.startTime) {
          this.data.startTime = ts;
        }
        if (!this.data.lastActivity || ts > this.data.lastActivity) {
          this.data.lastActivity = ts;
        }
      }
      if (entry.gitBranch) { this.data.gitBranch = entry.gitBranch; }
      if (entry.version) { this.data.version = entry.version; }
    }

    if (entry.type === 'assistant') {
      const assistant = entry as AssistantEntry;
      const msg = assistant.message;
      if (!msg?.id || !msg.usage) { return; }

      // Deduplicate by message.id — take the last occurrence (final chunk)
      const isNew = !this.seenMessageIds.has(msg.id);
      this.seenMessageIds.add(msg.id);

      if (isNew) {
        this.data.assistantResponses++;
        this.data.tokens.totalInput += msg.usage.input_tokens ?? 0;
        this.data.tokens.totalOutput += msg.usage.output_tokens ?? 0;
        this.data.tokens.totalCacheCreation += msg.usage.cache_creation_input_tokens ?? 0;
        this.data.tokens.totalCacheRead += msg.usage.cache_read_input_tokens ?? 0;
      }

      if (msg.model) { this.data.model = msg.model; }
      if (entry.version) { this.data.version = entry.version; }

      // Track last turn's context window usage (input + cache = prompt size)
      const turnInput = (msg.usage.input_tokens ?? 0)
        + (msg.usage.cache_read_input_tokens ?? 0)
        + (msg.usage.cache_creation_input_tokens ?? 0);
      if (turnInput > 0) {
        const maxTokens = getModelContextWindowSize(msg.model || this.data.model);
        this.data.contextWindow = {
          usedTokens: turnInput,
          maxTokens,
          usedPercentage: Math.min(100, turnInput / maxTokens * 100),
        };
      }

      const ts = entry.timestamp ? new Date(entry.timestamp) : null;
      if (ts && (!this.data.lastActivity || ts > this.data.lastActivity)) {
        this.data.lastActivity = ts;
      }
    }
  }

  private emptySession(sessionId: string): SessionData {
    return {
      sessionId,
      model: '',
      version: '',
      startTime: new Date(),
      lastActivity: new Date(),
      messageCount: 0,
      assistantResponses: 0,
      gitBranch: '',
      tokens: { totalInput: 0, totalOutput: 0, totalCacheCreation: 0, totalCacheRead: 0 },
      contextWindow: { usedTokens: 0, maxTokens: 200_000, usedPercentage: 0 },
    };
  }
}
