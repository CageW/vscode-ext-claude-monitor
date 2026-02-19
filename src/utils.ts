import * as os from 'os';
import * as path from 'path';

/** Get the ~/.claude/ directory path */
export function getClaudeDir(): string {
  return path.join(os.homedir(), '.claude');
}

/**
 * Encode a workspace path to Claude's project directory name.
 * /Users/foo/bar → -Users-foo-bar
 */
export function encodeWorkspacePath(workspacePath: string): string {
  return workspacePath.replace(/[/\\]/g, '-');
}

/** Format token count: 1234 → "1.2K", 1234567 → "1.2M" */
export function formatTokenCount(n: number): string {
  if (n >= 1_000_000) { return `${(n / 1_000_000).toFixed(1)}M`; }
  if (n >= 1_000) { return `${(n / 1_000).toFixed(1)}K`; }
  return String(n);
}

/** Format duration in ms to human-readable string */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

/** Format a model name for display: claude-opus-4-6 → Claude Opus 4.6 */
export function formatModelName(model: string): string {
  return model
    .replace(/^claude-/, '')
    .replace(/-(\d+)$/, ' $1')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/** Get context window size for a model. Returns token count. */
export function getModelContextWindowSize(model: string): number {
  const m = model.toLowerCase();
  // 1M context models
  if (m.includes('opus-4-6') || m.includes('opus-4-5')) { return 1_000_000; }
  // Sonnet models
  if (m.includes('sonnet')) { return 200_000; }
  // Haiku models
  if (m.includes('haiku')) { return 200_000; }
  // Default fallback
  return 200_000;
}
