import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../.github/scripts/stage4-candidate.mjs';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }));
const repo = 'abhixhek7/first-light-target';
const repository = { full_name: repo };
const headSha = '59061e151c39c02e5c674b8341cf82fc21a58d6f';
const pinned = '3aef7aa1474296bb8cfc74ae96ce8add737d4c8c';
const original = 'ff4965bf931948d1fde33872787b6af41f126893';
const baseSha = 'b'.repeat(40);
const verifiedRun = 50822167130;
const branch = 'first-light/stage4-recovery-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const source = 'src/math/inRange.ts';
const spec = 'src/math/inRange.spec.ts';
const identity = { pr: 1, headSha, baseSha, verifiedRun, scannerWorkflowId: 7, scannerRunId: 42 };
const lcov = `SF:${source}\nDA:1,1\nend_of_record\n`;
const previous = process.cwd();
let root, verified;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'stage4-'));
  process.chdir(root);
  for (const [key, value] of Object.entries({
    GH_TOKEN: 'fixture',
    GH_REPOSITORY: repo,
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_RUN_ID: '42',
    GITHUB_SHA: baseSha,
    RUNNER_TEMP: root,
    GITHUB_OUTPUT: path.join(root, 'output'),
    GITHUB_EVENT_PATH: path.join(root, 'event'),
  })) {
    vi.stubEnv(key, value);
  }
  fs.writeFileSync('event', JSON.stringify({ ref: 'main', repository }));
  verified = {
    id: verifiedRun,
    path: '.github/workflows/verify.yml',
    name: 'Verify',
    status: 'completed',
    conclusion: 'success',
    event: 'pull_request',
    repository,
    head_repository: repository,
    head_branch: branch,
    head_sha: headSha,
    run_attempt: 1,
  };
  const routes = new Map(
    Object.entries({
      [`/actions/runs/${verifiedRun}`]: verified,
      '/actions/runs/42': {
        id: 42,
        repository,
        path: '.github/workflows/stage4-candidate-sonar.yml',
        event: 'workflow_dispatch',
        head_branch: 'main',
        head_sha: baseSha,
        workflow_id: 7,
      },
      '/git/ref/heads/main': { ref: 'refs/heads/main', object: { type: 'commit', sha: baseSha } },
      [`/pulls?state=open&base=main&head=${encodeURIComponent(`abhixhek7:${branch}`)}&per_page=2`]: [{ number: 1 }],
      '/pulls/1': {
        number: 1,
        draft: true,
        state: 'open',
        changed_files: 1,
        mergeable: null,
        head: { repo: repository, sha: headSha, ref: branch },
        base: { repo: repository, sha: baseSha, ref: 'main' },
      },
      '/pulls/1/files?per_page=2': [{ filename: spec, status: 'modified' }],
      [`/compare/${pinned}...${baseSha}?per_page=1`]: {
        status: 'ahead',
        base_commit: { sha: pinned },
        merge_base_commit: { sha: pinned },
        behind_by: 0,
        files: [{ filename: 'tests/stage4-candidate.test.mjs', status: 'added' }],
      },
      [`/actions/runs/${verifiedRun}/artifacts?per_page=2`]: {
        total_count: 1,
        artifacts: [{ id: 8, name: 'coverage-lcov', expired: false, workflow_run: verified, size_in_bytes: 100 }],
      },
    })
  );
  vi.stubGlobal('fetch', async url => {
    const prefix = `https://api.github.com/repos/${repo}`;
    expect(url.startsWith(prefix)).toBe(true);
    expect(routes.has(url.slice(prefix.length))).toBe(true);
    return new Response(JSON.stringify(routes.get(url.slice(prefix.length))));
  });
});
afterEach(() => {
  process.chdir(previous);
  fs.rmSync(root, { recursive: true });
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  execFileSync.mockReset();
});

function checkout(data, nl = '\n') {
  fs.mkdirSync('candidate/src/math', { recursive: true });
  fs.writeFileSync(`candidate/${source}`, '');
  for (const prefix of ['', 'candidate/']) {
    fs.writeFileSync(`${prefix}sonar-project.properties`, 'fixture');
  }
  fs.mkdirSync('stage4-coverage');
  fs.writeFileSync('stage4-coverage/lcov.info', data);
  const end = `});${nl}`;
  const added = [
    '',
    "  it('rejects equal numeric bounds', () => {",
    '    expect(() => inRange(1, 5, 5)).toThrow(',
    "      'The maximum value must be greater than the minimum value.'",
    '    );',
    '  });',
    '',
  ].join(nl);
  const outputs = new Map([
    ['rev-list --parents -1 HEAD', `${headSha} ${original}`],
    [`rev-list --parents -1 ${original}`, `${original} ${pinned}`],
    ...[original, pinned].map(base => [`diff --no-renames --name-status -z ${base} HEAD --`, `M\0${spec}\0`]),
    [`ls-tree HEAD -- ${spec}`, '100644 blob fixture'],
    [`show ${pinned}:${spec}`, Buffer.from(end)],
    [`show HEAD:${spec}`, Buffer.from(added + end)],
    ['ls-files -z', `${source}\0`],
  ]);
  execFileSync.mockImplementation((file, args, options) => {
    expect(file).toBe('/usr/bin/git');
    expect(options).toMatchObject({ cwd: path.resolve('candidate'), shell: false, maxBuffer: 5_000_000 });
    expect(options.env).toEqual({ PATH: '/usr/bin:/bin', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' });
    expect(outputs.has(args.join(' '))).toBe(true);
    return outputs.get(args.join(' '));
  });
}

it.each(['\n', '\r\n'])('validates, copies exact LCOV and records scanner identity with %j blobs', async nl => {
  await run();
  expect(fs.readFileSync('output', 'utf8')).toBe(
    `pr=1\nsha=${headSha}\nbranch=${branch}\nverifiedRun=${verifiedRun}\nartifact=8\n`
  );
  checkout(lcov, nl);
  await run('lcov');
  expect(fs.readFileSync('candidate/coverage/lcov.info', 'utf8')).toBe(lcov);
  fs.writeFileSync('report-task.txt', 'serverUrl=unused\r\nceTaskId=task_123-4\r\n');
  await run('receipt');
  expect(JSON.parse(fs.readFileSync('stage4-receipt.json'))).toEqual({ ...identity, ceTaskId: 'task_123-4' });
});
it.each([{ head_sha: baseSha }, { run_attempt: 2 }, { head_repository: { full_name: 'other/repo' } }])(
  'rejects Verify drift %j',
  async change => {
    Object.assign(verified, change);
    await expect(run()).rejects.toThrow('failed closed');
    expect(fs.existsSync('stage4-identity.json')).toBe(false);
  }
);
it.each(['SF:untracked.ts', 'TN:no sources', 'DA:1,1\0', 'TN:\x01', 'unknown'])(
  'rejects invalid coverage %j',
  async data => {
    await run();
    checkout(data);
    await expect(run('lcov')).rejects.toThrow('failed closed');
    expect(fs.existsSync('candidate/coverage')).toBe(false);
  }
);
it.each(['ceTaskId=bad!', 'ceTaskId=a\nceTaskId=b', 'task=missing'])('rejects invalid receipt %j', async data => {
  await run();
  fs.writeFileSync('report-task.txt', data);
  await expect(run('receipt')).rejects.toThrow('failed closed');
  expect(fs.existsSync('stage4-receipt.json')).toBe(false);
});
