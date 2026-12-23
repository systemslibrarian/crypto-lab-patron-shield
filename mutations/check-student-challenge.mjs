/**
 * Student Attack Challenge: every mutation below breaks the CHALLENGER or the
 * CHECKER (never the display), and each must be caught by a named owning
 * assertion in an executed test. Syntax, import and unrelated runtime failures
 * do not count. Adapted from crypto-lab-nonce-collision's runner of the same
 * name; the restored source must pass the same tests it passed before.
 *
 * Writes test-results/student-challenge-mutations.json as evidence.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'patron-shield-challenge-mutations-'));
const C = "src/pir-challenge.ts";
const TESTS = ["src/pir-challenge.test.ts"];
const digest = (text) => createHash('sha256').update(text).digest('hex');
const originals = Object.fromEntries([C].map((file) => [file, readFileSync(join(root, file), 'utf8')]));
const lockedRunner = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages['node_modules/crypto-lab-hidden-bit'];

/** Each mutation names the test title that must fail with an assertion. */
const owners = {
  "inverted scorer": "forms S' = S XOR e_i for the coin's book, which the lab's collusion recovery names",
  "reversed worlds": "forms S' = S XOR e_i for the coin's book, which the lab's collusion recovery names",
  "fixed coin": "forms S' = S XOR e_i for the coin's book, which the lab's collusion recovery names",
  "single server sees S too": "shows server 2 only S' unless the servers collude",
  "uniform mask biased": "gives identical views in both worlds when S is uniform",
  "biased mask at 1/2": "draws a uniform 8-bit mask, or sets each bit with probability exactly 1/4",
  "second query permitted": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "equal books accepted": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "forgotten sticky failure": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "game stays open after finish": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "malformed object accepted": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "out-of-range index accepted": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "negative index accepted": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "invalid answer accepted": "refuses malformed queries with exact messages, once only, and failures are fatal",
  "fixed mask": "draws a fresh coin and mask from Web Crypto in every game",
  "web platform not random": "draws a fresh coin and mask from Web Crypto in every game",
  "missing key accepted": "checks the query's shape, then each book number, then that they differ, then the one-query rule",
  "fractional book accepted": "checks the query's shape, then each book number, then that they differ, then the one-query rule",
  "outcome names the wrong book": "reports the result, the books and the masks after the game, as the kit does",
  "record shows the wrong mask": "reports the result, the books and the masks after the game, as the kit does",
};

/** [name, [[file, before, after], ...]] — each anchor must occur exactly once. */
const mutations = [
  ["inverted scorer", [[C, "won: guess === bit,", "won: guess !== bit,"]]],
  ["reversed worlds", [[C, "const maskSPrime = bit === 1 ? prime1 : prime0;", "const maskSPrime = bit === 0 ? prime1 : prime0;"]]],
  ["fixed coin", [[C, "const bit = (fresh(platform, 1)[0]! & 1) as 0 | 1;", "const bit = ((fresh(platform, 1)[0]! & 0) + 1) as 0 | 1;"]]],
  ["single server sees S too", [[C, ": { dbSize: DB_SIZE, maskSPrime };", ": { dbSize: DB_SIZE, maskSPrime, maskS };"]]],
  ["uniform mask biased", [[C, "return fresh(platform, 1)[0]! & lowBitsMask(DB_SIZE);", "return fresh(platform, 1)[0]! & lowBitsMask(DB_SIZE - 1);"]]],
  ["biased mask at 1/2", [[C, "((b & 3) === 3 ? m | (1 << j) : m)", "((b & 1) === 1 ? m | (1 << j) : m)"]]],
  ["second query permitted", [[C, "if (used >= 1) throw", "if (used >= 2) throw"]]],
  ["equal books accepted", [[C, "if (i0 === i1) throw", "if (i0 === i1 && i0 === -1) throw"]]],
  ["forgotten sticky failure", [[C, "if (failure) throw failure;", "if (false) throw failure;"]]],
  ["game stays open after finish", [[C, "if (closed) throw new Error(PIR_MESSAGES.closed);", "if (closed && failure) throw new Error(PIR_MESSAGES.closed);"]]],
  ["malformed object accepted", [[C, "if (typeof raw !== \"object\" || raw === null || Array.isArray(raw)) throw", "if (false && (typeof raw !== \"object\" || raw === null || Array.isArray(raw))) throw"]]],
  ["out-of-range index accepted", [[C, "i >= DB_SIZE", "i > DB_SIZE"]]],
  ["negative index accepted", [[C, "i < 0", "i < -1"]]],
  ["invalid answer accepted", [
    [C, "if (raw !== 0 && raw !== 1) return fail", "if (raw !== 0 && raw !== 1 && raw !== 2) return fail"],
    [C, "    return raw;", "    return raw as 0 | 1;"],
  ]],
  ["fixed mask", [[C, "return fresh(platform, 1)[0]! & lowBitsMask(DB_SIZE);", "return (fresh(platform, 1)[0]! & 0) | lowBitsMask(DB_SIZE);"]]],
  ["web platform not random", [[C, "randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n))", "randomBytes: (n) => new Uint8Array(n)"]]],
  ["missing key accepted", [[C, "if (!has(raw, \"i0\") || !has(raw, \"i1\")) throw", "if (!has(raw, \"i0\") && !has(raw, \"i1\")) throw"]]],
  ["fractional book accepted", [[C, "!Number.isInteger(i) ||", ""]]],
  ["outcome names the wrong book", [[C, "(book ${bit === 1 ? pair.i1 : pair.i0})", "(book ${pair.i0})"]]],
  ["record shows the wrong mask", [[C, "const prime = `maskSPrime=${maskSPrime}", "const prime = `maskSPrime=${maskS}"]]],
];

const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: 0,
  baselineBuildPassed: false,
  validationCommand: 'npm run build',
  baselineBundle: null,
  sources: Object.fromEntries(Object.entries(originals).map(([file, text]) => [file, digest(text)])),
  testsSha256: Object.fromEntries(TESTS.map((file) => [file, digest(readFileSync(join(root, file), 'utf8'))])),
  runnerSha256: digest(readFileSync(fileURLToPath(import.meta.url), 'utf8')),
  sharedRunner: { resolved: lockedRunner.resolved, integrity: lockedRunner.integrity },
  mutations: [],
  restoredPassed: 0,
  restored: false,
  allKilled: false,
};

function requireBuild(label) {
  const result = spawnSync('npm', ['run', 'build'], { cwd: temporary, encoding: 'utf8', timeout: 300_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${label} did not typecheck and build: ${result.error ?? result.stdout + result.stderr}`);
}

function productionBundle() {
  const assets = join(temporary, 'dist', 'assets');
  const candidates = readdirSync(assets)
    .filter((name) => /^index-[A-Za-z0-9_-]+\.js$/.test(name))
    .map((name) => join(assets, name))
    .filter((file) => statSync(file).isFile());
  if (candidates.length !== 1) throw new Error(`Expected one production index bundle; found ${candidates.length}.`);
  return { file: candidates[0].slice(temporary.length + 1), sha256: digest(readFileSync(candidates[0])) };
}

function runTests() {
  const reportPath = join(temporary, 'mutation-test-report.json');
  rmSync(reportPath, { force: true });
  const result = spawnSync(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'run', ...TESTS, '--reporter=json', `--outputFile=${reportPath}`, '--maxWorkers=2'], {
    cwd: temporary, encoding: 'utf8', timeout: 600_000, maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  let report;
  try { report = JSON.parse(readFileSync(reportPath, 'utf8')); }
  catch { throw new Error(`Vitest did not return a test report: ${result.stderr}\n${result.stdout.slice(-1500)}`); }
  const failedAssertions = report.testResults.flatMap((file) => file.assertionResults
    .filter((test) => test.status === 'failed')
    .map((test) => ({ name: test.fullName, messages: test.failureMessages })));
  return { code: result.status, report, failedAssertions };
}

const restoreAll = () => { for (const [file, text] of Object.entries(originals)) writeFileSync(join(temporary, file), text); };
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report']);

try {
  cpSync(root, temporary, { recursive: true, filter: (src) => !SKIP.has(src.slice(root.length + 1).split(/[\\/]/)[0]) });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  requireBuild('Baseline');
  evidence.baselineBuildPassed = true;
  const baselineBundle = productionBundle();
  evidence.baselineBundle = baselineBundle;
  const baseline = runTests();
  if (baseline.code !== 0 || baseline.report.numPassedTests < 1) throw new Error('Baseline tests must pass before checking mutations.');
  evidence.baselinePassed = baseline.report.numPassedTests;
  console.log(`Baseline: ${baseline.report.numPassedTests} tests passed.`);
  for (const [name, edits] of mutations) {
    restoreAll();
    for (const [file, before, after] of edits) {
      const current = readFileSync(join(temporary, file), 'utf8');
      if (current.split(before).length !== 2) throw new Error(`Mutation anchor must occur exactly once: ${name}`);
      writeFileSync(join(temporary, file), current.replace(before, after));
    }
    requireBuild(`Mutation ${name}`);
    const mutatedBundle = productionBundle();
    if (mutatedBundle.sha256 === baselineBundle.sha256) throw new Error(`Mutation ${name} did not change the production bundle.`);
    const result = runTests();
    if (result.code === 0) throw new Error(`SURVIVED: ${name}`);
    const owner = result.failedAssertions.find((test) => test.name.endsWith(owners[name]));
    if (!owner || !owner.messages.some((message) => /AssertionError|promise resolved .*instead of rejecting|expected .* to (throw|be|equal)/s.test(message))) {
      throw new Error(`Mutation ${name} did not fail its named owning assertion (${owners[name]}); failures were: ${result.failedAssertions.map((t) => t.name).join(' | ')}`);
    }
    evidence.mutations.push({
      name,
      owner: owner.name,
      failureMessages: owner.messages.map((m) => m.slice(0, 600)),
      otherFailures: result.failedAssertions.filter((t) => t !== owner).map((t) => t.name),
      typecheckPassed: true,
      buildPassed: true,
      baselineBundleSha256: baselineBundle.sha256,
      mutatedBundleSha256: mutatedBundle.sha256,
      mutatedSha256: Object.fromEntries(edits.map(([file]) => [file, digest(readFileSync(join(temporary, file), 'utf8'))])),
      killed: true,
    });
    console.log(`KILLED: ${name} (${owner.name}).`);
  }
  restoreAll();
  requireBuild('Restoration');
  const restoredBundle = productionBundle();
  const restored = runTests();
  evidence.restoredPassed = restored.report.numPassedTests;
  evidence.restored = restored.code === 0 && evidence.restoredPassed === evidence.baselinePassed
    && Object.entries(originals).every(([file, text]) => digest(readFileSync(join(temporary, file), 'utf8')) === digest(text)
      && digest(readFileSync(join(root, file), 'utf8')) === digest(text));
  evidence.restoredBundle = restoredBundle;
  evidence.restoredBundleMatchesBaseline = restoredBundle.sha256 === baselineBundle.sha256;
  evidence.restored &&= evidence.restoredBundleMatchesBaseline;
  if (!evidence.restored) throw new Error('The restored tests or original source integrity check failed.');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.log(`All ${mutations.length} challenger and checker mutations were detected by executed tests; restored source passes ${evidence.restoredPassed} tests.`);
} finally {
  mkdirSync(join(root, 'test-results'), { recursive: true });
  writeFileSync(join(root, 'test-results/student-challenge-mutations.json'), JSON.stringify(evidence, null, 2) + '\n');
  rmSync(temporary, { recursive: true, force: true });
}
