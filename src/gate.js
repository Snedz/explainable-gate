// The gate flow, shared by the HTTP server, the demo, and the tests:
//   proposal -> boundary validation -> explainer -> decider -> ledger
// An explainer failure (network, budget, bad reply) never propagates:
// the decider receives no explanation and fails closed.

import { validateProposal } from './validate.js';
import { decide } from './decider.js';
import { DECISIONS, DEFAULT_KINDS, harborAction } from './harbor.js';

export async function processProposal({ proposal, explainer, policy, ledger, harbor }) {
  const check = validateProposal(proposal);
  if (!check.ok) {
    const result = { ok: false, errors: check.errors };
    if (harbor) result.harbor_record = null;
    return result;
  }
  const p = check.proposal;

  let explanation = null;
  let explainerError = null;
  try {
    explanation = await explainer.explain(p);
  } catch (err) {
    explainerError = String(err?.message ?? err);
  }

  const d = decide({ proposal: p, explanation, policy });
  const record = ledger.append({
    proposal: p,
    explainer: explainer.name ?? 'unknown',
    explanation,
    explainer_error: explainerError,
    decision: d.decision,
    rule_fired: d.rule_fired,
    rule_trace: d.rule_trace,
    model_recommendation: d.model_recommendation,
  });

  let harborRecord = null;
  if (harbor) {
    const action = harborAction(p, policy, harbor.kinds ?? DEFAULT_KINDS);
    if (action) {
      harborRecord = harbor.recorder.record({
        action,
        decision: DECISIONS[d.decision],
        reason: d.rule_fired,
        approval: null,
        scenario: null,
      });
    }
  }

  const result = {
    ok: true,
    decision: d.decision,
    rule_fired: d.rule_fired,
    explanation,
    explainer_error: explainerError,
    record,
  };
  if (harbor) result.harbor_record = harborRecord;
  return result;
}
