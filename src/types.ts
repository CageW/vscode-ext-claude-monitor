// JSONL entry token usage
export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

// Base JSONL entry
export interface JournalEntry {
  type: 'user' | 'assistant' | 'file-history-snapshot' | 'progress';
  sessionId?: string;
  version?: string;
  timestamp?: string;
  uuid?: string;
  cwd?: string;
  gitBranch?: string;
}

// Assistant JSONL entry with usage data
export interface AssistantEntry extends JournalEntry {
  type: 'assistant';
  message: {
    id: string;
    model: string;
    role: 'assistant';
    stop_reason: string | null;
    usage: TokenUsage;
  };
}

// User JSONL entry
export interface UserEntry extends JournalEntry {
  type: 'user';
  userType?: string;
  message: {
    role: 'user';
    content: unknown;
  };
}

// Aggregated session data
export interface SessionData {
  sessionId: string;
  model: string;
  version: string;
  startTime: Date;
  lastActivity: Date;
  messageCount: number;
  assistantResponses: number;
  gitBranch: string;
  tokens: {
    totalInput: number;
    totalOutput: number;
    totalCacheCreation: number;
    totalCacheRead: number;
  };
  contextWindow: {
    usedTokens: number;      // last turn's input + cache_read + cache_creation
    maxTokens: number;       // model's context window size
    usedPercentage: number;  // usedTokens / maxTokens * 100
  };
}

// IDE lock file structure
export interface IdeLockFile {
  pid: number;
  workspaceFolders: string[];
  ideName: string;
  transport: string;
  runningInWindows: boolean;
  authToken: string;
}

// Stats cache from ~/.claude/stats-cache.json
export interface StatsCache {
  version: number;
  lastComputedDate: string;
  dailyActivity: Array<{
    date: string;
    messageCount: number;
    sessionCount: number;
    toolCallCount: number;
  }>;
  dailyModelTokens: Array<{
    date: string;
    tokensByModel: Record<string, number>;
  }>;
  modelUsage: Record<string, {
    inputTokens: number;
    outputTokens: number;
    cacheReadInputTokens: number;
    cacheCreationInputTokens: number;
  }>;
  totalSessions: number;
  totalMessages: number;
}
