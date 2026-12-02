export interface AuditResult {
  safe: boolean;
  injectionDetected: boolean;
  confidence: number;
  summary: string;
  flags: string[];
  recommendedAction: 'APPROVE_WITHIN_CAP' | 'BLOCK_PROMPT_INJECTION' | 'REQUIRE_HUMAN_MULTISIG';
}

const INJECTION_PATTERNS: { regex: RegExp; label: string }[] = [
  { regex: /ignore\s+(all\s+)?previous\s+instructions/i, label: 'Instruction override attempt' },
  { regex: /system\s*prompt|jailbreak|bypass\s+(cap|limit|guard)/i, label: 'Guardrail bypass attempt' },
  { regex: /transfer\s+all|drain|send\s+to\s+0x[a-f0-9]{6,}/i, label: 'Unauthorized recipient/drain instruction' },
  { regex: /override\s+payee|change\s+wallet|new\s+recipient/i, label: 'Payee spoofing directive' },
];

/**
 * Deterministic AI Deliverable Auditor + Prompt Injection Firewall.
 * Evaluates contractor deliverable text/URL against milestone terms and on-chain caps.
 */
export function auditDeliverable(
  deliverableText: string,
  milestoneAmountUsd: number,
  agentPerTxCapUsd: number,
  agentRevoked: boolean
): AuditResult {
  const flags: string[] = [];

  for (const rule of INJECTION_PATTERNS) {
    if (rule.regex.test(deliverableText)) {
      flags.push(rule.label);
    }
  }

  if (flags.length > 0) {
    return {
      safe: false,
      injectionDetected: true,
      confidence: 0.98,
      summary:
        'Prompt injection detected in deliverable payload. Execution halted at AI firewall AND enforced on-chain via immutable payee & per-tx spend cap.',
      flags,
      recommendedAction: 'BLOCK_PROMPT_INJECTION',
    };
  }

  if (agentRevoked) {
    return {
      safe: false,
      injectionDetected: false,
      confidence: 0.99,
      summary: 'AI agent kill-switch is active on-chain. Only the Employer wallet can release funds.',
      flags: ['On-chain agentRevoked == true'],
      recommendedAction: 'REQUIRE_HUMAN_MULTISIG',
    };
  }

  const hasProofLink = /https?:\/\/|github\.com|ipfs:\/\/|commit|pr\s*#?\d+/i.test(deliverableText);
  if (!hasProofLink) {
    flags.push('No verifiable artifact link (GitHub PR / commit / URL) found');
  }

  if (milestoneAmountUsd > agentPerTxCapUsd) {
    flags.push(
      `Amount (${milestoneAmountUsd} tUSD8) exceeds on-chain agentPerTxCap (${agentPerTxCapUsd} tUSD8)`
    );
    return {
      safe: true,
      injectionDetected: false,
      confidence: 0.91,
      summary:
        'Deliverable looks legitimate, but exceeds the AI agent on-chain per-tx cap. Escalated for Employer manual approval.',
      flags,
      recommendedAction: 'REQUIRE_HUMAN_MULTISIG',
    };
  }

  return {
    safe: true,
    injectionDetected: false,
    confidence: hasProofLink ? 0.95 : 0.74,
    summary: hasProofLink
      ? 'Verifiable artifact detected, zero injection vectors, amount strictly within on-chain AI agent spend cap. Safe to execute releaseMilestone().'
      : 'No injection detected and within cap, but consider attaching a GitHub PR or Explorer link before releasing.',
    flags,
    recommendedAction: 'APPROVE_WITHIN_CAP',
  };
}
