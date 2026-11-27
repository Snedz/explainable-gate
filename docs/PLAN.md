# Explainable Gate — idea plan

Owner review: Snowden, Mission Winning LLC · Research snapshot: 2026-11-27

## Summary

Pilot a local, replayable approval gate for one agent action: submitting a vendor-onboarding **draft** to an internal review queue. The gate records what policy required, what the model recommended, and what the workflow actually did. The model can make a verdict stricter, not authorize an action the rules prohibit. This is a proposal for an internal design-partner pilot, not a public product launch or a hackathon resubmission.

## Current state

- The repository is a Node.js 20+ ES-module hackathon prototype (v0.1.0, no runtime dependencies or build script). The full baseline history on `main` has three commits: initial commit, SERV Hackathon 02 Track 04 implementation, and the live video link (`75495e1`, 2026-11-15). There was no `AGENTS.md`, `docs/`, existing plan, or standalone spec in the repository; the [README](../README.md), [write-up](../WRITEUP.md), [submission pack](../SUBMISSION-PACK.md), [runbook](../SMOKE-TEST-RUNBOOK.md), [policy](../policy.json), and [charter](../prompts/charter.v1.md) describe the design and evidence. There is no repository-level license file in this baseline; do not assume public distribution rights.
- `src/server.js` accepts proposals and exposes a JSON ledger and an HTML ledger view. `src/gate.js` orchestrates validation, mock or SERV explanation, the pure decider, and JSONL logging. The maximum of the rule floor and a valid model recommendation wins (`APPROVE < ESCALATE < DENY`); an invalid or missing explanation holds the action for review unless a deny rule already applies. `demo/` supplies five examples; `test/` covers decisions, the ledger, and end-to-end behavior.
- Quick health check: `npm test` on Node v22.23.5 — 25 passed, 0 failed, ~69 ms. No install, separate build, live inference, or visual check was performed. The README and submission pack record a prior live five-proposal run reproducing all five expected verdicts; this review did not repeat it. No users, traction, or revenue are documented in the submission pack.
- This is a decision reporter, not an enforcement boundary: nothing dispatches or pauses a real tool, authenticates a caller or reviewer, or resolves an escalation. The standalone process stops making explanation calls after five attempts. The JSONL API is append-only by convention, not tamper-evident; rows do not snapshot the policy/charter or identify the rule implementation used for historical replay. The HTTP ledger views have no access control. Treat the service as a local demo, not a network-ready control.

## Research findings

**Problem and audience.** Agent tool calls can create side effects even when the model has legitimate access. The initial users are developers or operations leads who own a Node-based agent workflow, and reviewers who need to answer “what was proposed, what rule applied, and did it run?” Security and audit are stakeholders, not assumed buyers. The [OWASP AI Agent Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html) recommends least privilege, authorization outside the agent, and binding a human approval to the exact operation before execution. This establishes the need for a trusted execution boundary; it does not validate demand for a separate product. Start by observing two internal reviewers and comparing their experience with a rule-only receipt.

| Alternative | What it already handles / implication |
| --- | --- |
| [OpenAI Agents SDK](https://openai.github.io/openai-agents-js/guides/human-in-the-loop/) and [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/interrupts) | Tool-level approval, interruption, and resume. Use those primitives when the caller already uses a framework. Human review alone isn't the gap; a portable record with a reproducible rule result might be. |
| [Open Policy Agent](https://www.openpolicyagent.org/docs/management-decision-logs) | Policy-as-code with decision logs, bundle metadata, and masking. A credible deterministic-only baseline. If policy results alone are sufficient and the team already operates OPA, avoid a second policy service. |
| [Arcjet Agent Guards](https://docs.arcjet.com/guards/) and [AWS AgentCore Policy](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/policy.html) | Direct overlap on pre-execution guardrails: Arcjet checks actions against published policies; AWS enforces Cedar policies at AgentCore Gateway and logs decisions. Arcjet [lists](https://arcjet.com/pricing) an Individual plan at $25/month and agent-request usage at $50 per million; [AWS uses consumption pricing](https://aws.amazon.com/bedrock/agentcore/pricing/), with Gateway costs depending on operations and features. A local pilot would trade vendor-managed features for a narrow integration and straightforward data control. |
| [Agent Firewall](https://github.com/defisensei-maxxing/agent-firewall) and [Izin](https://github.com/aimanmalib/izin) | Same-event evidence that “explainable guardrail with a receipt” is not unique. Agent Firewall checks arbitrary tool calls with SERV, includes an escalation UI, and documents an in-memory audit log; Izin applies code ceilings and publishes hash-pinned receipts for website-policy decisions. Differentiate on one internal action, a trusted execution boundary, and replay from the original deterministic inputs—not on being the first gate. |

**Hackathon.** The [official Edition 02 page](https://www.openserv.ai/hackathon-2) says all tracks required SERV Reasoning, Track 04 allowed any domain or stack, submissions closed 2026-11-15 at 23:59 UTC (6:59 p.m. ET), and judging considered creativity, user readiness, and revenue potential. The local [founder checklist](../SUBMISSION-PACK.md#4-founder-checklist--the-only-remaining-steps) additionally lists a public repo, demo link/video, write-up and mandatory X post linked from the form; those mechanics are from the repo, not independently confirmed on the current organizer page. Winners are already announced. The docs describe an unsubmitted entry; the demo link is not evidence that a submission was filed. Treat the hackathon as historical, not a launch dependency.

**Platform and cost.** This is a Node service, not an Android app; Google Play policy does not apply. The [SERV API](https://docs.openserv.ai/serv-reasoning/api) requires a system prompt on the Chat Completions path; [Multipath](https://docs.openserv.ai/serv-reasoning/tutorials/multipath) changes the reasoning prompt, not application authorization. Check the model catalog for endpoint and pricing support before any paid run. [SERV billing](https://docs.openserv.ai/serv-reasoning/tutorials/usage-and-billing) can include upstream inference and separate SERV feature charges; prompt-cache hits do not eliminate upstream inference. The repo measured $0.002–$0.01 per call across seven requests and $0.022 for the five-call demo. Those are historical observations, not a price guarantee or a production estimate. No customer pricing is proposed before proving reviewer value. Use synthetic inputs and the mock by default; require owner approval of vendor terms, retention, data fields, and the spend cap before sending any real data or running a billed pilot.

## Reuse candidates

GitHub repository pages were opened for license and star count; “Last activity” is the latest commit date on the default branch as displayed in its commit history on 2026-11-27. Counts are snapshots, not adoption evidence for this project. All listed licenses are permissive (no copyleft among candidates); review notices and transitive licenses before shipping. Agent Firewall is comparison-only: its GitHub page did not identify a license, so do not copy its code without verified permission.

| Repository | License | Stars | Last activity | Exactly how to use it |
| --- | --- | ---: | --- | --- |
| [ajv-validator/ajv](https://github.com/ajv-validator/ajv) | MIT | 14,887 | [2026-04-24](https://github.com/ajv-validator/ajv/commits) | If the hand-written checks diverge from the schemas, compile the allowlisted action/receipt schemas and existing explanation schema once at the Node boundary; do not replace the decider. |
| [openai/openai-agents-js](https://github.com/openai/openai-agents-js) | MIT | 4,038 | [2026-11-23](https://github.com/openai/openai-agents-js/commits) | If the pilot caller already uses this SDK, map gate escalation to a persisted tool interruption and resume through the SDK after reviewer action; keep the final execution check outside the model. |
| [langchain-ai/langgraphjs](https://github.com/langchain-ai/langgraphjs) | MIT | 3,430 | [2026-11-27](https://github.com/langchain-ai/langgraphjs/commits) | Alternative adapter only if the first caller uses LangGraph: use an interrupt and checkpoint thread ID to hold/resume a single vetted action. Do not add both frameworks. |
| [open-policy-agent/opa](https://github.com/open-policy-agent/opa) | Apache-2.0 | 12,534 | [2026-11-27](https://github.com/open-policy-agent/opa/commits) | If the owner already uses Rego/bundles or needs policy across services, run policy-only fixtures against a pinned bundle and record its revision in the receipt; replace bespoke rule evaluation only after outcome parity. |
| [aimanmalib/izin](https://github.com/aimanmalib/izin) | MIT | 0 | [2026-11-15](https://github.com/aimanmalib/izin/commits) | Read its receipt design for how to present evidence and provenance; reuse the design pattern, not the website-policy pipeline or hashing code in the pilot. |

## Options considered

| Direction | Upside | Trade-off |
| --- | --- | --- |
| Keep the current direction: general-purpose SERV governance demo | Preserves a clear five-case portfolio artifact and requires little maintenance. | Another demo would not show enforcement or whether anyone values the explanations. |
| **Single-workflow internal pilot with replayable receipts** | Tests the execution boundary and reviewer value with one action and the code already here. | Needs a workflow owner and two reviewers; does not establish broad product demand. |
| Build a hosted multi-agent approval gateway | Offers centralized policy and review for multiple teams. | Premature: requires integration breadth, identity, tenancy, secure storage, and on-call support; competes directly with established services. |
| Fold policy checks into the first workflow's own repo | Fewer services; natural fit if SDK approvals or existing policy infrastructure are sufficient. | Gives up the independent receipt format unless explicitly preserved; there is no identified destination repo yet. |

## Final idea

Build a local **vendor-draft approval gate with a replayable decision receipt**. The pilot adapter submits one allowlisted action, `submit_vendor_draft`, for a synthetic internal queue. The trusted adapter, not the agent, owns the queue write. It dispatches only on a recorded, current approval for the exact normalized action and payload; it holds an escalation without side effects and never overrides a denial. Changing any action field requires a fresh decision. The policy defines the allowed destination, required structured references, and hard denies. A structured explanation may tighten the result or tell the reviewer which facts are missing, never supply missing evidence as fact.

The receipt separates the rule floor and trace, the advisory explanation, the final verdict, and the actual adapter disposition, all linked by a decision ID. Deterministic replay uses the original minimal decision inputs, retained policy/rule version, and stored explanation, not a fresh model call. Compare that receipt with a rule-only receipt: if the model offers no measurable reviewer benefit, keep the rule-only workflow control or fold it into the workflow repo. This scope tests the strongest existing property without building a workflow platform. Exclude money movement, external messages, production mutations, a multi-tenant dashboard, generic MCP interception, and public hosting.

## Milestones

### Milestone 1 — offline proof for one action (one week after founder approval)

**Scope.** Name the workflow owner and two reviewers; agree on the sample rules and evaluation rubric first. Use synthetic cases, a local one-process runner and a fake draft queue. Add one typed adapter, versioned receipts and an offline replay check. Keep the existing demo and Node test harness; no new framework or paid service is required.

**Acceptance criteria**

1. The existing 25 tests stay green; the Node suite adds fixture checks of a valid submission, explicit deny, human-review threshold/missing reference, policy/schema mismatch, and explainer error. Expected verdicts, rule floors, and adapter results are agreed before running the fixtures. A model approval cannot weaken a rule deny or review hold.
2. The fake queue receives exactly one write for a valid recorded approval. Denial, escalation, mismatched or changed arguments, duplicate delivery, or failure to write the receipt cause no additional writes. Escalation is displayed as held, not as approval or execution; a person does not release held actions in this milestone.
3. Each accepted proposal has a readable receipt with a decision ID, minimized input and action digest, policy/charter and rule implementation identifiers, rule floor/trace, model mode and advisory output or error category, verdict, and linked adapter disposition. Replay every fixture receipt offline against its retained versions and compare verdict and rule trace exactly, including after a change to the default policy. Raw proposal free text and credentials are absent from exported receipts, including echoed text in advisory fields; retain only the structured decision inputs needed for replay. Do not label this ledger tamper-proof.
4. Both reviewers run a short, counterbalanced comparison on at least six synthetic cases apiece. They can identify the governing rule, missing evidence, and whether the draft was written from the receipts without help. Capture task time, incorrect answers and unsupported claims against the rule-only baseline. The mock checks presentation and the review protocol, not model quality. Progress when both reviewers and the owner confirm that the receipt is useful and the workflow is worth a staged trial.

### Later milestones

- **M2 — staged integration and actual explanation evaluation.** Connect one owner-approved non-production caller, test authenticated reviewer handling with expiry and exactly scoped one-time release, and protect audit access. With separate approval, compare real SERV against rule-only on synthetic, adjudicated cases and measure review time, false holds, unsupported claims, p50/p95 latency, and cost per useful review. Keep the model only if review time or reviewer accuracy improves without more incorrect reviewer decisions; keep zero forbidden writes as a hard requirement. Stop or simplify if there is no design partner or approved budget.
- **M3 — integrate or stop.** If staging proves useful, add durable audit/access controls, retention, monitoring and recovery before any production use. Decide whether to maintain a standalone gate or move it into the adopting workflow repo. Do not expand to other actions until the first one has an owner and evidence of recurring value.

## Risks

- **Bypass and stale approval:** an agent with direct action credentials can ignore a decision. Keep the adapter as the only writer; bind approval to the exact action and input, later add identity, expiry and atomic single-use enforcement before enabling human release.
- **Audit and privacy:** the current readable JSONL is not immutable, safely multi-writer, or appropriate for real submissions. Minimize inputs and derived outputs, separate disposition from decision, and require identity, restricted access, retention controls, and durable storage before live rollout.
- **Model reliability and spend:** plausible explanations can mislead reviewers; injection filters are not an enforcement boundary. Label advisory text, track unsupported claims, and fail closed on bad output or outage. The five-attempt demo cap is not an operational quota; agree on a spend ceiling and latency limits before paid use.
- **Demand, overlap, and rights:** rule-only or existing SDK/OPA tooling might be enough, and comparable projects already exist. No confirmed design partner, rights to redistribute this repo, or submission outcome are assumed. Do not invest in a hosted service or publish until the owner decides.

## Open decisions for the owner

1. Is vendor-draft intake a real candidate, and who owns the write path and can name two reviewers?
2. Which rules, required fields and review success thresholds should the pilot use? What policy or approval stack is already deployed?
3. Which fields may be retained or sent to a provider, for how long, and what budget and latency ceiling apply to a later SERV evaluation?
4. Is the target internal only? If it will be distributed, what license should the repository use? Was the hackathon entry actually filed, for the historical record?

## Recommendation

**Build Milestone 1 only after owner approval and a named workflow owner.** It is the smallest test that distinguishes a decision-reporting demo from an enforceable, reviewable workflow. If there is no design partner, pause and retain the hackathon artifact. If rule-only plus an existing framework meets the partner's needs, fold the useful receipt pattern into their workflow rather than maintaining a separate product.
