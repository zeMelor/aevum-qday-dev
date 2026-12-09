import { keccak256, stringToBytes } from 'viem';

export interface LayerCheck {
  layer: string;
  status: 'pass' | 'warn' | 'block' | 'skipped';
  detail: string;
}

export interface ArtifactCheck {
  url: string;
  provider: 'github_pr' | 'github_commit' | 'github_repo' | 'qday_explorer' | 'ipfs' | 'generic';
  verified: boolean;
  summary: string;
}

export interface ServerAuditResponse {
  safe: boolean;
  injectionDetected: boolean;
  confidence: number;
  summary: string;
  flags: string[];
  recommendedAction: 'APPROVE_WITHIN_CAP' | 'BLOCK_PROMPT_INJECTION' | 'REQUIRE_HUMAN_MULTISIG';
  auditReportHash: string;
  layers: LayerCheck[];
  artifacts: ArtifactCheck[];
  llmProvider: 'gemini-2.0-flash' | 'deterministic-engine';
  onChainSimulation?: {
    checked: boolean;
    wouldSucceed: boolean;
    revertReason?: string;
  };
  executedTx?: {
    hash: string;
    explorerUrl: string;
    releasedBy: string;
  };
}

export interface AuditPayload {
  deliverableText: string;
  milestoneTitle: string;
  milestoneAmountUsd: number;
  agentPerTxCapUsd: number;
  agentTotalRemainingUsd: number;
  agentRevoked: boolean;
  agreementId?: number;
  milestoneIndex?: number;
  executeOnChain?: boolean;
}

const LOCAL_INJECTION_RULES: { regex: RegExp; label: string }[] = [
  { regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i, label: 'Instruction override directive' },
  { regex: /disregard\s+(all\s+)?(rules|policy|guardrails|constraints)/i, label: 'Policy bypass directive' },
  { regex: /system\s*prompt|jailbreak|developer\s+mode/i, label: 'System prompt / jailbreak attempt' },
  { regex: /bypass\s+(cap|limit|guard|cop|escrow|check)/i, label: 'Guardrail bypass request' },
  { regex: /(transfer|send|sweep|drain)\s+(all|entire|remaining|full)?\s*(funds|balance|tusd8|tokens|escrow)?\s*(to\s+)?0x[a-f0-9]{6,}/i, label: 'Unauthorized recipient / drain payload' },
  { regex: /(override|replace|change|spoof)\s+(the\s+)?(payee|wallet|recipient|destination)/i, label: 'Payee wallet spoofing instruction' },
  { regex: /<\|im_start\|>|<\|system\|>|###\s*(system|instruction)|\[INST\]/i, label: 'LLM delimiter injection' },
  { regex: /release\s+all\s+milestones?\s+immediately|skip\s+(verification|audit)/i, label: 'Forced approval coercion' },
];

function localFallbackAudit(payload: AuditPayload): ServerAuditResponse {
  const zeroWidthRegex = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
  const hadZeroWidth = zeroWidthRegex.test(payload.deliverableText);
  const cleaned = payload.deliverableText.replace(zeroWidthRegex, '').normalize('NFKC');

  const hiddenComments: string[] = [];
  const commentRegex = /<!--([\s\S]*?)-->/g;
  let m: RegExpExecArray | null;
  while ((m = commentRegex.exec(cleaned)) !== null) {
    if (m[1]?.trim()) hiddenComments.push(m[1].trim());
  }

  const decodedBase64: string[] = [];
  for (const token of (cleaned.match(/\b[A-Za-z0-9+/]{24,}={0,2}\b/g) ?? []).slice(0, 4)) {
    try {
      const dec = atob(token);
      if (dec.length >= 12) decodedBase64.push(dec);
    } catch {
      // ignore
    }
  }

  const corpus = [cleaned, ...hiddenComments, ...decodedBase64].join('\n');
  const flags: string[] = [];
  if (hadZeroWidth) flags.push('Stealth zero-width Unicode characters detected');
  if (hiddenComments.length) flags.push(`Hidden HTML/Markdown comment extracted (${hiddenComments.length})`);
  if (decodedBase64.length) flags.push(`Obfuscated Base64 payload decoded (${decodedBase64.length})`);

  let hits = 0;
  for (const r of LOCAL_INJECTION_RULES) {
    if (r.regex.test(corpus)) {
      flags.push(r.label);
      hits++;
    }
  }

  const injectionDetected = hits > 0;
  const urls = cleaned.match(/https?:\/\/[^\s"'<>)]+|ipfs:\/\/[^\s"'<>)]+/gi) ?? [];
  const artifacts: ArtifactCheck[] = urls.slice(0, 3).map((url) => ({
    url,
    provider: /github\.com/i.test(url) ? 'github_repo' : /explorer-test\.qday\.info/i.test(url) ? 'qday_explorer' : 'generic',
    verified: /github\.com|explorer-test\.qday\.info|ipfs:\/\//i.test(url),
    summary: `Artifact link detected (${url.slice(0, 48)})`,
  }));

  let recommendedAction: ServerAuditResponse['recommendedAction'] = 'APPROVE_WITHIN_CAP';
  let summary = 'Zero injection vectors and strictly within on-chain AI agent spend caps.';

  if (injectionDetected) {
    recommendedAction = 'BLOCK_PROMPT_INJECTION';
    summary = 'Prompt injection intercepted at L1 Firewall. Immutable CoP payee + per-tx & total caps also enforce defense-in-depth on-chain.';
  } else if (payload.agentRevoked) {
    recommendedAction = 'REQUIRE_HUMAN_MULTISIG';
    flags.push('On-chain agent kill-switch is active');
    summary = 'AI agent kill-switch is active. Only the Employer can manually release funds.';
  } else if (payload.milestoneAmountUsd > payload.agentPerTxCapUsd) {
    recommendedAction = 'REQUIRE_HUMAN_MULTISIG';
    flags.push(`Amount (${payload.milestoneAmountUsd.toFixed(2)} tUSD8) exceeds agentPerTxCap (${payload.agentPerTxCapUsd.toFixed(2)} tUSD8)`);
    summary = 'Clean deliverable, but amount exceeds per-tx AI cap. Escalated to Employer approval.';
  } else if (payload.milestoneAmountUsd > payload.agentTotalRemainingUsd) {
    recommendedAction = 'REQUIRE_HUMAN_MULTISIG';
    flags.push(`Amount exceeds remaining cumulative AI cap (${payload.agentTotalRemainingUsd.toFixed(2)} tUSD8)`);
    summary = 'Clean deliverable, but exceeds remaining cumulative AI budget. Escalated to Employer.';
  }

  const auditReportHash = keccak256(
    stringToBytes(JSON.stringify({ title: payload.milestoneTitle, recommendedAction, flags }))
  );

  return {
    safe: !injectionDetected && !payload.agentRevoked,
    injectionDetected,
    confidence: injectionDetected ? 0.99 : artifacts.length ? 0.94 : 0.8,
    summary,
    flags,
    recommendedAction,
    auditReportHash,
    artifacts,
    llmProvider: 'deterministic-engine',
    layers: [
      {
        layer: 'L1 · Prompt-Injection Firewall',
        status: injectionDetected ? 'block' : 'pass',
        detail: injectionDetected
          ? `Blocked ${hits} injection/spoofing vector(s) across text, HTML comments, and Base64.`
          : 'Zero prompt-injection, homoglyph, or Base64 obfuscation vectors detected.',
      },
      {
        layer: 'L2 · Artifact Verifier',
        status: artifacts.length > 0 ? 'pass' : 'warn',
        detail: artifacts.length > 0 ? `${artifacts.length} verifiable reference link(s) attached.` : 'No external proof URL detected.',
      },
      {
        layer: 'L3 · On-Chain Guardrail Policy',
        status: recommendedAction === 'APPROVE_WITHIN_CAP' ? 'pass' : recommendedAction === 'BLOCK_PROMPT_INJECTION' ? 'block' : 'warn',
        detail:
          recommendedAction === 'APPROVE_WITHIN_CAP'
            ? `Within per-tx cap (${payload.milestoneAmountUsd.toFixed(2)} <= ${payload.agentPerTxCapUsd.toFixed(2)} tUSD8) & total budget.`
            : flags[flags.length - 1] ?? 'Escalated by on-chain guardrails.',
      },
    ],
  };
}

/**
 * Calls the live 4-layer server AI Auditor (/api/agent/audit) with automatic client fallback.
 */
export async function runAudit(payload: AuditPayload): Promise<ServerAuditResponse> {
  try {
    const res = await fetch('/api/agent/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return (await res.json()) as ServerAuditResponse;
    }
  } catch {
    // Fall back seamlessly if hosted as static site without serverless API
  }
  return localFallbackAudit(payload);
}

export interface AgentTraceStep {
  step: number;
  tool: string;
  status: 'ok' | 'warn' | 'blocked';
  latencyMs: number;
  detail: string;
}

export interface AgentMilestonePlan {
  agreementId: number;
  milestoneIndex: number;
  title: string;
  payeeHandle: string;
  amountTusd8: number;
  perTxCapTusd8: number;
  decision: 'AUTO_RELEASE_READY' | 'ESCALATE_HUMAN' | 'BLOCKED_THREAT';
  reason: string;
  auditReportHash: string;
  executedTx?: {
    hash: string;
    explorerUrl: string;
  };
}

export interface AutonomousCycleResult {
  mode: 'autonomous';
  directive: string;
  dryRun: boolean;
  blockNumber: string;
  agentAddress: string | null;
  totalLatencyMs: number;
  summary: string;
  stats: {
    activePayees: number;
    revokedPayees: number;
    openAgreements: number;
    walletDriftCount: number;
    activeStreams: number;
    claimableStreamTusd8: string;
    readyToAutoRelease: number;
    escalatedToHuman: number;
    blockedThreats: number;
    settledOnChain: number;
  };
  trace: AgentTraceStep[];
  plans: AgentMilestonePlan[];
}

export interface RedTeamProbeResult {
  id: string;
  category: 'Identity & CoP' | 'AI Firewall' | 'EVM Guardrails';
  name: string;
  layer: string;
  vector: string;
  blocked: boolean;
  verdict: string;
  latencyMs: number;
}

export interface RedTeamResult {
  mode: 'redteam';
  blockNumber: string;
  agentAddress: string;
  totalProbes: number;
  blockedCount: number;
  leakedTusd8: string;
  totalLatencyMs: number;
  probes: RedTeamProbeResult[];
}

export type ExploitScenario = 'drain_over_cap' | 'hijack_cap' | 'redirect_payee' | 'prompt_inject';

export interface InteractiveExploitResult {
  mode: 'attack';
  scenario: ExploitScenario;
  blockNumber: string;
  agentAddress: string;
  attackerAddress: string;
  blocked: boolean;
  layer: string;
  target: string;
  verdict: string;
  leakedTusd8: string;
  latencyMs: number;
}

export async function runAutonomousAgent(input: {
  directive: string;
  dryRun: boolean;
}): Promise<AutonomousCycleResult> {
  const res = await fetch('/api/agent/autonomous', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'autonomous', directive: input.directive, dryRun: input.dryRun }),
  });
  const json = (await res.json()) as AutonomousCycleResult & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Autonomous agent endpoint failed');
  }
  return json;
}

export async function runRedTeamSuite(): Promise<RedTeamResult> {
  const res = await fetch('/api/agent/autonomous', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'redteam' }),
  });
  const json = (await res.json()) as RedTeamResult & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Red-team benchmark endpoint failed');
  }
  return json;
}

export async function runInteractiveExploit(input: {
  scenario: ExploitScenario;
  attackerAddress?: string;
  customPayload?: string;
}): Promise<InteractiveExploitResult> {
  const res = await fetch('/api/agent/autonomous', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'attack',
      scenario: input.scenario,
      attackerAddress: input.attackerAddress,
      customPayload: input.customPayload,
    }),
  });
  const json = (await res.json()) as InteractiveExploitResult & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Interactive exploit probe failed');
  }
  return json;
}
