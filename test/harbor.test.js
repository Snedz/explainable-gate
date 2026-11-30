import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockExplainer } from '../src/mock-explainer.js';
import { loadPolicy } from '../src/config.js';
import { Ledger } from '../src/ledger.js';
import { processProposal } from '../src/gate.js';
import { DECISIONS, DEFAULT_KINDS, harborAction } from '../src/harbor.js';
import { createHarbor } from '../src/server.js';
import { createRecorder, policyDigest } from '../vendor/harbor-record.js';

const policy = loadPolicy();
const HERE = path.dirname(fileURLToPath(import.meta.url));
const proposals = JSON.parse(
  fs.readFileSync(path.join(HERE, '..', 'demo', 'proposals.json'), 'utf8'),
);
const HARBOR_RANGE_CLI = '/home/ubuntu/repos/harbor-range/bin/harbor-range.js';

test('vendored helper bytes match the pinned Harbor Range source', () => {
  const source = fs.readFileSync(path.join(HERE, '..', 'vendor', 'harbor-record.js'));
  const newline = source.indexOf(0x0a);
  assert.equal(
    source.subarray(0, newline).toString('utf8'),
    '// Vendored from Snedz/harbor-range contract/emit/harbor-record.js '
      + '@ 6577472de365ea978de7fecb5b65501b545ceb90 (MIT).',
  );
  assert.equal(
    createHash('sha256').update(source.subarray(newline + 1)).digest('hex'),
    '681c072df6d42783ab65c6681850da2832507ae3cf234b2e2e222ad87c0cfa95',
  );
});

function tempLedger() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-harbor-'));
  return new Ledger(path.join(dir, 'ledger.jsonl'));
}

function createTestRecorder() {
  return createRecorder({
    gate: { id: 'explainable-gate', version: '0.1.0' },
    policy: { source: 'policy.json', digest: policyDigest(policy) },
  });
}

test('Harbor action and decision mappings cover supported values', () => {
  assert.deepEqual(DEFAULT_KINDS, {
    api_purchase: 'purchase',
    service_contract: 'purchase',
    send_payment: 'payout',
  });
  assert.deepEqual(DECISIONS, {
    APPROVE: 'allow',
    ESCALATE: 'needs-approval',
    DENY: 'deny',
  });
  assert.deepEqual(harborAction({
    action: 'api_purchase',
    amount: 25,
    target: 'vendor.example',
  }, policy), {
    kind: 'purchase',
    amountMinor: 2500,
    currency: 'USD',
    target: 'vendor.example',
  });
  assert.deepEqual(harborAction({
    action: 'send_payment',
    amount: 10,
    target: 'vendor.example',
  }, policy), {
    kind: 'payout',
    amountMinor: 1000,
    currency: 'USD',
    target: 'vendor.example',
  });
  assert.equal(harborAction({ action: 'api_purchase', target: 'x' }, policy), null);
  assert.equal(harborAction({
    action: 'api_purchase', amount: 0.025, target: 'vendor.example',
  }, policy), null);
  assert.equal(harborAction({
    action: 'unknown_action', amount: 1, target: 'vendor.example',
  }, policy), null);
});

test('five demo proposals emit chained decisions without changing gate decisions', async () => {
  const explainer = createMockExplainer({ policy });
  const baselineLedger = tempLedger();
  const withHarborLedger = tempLedger();
  const baseline = [];
  const recorded = [];
  const recorder = createTestRecorder();

  for (const proposal of proposals) {
    baseline.push(await processProposal({
      proposal, explainer, policy, ledger: baselineLedger,
    }));
    recorded.push(await processProposal({
      proposal,
      explainer,
      policy,
      ledger: withHarborLedger,
      harbor: { recorder },
    }));
  }

  const baselineDecisions = baseline.map(({ decision, rule_fired }) => [decision, rule_fired]);
  const recordedDecisions = recorded.map(({ decision, rule_fired }) => [decision, rule_fired]);
  assert.deepEqual(recordedDecisions, baselineDecisions);
  assert.deepEqual(recorded.map((out) => out.harbor_record && JSON.parse(out.harbor_record).decision), [
    'allow',
    'deny',
    'deny',
    'needs-approval',
    'needs-approval',
  ]);

  const records = recorded.map((out) => JSON.parse(out.harbor_record));
  assert.deepEqual(records.map((record) => record.sequence), [0, 1, 2, 3, 4]);
  assert.equal(records[0].prev, null);
  for (let index = 1; index < records.length; index += 1) {
    assert.equal(records[index].prev, records[index - 1].recordHash);
  }
});

test('unrepresentable targets return normally without a Harbor record', async () => {
  const recorder = createTestRecorder();
  for (const target of ['vendor\u0007.example', 'x'.repeat(300)]) {
    const proposal = { ...proposals[0], target };
    assert.equal(harborAction(proposal, policy), null);
    const out = await processProposal({
      proposal,
      explainer: createMockExplainer({ policy }),
      policy,
      ledger: tempLedger(),
      harbor: { recorder },
    });
    assert.equal(out.ok, true);
    assert.equal(out.harbor_record, null);
  }
});

test('no Harbor option preserves the old result shape', async () => {
  const out = await processProposal({
    proposal: proposals[0],
    explainer: createMockExplainer({ policy }),
    policy,
    ledger: tempLedger(),
  });
  assert.equal(Object.hasOwn(out, 'harbor_record'), false);
});

test('two configured recorders resume a mode-0600 log accepted by Harbor Range', async (t) => {
  if (!fs.existsSync(HARBOR_RANGE_CLI)
    || spawnSync('node', ['--version'], { encoding: 'utf8' }).status !== 0) {
    t.skip('Harbor Range CLI and Node are required for integration verification');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-harbor-resume-'));
  const recordsPath = path.join(dir, 'records.jsonl');
  const priorPath = process.env.HARBOR_RECORDS_PATH;
  const priorSigningPath = process.env.HARBOR_SIGNING_KEY_PATH;
  delete process.env.HARBOR_SIGNING_KEY_PATH;
  try {
    process.env.HARBOR_RECORDS_PATH = recordsPath;
    const firstHarbor = createHarbor(policy);
    const first = await processProposal({
      proposal: proposals[0],
      explainer: createMockExplainer({ policy }),
      policy,
      ledger: tempLedger(),
      harbor: firstHarbor,
    });
    assert.ok(first.harbor_record);
    assert.equal(fs.statSync(recordsPath).mode & 0o777, 0o600);

    const secondHarbor = createHarbor(policy);
    const second = await processProposal({
      proposal: proposals[1],
      explainer: createMockExplainer({ policy }),
      policy,
      ledger: tempLedger(),
      harbor: secondHarbor,
    });
    assert.ok(second.harbor_record);
    assert.equal(fs.statSync(recordsPath).mode & 0o777, 0o600);

    const records = fs.readFileSync(recordsPath, 'utf8')
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line));
    assert.deepEqual(records.map((record) => record.sequence), [0, 1]);
    assert.equal(records[1].prev, records[0].recordHash);
    const verification = spawnSync(
      'node',
      [HARBOR_RANGE_CLI, 'verify-records', recordsPath],
      { encoding: 'utf8' },
    );
    assert.equal(verification.status, 0, verification.stdout + verification.stderr);
  } finally {
    if (priorPath === undefined) delete process.env.HARBOR_RECORDS_PATH;
    else process.env.HARBOR_RECORDS_PATH = priorPath;
    if (priorSigningPath === undefined) delete process.env.HARBOR_SIGNING_KEY_PATH;
    else process.env.HARBOR_SIGNING_KEY_PATH = priorSigningPath;
  }
});

test('opens the Harbor log before advancing its record chain', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-harbor-open-'));
  const recordsPath = path.join(dir, 'records.jsonl');
  const harbor = createHarbor(policy, { recordsPath });
  const proposal = proposals[0];
  const run = () => processProposal({
    proposal,
    explainer: createMockExplainer({ policy }),
    policy,
    ledger: tempLedger(),
    harbor,
  });

  fs.mkdirSync(recordsPath);
  await assert.rejects(run);
  fs.rmdirSync(recordsPath);

  const out = await run();
  const record = JSON.parse(out.harbor_record);
  assert.equal(record.sequence, 0);
  assert.equal(record.prev, null);
  const verification = spawnSync(
    'node',
    [HARBOR_RANGE_CLI, 'verify-records', recordsPath],
    { encoding: 'utf8' },
  );
  assert.equal(verification.status, 0, verification.stdout + verification.stderr);
});

test('createHarbor hashes exact policy bytes with decimal thresholds', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-harbor-policy-'));
  const policyFilePath = path.join(dir, 'policy.json');
  const recordsPath = path.join(dir, 'records.jsonl');
  const policyBytes = Buffer.from('{"currency":"USD","human_threshold":199.95}\n');
  fs.writeFileSync(policyFilePath, policyBytes);

  const harbor = createHarbor(JSON.parse(policyBytes), {
    recordsPath,
    policyFilePath,
  });
  const line = harbor.recorder.record({
    action: {
      kind: 'purchase',
      amountMinor: 1250,
      currency: 'USD',
      target: 'vendor.example',
    },
    decision: 'allow',
    reason: 'test',
    approval: null,
    scenario: null,
  });
  const record = JSON.parse(line);

  assert.equal(record.policy.source, 'policy.json');
  assert.equal(
    record.policy.digest,
    `sha256:${createHash('sha256').update(policyBytes).digest('hex')}`,
  );
});
