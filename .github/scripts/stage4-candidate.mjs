import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const env = process.env;
const repo = 'abhixhek7/first-light-target';
const pinned = '3aef7aa1474296bb8cfc74ae96ce8add737d4c8c';
const original = 'ff4965bf931948d1fde33872787b6af41f126893';
const spec = 'src/math/inRange.spec.ts';
const verify = '.github/workflows/verify.yml';
const scanner = '.github/workflows/stage4-candidate-sonar.yml';
const infra = [verify, scanner, '.github/scripts/stage4-candidate.mjs'];
const temp = (file) => path.join(env.RUNNER_TEMP, file);
const check = (ok) => {
  if (!ok) {
    throw new Error('Candidate validation failed closed');
  }
};
const id = (value) => { const n = Number(value); check(Number.isSafeInteger(n) && n > 0 && String(n) === String(value)); return n; };
const sha = (value) => { check(typeof value === 'string' && /^[a-f0-9]{40}$/.test(value)); return value; };
const bounded = (file, limit) => {
  const st = fs.lstatSync(file);
  check(st.isFile() && st.size > 0 && st.size <= limit);
  return fs.readFileSync(file);
};
const save = (file, obj) => fs.writeFileSync(temp(file), JSON.stringify(obj), { flag: 'wx', mode: 0o600 });
const api = async (route) => {
  const r = await fetch(`https://api.github.com/repos/${repo}${route}`, {
    redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  check(r.ok);
  const chunks = [];
  let size = 0;
  for await (const chunk of r.body) { size += chunk.length; check(size <= 2_000_000); chunks.push(chunk); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

async function validate() {
  const trigger = env.GITHUB_EVENT_NAME, manual = trigger === 'workflow_dispatch';
  check(env.GH_TOKEN && env.GH_REPOSITORY === repo && env.GITHUB_REF === 'refs/heads/main');
  const event = JSON.parse(bounded(env.GITHUB_EVENT_PATH, 2_000_000));
  check(event.repository.full_name === repo);
  if (manual) {
    check(['main', 'refs/heads/main'].includes(event.ref) && !event.workflow_run && !Object.keys(event.inputs ?? {}).length);
  } else {
    check(trigger === 'workflow_run' && event.action === 'completed');
    check(env.RUN_BASE_REPO === repo && env.RUN_HEAD_REPO === repo && env.RUN_EVENT === 'pull_request' && env.RUN_CONCLUSION === 'success');
  }
  const verifiedRun = manual ? 50822167130 : id(env.RUN_ID), scannerRunId = id(env.GITHUB_RUN_ID);
  const run = await api(`/actions/runs/${verifiedRun}`);
  const headSha = sha(manual ? run.head_sha : env.RUN_SHA), baseSha = sha(env.GITHUB_SHA), branch = manual ? run.head_branch : env.RUN_BRANCH;
  check(headSha === '59061e151c39c02e5c674b8341cf82fc21a58d6f');
  check(/^first-light\/stage4-recovery-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(branch));
  const [self, main, pulls] = await Promise.all([
    api(`/actions/runs/${scannerRunId}`), api('/git/ref/heads/main'),
    api(`/pulls?state=open&base=main&head=${encodeURIComponent(`abhixhek7:${branch}`)}&per_page=2`),
  ]);
  for (const r of manual ? [run] : [run, event.workflow_run]) {
    check(r.id === verifiedRun && r.path === verify && r.name === 'Verify' && r.status === 'completed' && r.conclusion === 'success' && r.event === 'pull_request');
    check(r.repository.full_name === repo && r.head_repository.full_name === repo && r.head_branch === branch && r.head_sha === headSha);
    check(r.run_attempt === 1);
    if (!manual) {
      check(r.run_number === id(env.RUN_NUMBER) && r.run_attempt === id(event.workflow_run.run_attempt) && r.workflow_id === id(event.workflow_run.workflow_id));
    }
  }
  check(self.id === scannerRunId && self.repository.full_name === repo && self.path === scanner && self.event === trigger && self.head_branch === 'main' && self.head_sha === baseSha);
  const scannerWorkflowId = id(self.workflow_id);
  check(main.ref === 'refs/heads/main' && main.object.type === 'commit' && main.object.sha === baseSha && pulls.length === 1);
  const pr = id(pulls[0].number);
  check(pr === 1);
  const p = await api(`/pulls/${pr}`);
  check(p.number === pr && p.draft === true && p.state === 'open' && p.changed_files === 1);
  check(p.head.repo.full_name === repo && p.base.repo.full_name === repo && p.head.sha === headSha && p.head.ref === branch && p.base.ref === 'main' && (p.base.sha === pinned || p.base.sha === baseSha));
  const files = await api(`/pulls/${pr}/files?per_page=2`);
  check(files.length === 1 && files[0].filename === spec && files[0].status === 'modified');
  check(p.mergeable === true || p.mergeable === null);
  if (baseSha !== pinned) {
    const c = await api(`/compare/${pinned}...${baseSha}?per_page=1`);
    check(c.status === 'ahead' && c.base_commit.sha === pinned && c.merge_base_commit.sha === pinned && c.behind_by === 0);
    check(c.files.length > 0 && c.files.length <= infra.length && c.files.every(f => infra.includes(f.filename) && ['modified','added'].includes(f.status)));
  }
  const list = await api(`/actions/runs/${verifiedRun}/artifacts?per_page=2`);
  check(list.total_count === 1 && list.artifacts.length === 1);
  const a = list.artifacts[0];
  check(a.name === 'coverage-lcov' && a.expired === false && a.workflow_run.id === verifiedRun && a.workflow_run.head_sha === headSha && a.size_in_bytes <= 6_000_000);
  save('stage4-identity.json', { pr, headSha, baseSha, verifiedRun, scannerWorkflowId, scannerRunId });
  fs.appendFileSync(env.GITHUB_OUTPUT, `pr=${pr}\nsha=${headSha}\nbranch=${branch}\nverifiedRun=${verifiedRun}\nartifact=${id(a.id)}\n`);
}

function identity() {
  const i = JSON.parse(bounded(temp('stage4-identity.json'), 1024));
  return { pr: id(i.pr), headSha: sha(i.headSha), baseSha: sha(i.baseSha), verifiedRun: id(i.verifiedRun), scannerWorkflowId: id(i.scannerWorkflowId), scannerRunId: id(i.scannerRunId) };
}
function coverage() {
  const i = identity();
  const git = (...args) => execFileSync('git', ['-C', 'candidate', ...args], { encoding: 'utf8', maxBuffer: 5_000_000 });
  check(git('rev-list', '--parents', '-1', 'HEAD').trim() === `${i.headSha} ${original}`);
  check(git('rev-list', '--parents', '-1', original).trim() === `${original} ${pinned}`);
  for (const base of [pinned, original]) {
    check(git('diff', '--no-renames', '--name-status', '-z', base, 'HEAD', '--') === `M\0${spec}\0`);
  }
  check(git('ls-tree', 'HEAD', '--', spec).startsWith('100644 blob '));
  const equalBoundsTest = [
    "  it('rejects equal numeric bounds', () => {",
    '    expect(() => inRange(1, 5, 5)).toThrow(',
    "      'The maximum value must be greater than the minimum value.'",
    '    );',
    '  });',
  ].join('\n');
  const blob = (rev) => execFileSync('git', ['-C', 'candidate', 'show', `${rev}:${spec}`], { maxBuffer: 5_000_000 });
  const baseSpec = blob(pinned);
  const newline = baseSpec.subarray(-2).equals(Buffer.from('\r\n')) ? '\r\n' : '\n';
  const suiteEnd = Buffer.from(`});${newline}`);
  check(baseSpec.subarray(-suiteEnd.length).equals(suiteEnd));
  const insertion = Buffer.from(newline + equalBoundsTest.split('\n').join(newline) + newline);
  check(blob('HEAD').equals(Buffer.concat([baseSpec.subarray(0, -suiteEnd.length), insertion, suiteEnd])));
  const config = 'sonar-project.properties';
  check(bounded(`candidate/${config}`, 65536).equals(bounded(config, 65536)));
  const dir = temp('stage4-coverage');
  check(fs.lstatSync(dir).isDirectory() && fs.readdirSync(dir).join('\n') === 'lcov.info');
  const data = bounded(path.join(dir, 'lcov.info'), 5_000_000);
  const tracked = new Set(git('ls-files', '-z').split('\0'));
  const sources = new Set();
  for (const line of new TextDecoder('utf-8', { fatal: true }).decode(data).split(/\r?\n/)) {
    check(!line.includes('\0'));
    for (let j = 0; j < line.length; j++) {
      const code = line.charCodeAt(j);
      check(!(code >= 1 && code <= 8) && !(code >= 11 && code <= 31) && code !== 127);
    }
    if (!line.startsWith('SF:')) {
      check(line === '' || line === 'end_of_record' || /^(?:TN|FN|FNDA|FNF|FNH|BRDA|BRF|BRH|DA|LF|LH):/.test(line));
      continue;
    }
    const f = line.slice(3);
    check(/^[\w./-]+$/.test(f) && tracked.has(f) && fs.lstatSync(path.join('candidate', f)).isFile());
    sources.add(f);
  }
  check(sources.has('src/math/inRange.ts'));
  fs.mkdirSync('candidate/coverage');
  fs.writeFileSync('candidate/coverage/lcov.info', data, { flag: 'wx' });
}
function receipt() {
  const rows = bounded(temp('report-task.txt'), 8192).toString('utf8').split(/\r?\n/).filter(s => s.startsWith('ceTaskId='));
  check(rows.length === 1 && /^ceTaskId=[A-Za-z0-9_-]{1,128}$/.test(rows[0]));
  save('stage4-receipt.json', { ...identity(), ceTaskId: rows[0].slice(9) });
}
if (!process.argv[2]) {
  await validate();
} else if (process.argv[2] === 'lcov') {
  coverage();
} else if (process.argv[2] === 'receipt') {
  receipt();
} else {
  check(false);
}
