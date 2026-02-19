import * as vscode from 'vscode';
import { SessionData } from './types';
import { formatTokenCount, formatDuration } from './utils';

export function showWebviewPanel(data: SessionData): void {
  const panel = vscode.window.createWebviewPanel(
    'claudeMonitor',
    'Claude Code Monitor',
    vscode.ViewColumn.One,
    { enableScripts: false }
  );
  panel.webview.html = getWebviewContent(data);
}

function getWebviewContent(data: SessionData): string {
  const duration = data.lastActivity.getTime() - data.startTime.getTime();
  const total = data.tokens.totalInput + data.tokens.totalOutput
    + data.tokens.totalCacheCreation + data.tokens.totalCacheRead;

  // Calculate percentages for token bar
  const pctInput = total > 0 ? (data.tokens.totalInput / total * 100) : 0;
  const pctOutput = total > 0 ? (data.tokens.totalOutput / total * 100) : 0;
  const pctCacheRead = total > 0 ? (data.tokens.totalCacheRead / total * 100) : 0;
  const pctCacheCreate = total > 0 ? (data.tokens.totalCacheCreation / total * 100) : 0;

  const ctxPct = data.contextWindow.usedPercentage;
  const ctxColorClass = ctxPct < 50 ? 'ctx-low' : ctxPct < 80 ? 'ctx-mid' : 'ctx-high';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Claude Code Monitor</title>
  <style>
    :root {
      --section-bg: var(--vscode-sideBar-background, #252526);
      --border: var(--vscode-panel-border, #3c3c3c);
      --muted: var(--vscode-descriptionForeground, #8b8b8b);
      --accent: var(--vscode-textLink-foreground, #4fc1ff);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: var(--vscode-font-family, sans-serif);
      font-size: var(--vscode-font-size, 13px);
      padding: 24px;
      color: var(--vscode-foreground, #ccc);
      background: var(--vscode-editor-background, #1e1e1e);
      line-height: 1.5;
    }
    .header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px;
      padding-bottom: 16px; border-bottom: 1px solid var(--border); }
    .header h1 { font-size: 20px; font-weight: 600; }
    .header .sub { color: var(--muted); font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .section { background: var(--section-bg); border-radius: 8px; padding: 16px;
      border: 1px solid var(--border); }
    .section-title { font-size: 14px; font-weight: 600; color: var(--accent);
      margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
    .metric { display: flex; justify-content: space-between; padding: 8px 0;
      border-bottom: 1px solid var(--border); }
    .metric:last-child { border-bottom: none; }
    .metric-label { color: var(--muted); }
    .metric-value { font-weight: 500; font-family: var(--vscode-editor-font-family, monospace); }
    .bar-container { height: 24px; display: flex; border-radius: 4px; overflow: hidden; margin-top: 8px; }
    .bar-segment { display: flex; align-items: center; justify-content: center;
      font-size: 11px; color: #fff; min-width: 2px; }
    .bar-input { background: #4fc1ff; }
    .bar-output { background: #ff6b6b; }
    .bar-cache-read { background: #51cf66; }
    .bar-cache-create { background: #ffd43b; color: #333; }
    .legend { display: flex; gap: 16px; margin-top: 8px; flex-wrap: wrap; }
    .legend-item { display: flex; align-items: center; gap: 4px; font-size: 12px; }
    .legend-dot { width: 10px; height: 10px; border-radius: 2px; }
    .ctx-bar-bg { height: 20px; background: var(--vscode-editor-background, #1e1e1e);
      border-radius: 4px; overflow: hidden; margin-top: 8px; border: 1px solid var(--border); }
    .ctx-bar-fill { height: 100%; border-radius: 3px; transition: width 0.3s; }
    .ctx-low { background: #51cf66; }
    .ctx-mid { background: #ffd43b; }
    .ctx-high { background: #ff6b6b; }
    .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border);
      color: var(--muted); font-size: 12px; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Claude Code Monitor</h1>
      <span class="sub">${data.model} &bull; v${data.version}</span>
    </div>
  </div>
  <div class="grid">
    <div class="section">
      <div class="section-title">Session</div>
      <div class="metric"><span class="metric-label">Session ID</span>
        <span class="metric-value">${data.sessionId.slice(0, 8)}...</span></div>
      <div class="metric"><span class="metric-label">Model</span>
        <span class="metric-value">${data.model}</span></div>
      <div class="metric"><span class="metric-label">Duration</span>
        <span class="metric-value">${formatDuration(duration)}</span></div>
      <div class="metric"><span class="metric-label">Branch</span>
        <span class="metric-value">${data.gitBranch || 'N/A'}</span></div>
      <div class="metric"><span class="metric-label">Messages</span>
        <span class="metric-value">${data.messageCount} user / ${data.assistantResponses} assistant</span></div>
    </div>
    <div class="section">
      <div class="section-title">Context Window</div>
      <div class="metric"><span class="metric-label">Usage</span>
        <span class="metric-value">${ctxPct.toFixed(1)}%</span></div>
      <div class="metric"><span class="metric-label">Used</span>
        <span class="metric-value">${formatTokenCount(data.contextWindow.usedTokens)}</span></div>
      <div class="metric"><span class="metric-label">Max</span>
        <span class="metric-value">${formatTokenCount(data.contextWindow.maxTokens)}</span></div>
      <div class="ctx-bar-bg">
        <div class="ctx-bar-fill ${ctxColorClass}" style="width:${ctxPct.toFixed(1)}%"></div>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Token Usage</div>
      <div class="metric"><span class="metric-label">Total</span>
        <span class="metric-value">${formatTokenCount(total)}</span></div>
      <div class="metric"><span class="metric-label">Input</span>
        <span class="metric-value">${formatTokenCount(data.tokens.totalInput)}</span></div>
      <div class="metric"><span class="metric-label">Output</span>
        <span class="metric-value">${formatTokenCount(data.tokens.totalOutput)}</span></div>
      <div class="metric"><span class="metric-label">Cache Read</span>
        <span class="metric-value">${formatTokenCount(data.tokens.totalCacheRead)}</span></div>
      <div class="metric"><span class="metric-label">Cache Creation</span>
        <span class="metric-value">${formatTokenCount(data.tokens.totalCacheCreation)}</span></div>
      <div class="bar-container">
        <div class="bar-segment bar-input" style="width:${pctInput}%"></div>
        <div class="bar-segment bar-output" style="width:${pctOutput}%"></div>
        <div class="bar-segment bar-cache-read" style="width:${pctCacheRead}%"></div>
        <div class="bar-segment bar-cache-create" style="width:${pctCacheCreate}%"></div>
      </div>
      <div class="legend">
        <div class="legend-item"><div class="legend-dot bar-input"></div>Input</div>
        <div class="legend-item"><div class="legend-dot bar-output"></div>Output</div>
        <div class="legend-item"><div class="legend-dot bar-cache-read"></div>Cache Read</div>
        <div class="legend-item"><div class="legend-dot bar-cache-create"></div>Cache Create</div>
      </div>
    </div>
  </div>
  <div class="footer">
    Started: ${data.startTime.toLocaleString()} &bull;
    Last activity: ${data.lastActivity.toLocaleString()}
  </div>
</body>
</html>`;
}
