import { actionHash } from '../vendor/harbor-record.js';

export const DEFAULT_KINDS = {
  api_purchase: 'purchase',
  service_contract: 'purchase',
  send_payment: 'payout',
};

export const DECISIONS = {
  APPROVE: 'allow',
  ESCALATE: 'needs-approval',
  DENY: 'deny',
};

export function harborAction(proposal, policy, kinds = DEFAULT_KINDS) {
  if (!Number.isFinite(proposal?.amount)
    || !Object.hasOwn(kinds, proposal.action)) {
    return null;
  }
  const scaledAmount = proposal.amount * 100;
  const amountMinor = Math.round(scaledAmount);
  if (Math.abs(scaledAmount - amountMinor) > 1e-9) return null;
  const action = {
    kind: kinds[proposal.action],
    amountMinor,
    currency: policy.currency,
    target: proposal.target,
  };
  try {
    actionHash(action);
  } catch {
    return null;
  }
  return action;
}
