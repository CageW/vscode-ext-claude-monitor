import * as vscode from 'vscode';
import { SessionData } from './types';
import { formatTokenCount } from './utils';

let statusBarItem: vscode.StatusBarItem;

export function createStatusBar(context: vscode.ExtensionContext): vscode.StatusBarItem {
  const config = vscode.workspace.getConfiguration('claudeMonitor');
  const position = config.get<string>('statusBarPosition', 'right');
  const priority = config.get<number>('statusBarPriority', 100);

  statusBarItem = vscode.window.createStatusBarItem(
    position === 'left' ? vscode.StatusBarAlignment.Left : vscode.StatusBarAlignment.Right,
    priority
  );
  statusBarItem.command = 'claude-monitor.selectSession';
  statusBarItem.tooltip = 'Click to switch Claude Code session';
  context.subscriptions.push(statusBarItem);

  showNoSession();
  return statusBarItem;
}

export function updateStatusBar(data: SessionData | null): void {
  const config = vscode.workspace.getConfiguration('claudeMonitor');
  if (!config.get<boolean>('showStatusBar', true)) {
    statusBarItem.hide();
    return;
  }

  if (!data || !data.model) {
    showNoSession();
    return;
  }

  const ctxPct = data.contextWindow.usedPercentage.toFixed(0);

  statusBarItem.text = `$(hubot) ${data.model} | Ctx ${ctxPct}%`;
  statusBarItem.tooltip = createTooltip(data);
  statusBarItem.show();
}

function showNoSession(): void {
  statusBarItem.text = '$(hubot) Claude: No Session';
  statusBarItem.tooltip = 'No active Claude Code session detected';
  statusBarItem.show();
}

function createTooltip(data: SessionData): vscode.MarkdownString {
  const md = new vscode.MarkdownString();
  md.isTrusted = true;
  const duration = data.lastActivity.getTime() - data.startTime.getTime();
  const mins = Math.floor(duration / 60000);
  md.appendMarkdown(`**Model:** ${data.model}\n\n`);
  md.appendMarkdown(`**Version:** ${data.version}\n\n`);
  md.appendMarkdown(`**Messages:** ${data.messageCount} user / ${data.assistantResponses} assistant\n\n`);
  md.appendMarkdown(`**Duration:** ${mins}m\n\n`);
  md.appendMarkdown(`**Branch:** ${data.gitBranch || 'N/A'}\n\n`);
  md.appendMarkdown(`---\n\n`);
  md.appendMarkdown(`**Context Window:** ${data.contextWindow.usedPercentage.toFixed(1)}% (${formatTokenCount(data.contextWindow.usedTokens)} / ${formatTokenCount(data.contextWindow.maxTokens)})\n\n`);
  md.appendMarkdown(`---\n\n`);
  md.appendMarkdown(`**Input tokens:** ${formatTokenCount(data.tokens.totalInput)}\n\n`);
  md.appendMarkdown(`**Output tokens:** ${formatTokenCount(data.tokens.totalOutput)}\n\n`);
  md.appendMarkdown(`**Cache read:** ${formatTokenCount(data.tokens.totalCacheRead)}\n\n`);
  md.appendMarkdown(`**Cache creation:** ${formatTokenCount(data.tokens.totalCacheCreation)}\n\n`);
  md.appendMarkdown(`\n\n*Click to switch session*`);
  return md;
}
