import * as fs from 'fs';
import * as path from 'path';
import { StatsCache } from './types';
import { getClaudeDir } from './utils';

/** Read and parse ~/.claude/stats-cache.json */
export async function readStatsCache(): Promise<StatsCache | null> {
  const filePath = path.join(getClaudeDir(), 'stats-cache.json');
  try {
    const content = await fs.promises.readFile(filePath, 'utf-8');
    return JSON.parse(content) as StatsCache;
  } catch {
    return null;
  }
}

/** Get today's activity from stats cache */
export function getTodayActivity(stats: StatsCache): { messageCount: number; sessionCount: number; toolCallCount: number } | null {
  const today = new Date().toISOString().slice(0, 10);
  return stats.dailyActivity.find(d => d.date === today) ?? null;
}

/** Get today's token usage by model */
export function getTodayTokens(stats: StatsCache): Record<string, number> | null {
  const today = new Date().toISOString().slice(0, 10);
  const entry = stats.dailyModelTokens.find(d => d.date === today);
  return entry?.tokensByModel ?? null;
}
