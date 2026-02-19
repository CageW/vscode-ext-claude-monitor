import * as fs from 'fs';
import * as path from 'path';
import { getClaudeDir, encodeWorkspacePath } from './utils';

/**
 * Find the most recent JSONL session file for a given workspace path.
 * Returns the file path or null if no session found.
 */
export async function findActiveSession(workspacePath: string): Promise<string | null> {
  const sessions = await listSessions(workspacePath);
  return sessions.length > 0 ? sessions[0].path : null;
}

export interface SessionFileInfo {
  path: string;
  sessionId: string;
  mtime: Date;
  size: number;
}

/**
 * List all sessions for a workspace, sorted by modification time (newest first).
 */
export async function listSessions(workspacePath: string): Promise<SessionFileInfo[]> {
  const encoded = encodeWorkspacePath(workspacePath);
  const projectDir = path.join(getClaudeDir(), 'projects', encoded);

  try {
    const entries = await fs.promises.readdir(projectDir);
    const jsonlFiles = entries.filter(f => f.endsWith('.jsonl'));

    if (jsonlFiles.length === 0) {
      return [];
    }

    const withStats = await Promise.all(
      jsonlFiles.map(async f => {
        const fullPath = path.join(projectDir, f);
        const stat = await fs.promises.stat(fullPath);
        return {
          path: fullPath,
          sessionId: path.basename(f, '.jsonl'),
          mtime: stat.mtime,
          size: stat.size,
        };
      })
    );

    withStats.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
    return withStats;
  } catch {
    return [];
  }
}

/**
 * Extract session ID from a JSONL file path.
 * /path/to/997bae6e-0911-46d1-bd69-929d440fe01e.jsonl → 997bae6e-0911-46d1-bd69-929d440fe01e
 */
export function extractSessionId(filePath: string): string {
  return path.basename(filePath, '.jsonl');
}
