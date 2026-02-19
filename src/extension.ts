import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { SessionData } from './types';
import { findActiveSession, listSessions } from './sessionDetector';
import { JsonlParser } from './jsonlParser';
import { readStatsCache } from './statsReader';
import { createStatusBar, updateStatusBar } from './statusBar';
import { registerTreeViews, updateSessionTree, updateTokensTree, updateStatsTree } from './treeViews';
import { showWebviewPanel } from './webviewPanel';

let refreshTimer: NodeJS.Timeout | undefined;
let fileWatcher: fs.FSWatcher | undefined;
let parser: JsonlParser | null = null;
let currentSessionPath: string | null = null;
let pinnedSessionPath: string | null = null; // user-selected session, null = auto (latest)
let lastSessionData: SessionData | null = null;
let outputChannel: vscode.OutputChannel;

export function activate(context: vscode.ExtensionContext): void {
  outputChannel = vscode.window.createOutputChannel('Claude Monitor');
  log('Activating...');

  createStatusBar(context);
  registerTreeViews(context);

  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand('claude-monitor.showDetails', () => {
      if (lastSessionData?.model) {
        showWebviewPanel(lastSessionData);
      } else {
        vscode.window.showInformationMessage('No active Claude Code session detected.');
      }
    }),
    vscode.commands.registerCommand('claude-monitor.refresh', () => {
      refresh();
    }),
    vscode.commands.registerCommand('claude-monitor.selectSession', selectSession)
  );

  // Start refresh loop
  startRefreshLoop();

  // Watch for config changes
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration('claudeMonitor')) {
        startRefreshLoop();
      }
    })
  );

  log('Activated');
}

function log(msg: string): void {
  outputChannel.appendLine(`[${new Date().toISOString()}] ${msg}`);
}

function getWorkspacePath(): string | null {
  const folders = vscode.workspace.workspaceFolders;
  return folders?.[0]?.uri.fsPath ?? null;
}

function startRefreshLoop(): void {
  if (refreshTimer) { clearInterval(refreshTimer); }
  const interval = vscode.workspace.getConfiguration('claudeMonitor')
    .get<number>('refreshInterval', 5000);
  log(`Refresh loop: ${interval}ms`);
  refresh();
  refreshTimer = setInterval(refresh, interval);
}

async function refresh(): Promise<void> {
  try {
    const workspacePath = getWorkspacePath();
    if (!workspacePath) {
      updateStatusBar(null);
      updateSessionTree(null);
      updateTokensTree(null);
      return;
    }

    // Detect active session (pinned or auto-latest)
    const sessionPath = pinnedSessionPath ?? await findActiveSession(workspacePath);
    if (!sessionPath) {
      updateStatusBar(null);
      updateSessionTree(null);
      updateTokensTree(null);
      return;
    }

    // If session changed, reset parser and file watcher
    if (sessionPath !== currentSessionPath) {
      currentSessionPath = sessionPath;
      parser = new JsonlParser(sessionPath);
      watchFile(sessionPath);
      log(`Session: ${path.basename(sessionPath)}`);
    }

    // Parse JSONL (incremental)
    lastSessionData = await parser!.parse();
    updateStatusBar(lastSessionData);
    updateSessionTree(lastSessionData);
    updateTokensTree(lastSessionData);

    // Update stats
    const stats = await readStatsCache();
    updateStatsTree(stats);
  } catch (err) {
    log(`Error: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function watchFile(filePath: string): void {
  if (fileWatcher) {
    fileWatcher.close();
    fileWatcher = undefined;
  }
  try {
    fileWatcher = fs.watch(filePath, (eventType) => {
      if (eventType === 'change') {
        refresh();
      }
    });
  } catch {
    // fs.watch not available, rely on polling
  }
}

async function selectSession(): Promise<void> {
  const workspacePath = getWorkspacePath();
  if (!workspacePath) {
    vscode.window.showWarningMessage('No workspace folder open.');
    return;
  }

  const sessions = await listSessions(workspacePath);
  if (sessions.length === 0) {
    vscode.window.showInformationMessage('No Claude Code sessions found for this workspace.');
    return;
  }

  const autoItem = { label: '$(sync) Auto (latest)', description: 'Always follow the most recent session', sessionPath: null as string | null };
  const items = [
    autoItem,
    ...sessions.map((s, i) => ({
      label: `${i === 0 ? '$(clock) ' : ''}${s.sessionId.slice(0, 8)}...`,
      description: `${s.mtime.toLocaleString()} · ${(s.size / 1024).toFixed(0)} KB`,
      detail: s.path === pinnedSessionPath ? '(current)' : undefined,
      sessionPath: s.path,
    })),
  ];

  const picked = await vscode.window.showQuickPick(items, {
    placeHolder: 'Select a session to monitor',
  });

  if (!picked) { return; }

  pinnedSessionPath = picked.sessionPath;
  // Force re-detect
  currentSessionPath = null;
  parser = null;
  log(pinnedSessionPath ? `Pinned session: ${path.basename(pinnedSessionPath)}` : 'Switched to auto (latest)');
  refresh();
}

export function deactivate(): void {
  if (refreshTimer) { clearInterval(refreshTimer); }
  if (fileWatcher) { fileWatcher.close(); }
}
