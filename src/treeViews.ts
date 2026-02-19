import * as vscode from 'vscode';
import { SessionData, StatsCache } from './types';
import { formatTokenCount, formatDuration } from './utils';
import { getTodayActivity } from './statsReader';

// Tree item with label + description + icon
class MonitorTreeItem extends vscode.TreeItem {
  constructor(label: string, value: string, iconId?: string) {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.description = value;
    if (iconId) {
      this.iconPath = new vscode.ThemeIcon(iconId);
    }
  }
}

// Generic tree data provider
export class MonitorTreeDataProvider implements vscode.TreeDataProvider<MonitorTreeItem> {
  private _onDidChange = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this._onDidChange.event;
  private items: MonitorTreeItem[] = [];

  setItems(items: MonitorTreeItem[]): void {
    this.items = items;
    this._onDidChange.fire();
  }

  getTreeItem(el: MonitorTreeItem): vscode.TreeItem { return el; }
  getChildren(): MonitorTreeItem[] { return this.items; }
}

// Providers for each section
export const sessionProvider = new MonitorTreeDataProvider();
export const tokensProvider = new MonitorTreeDataProvider();
export const statsProvider = new MonitorTreeDataProvider();

export function registerTreeViews(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('claudeMonitorSession', sessionProvider),
    vscode.window.registerTreeDataProvider('claudeMonitorTokens', tokensProvider),
    vscode.window.registerTreeDataProvider('claudeMonitorStats', statsProvider),
  );
}

export function updateSessionTree(data: SessionData | null): void {
  if (!data || !data.model) {
    sessionProvider.setItems([new MonitorTreeItem('Status', 'No active session', 'info')]);
    return;
  }
  const duration = data.lastActivity.getTime() - data.startTime.getTime();
  sessionProvider.setItems([
    new MonitorTreeItem('Session ID', data.sessionId.slice(0, 8) + '...', 'key'),
    new MonitorTreeItem('Model', data.model, 'symbol-misc'),
    new MonitorTreeItem('Version', data.version || 'N/A', 'versions'),
    new MonitorTreeItem('Duration', formatDuration(duration), 'clock'),
    new MonitorTreeItem('Branch', data.gitBranch || 'N/A', 'git-branch'),
    new MonitorTreeItem('Messages', `${data.messageCount} user / ${data.assistantResponses} assistant`, 'comment'),
  ]);
}

export function updateTokensTree(data: SessionData | null): void {
  if (!data || !data.model) {
    tokensProvider.setItems([new MonitorTreeItem('Status', 'No data', 'info')]);
    return;
  }
  const total = data.tokens.totalInput + data.tokens.totalOutput
    + data.tokens.totalCacheCreation + data.tokens.totalCacheRead;
  const ctxPct = data.contextWindow.usedPercentage.toFixed(1);
  tokensProvider.setItems([
    new MonitorTreeItem('Context Window', `${ctxPct}% (${formatTokenCount(data.contextWindow.usedTokens)} / ${formatTokenCount(data.contextWindow.maxTokens)})`, 'dashboard'),
    new MonitorTreeItem('Total', formatTokenCount(total), 'symbol-number'),
    new MonitorTreeItem('Input', formatTokenCount(data.tokens.totalInput), 'arrow-right'),
    new MonitorTreeItem('Output', formatTokenCount(data.tokens.totalOutput), 'arrow-left'),
    new MonitorTreeItem('Cache Read', formatTokenCount(data.tokens.totalCacheRead), 'database'),
    new MonitorTreeItem('Cache Creation', formatTokenCount(data.tokens.totalCacheCreation), 'new-file'),
  ]);
}

export function updateStatsTree(stats: StatsCache | null): void {
  if (!stats) {
    statsProvider.setItems([new MonitorTreeItem('Status', 'No stats available', 'info')]);
    return;
  }
  const today = getTodayActivity(stats);
  const items = [
    new MonitorTreeItem('Total Sessions', String(stats.totalSessions ?? 0), 'history'),
    new MonitorTreeItem('Total Messages', String(stats.totalMessages ?? 0), 'comment-discussion'),
  ];
  if (today) {
    items.push(
      new MonitorTreeItem('Today Messages', String(today.messageCount), 'calendar'),
      new MonitorTreeItem('Today Sessions', String(today.sessionCount), 'calendar'),
      new MonitorTreeItem('Today Tool Calls', String(today.toolCallCount), 'tools'),
    );
  }
  statsProvider.setItems(items);
}
