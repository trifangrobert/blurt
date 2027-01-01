import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const SOURCE = path.resolve(import.meta.dirname, '../src/fetcher');
/** Runs update.sh with a local copy of the repo, and stand-ins that write down what podman and systemctl were asked. */
function update(args: string[], { build = 0, works = 0, answers = '401', first = false } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'blurt-update-')), at = (...p: string[]) => path.join(dir, ...p);
  try {
    for (const d of ['bin', 'here', 'repo/src', 'tmp']) mkdirSync(at(d), { recursive: true });
    cpSync(SOURCE, at('repo/src/fetcher'), { recursive: true });
    for (const f of ['run.sh', 'update.sh', 'blurt-fetcher.service', 'blurt-fetcher-update.service', 'blurt-fetcher-update.timer']) cpSync(path.join(SOURCE, f), at('here', f));
    writeFileSync(at('here/run.sh'), 'changed here');
    const env = { PATH: `${at('bin')}:${process.env.PATH}`, HOME: dir, TMPDIR: at('tmp'), LOG: at('log'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.file://${at('repo')}.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/trifangrobert/blurt.git' } as unknown as NodeJS.ProcessEnv;
    const git = (...a: string[]) => execFileSync('git', ['-C', at('repo'), '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { env, stdio: 'pipe' });
    git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-q', '-m', 'On main');
    git('switch', '-q', '-c', 'some/branch'); git('commit', '-q', '--allow-empty', '-m', 'On the branch'); git('switch', '-q', 'main');
    const stub = (name: string, text: string) => { writeFileSync(at('bin', name), `#!/bin/sh\n${text}\n`); chmodSync(at('bin', name), 0o755); };
    stub('podman', `echo "podman $*" >> "$LOG"\ncase "$1 $2" in build*) exit ${build};; run*) exit ${works};; "tag blurt-fetcher:latest") exit ${first ? 1 : 0};; esac`);
    stub('systemctl', 'echo "systemctl $*" >> "$LOG"');
    stub('curl', `printf ${answers}`); stub('flock', ''); stub('sleep', '');
    const r = spawnSync('sh', [at('here/update.sh'), ...args], { env, encoding: 'utf8' });
    const log = existsSync(at('log')) ? readFileSync(at('log'), 'utf8') : '';
    return { status: r.status, out: r.stdout + r.stderr, log, restarts: log.split('systemctl --user restart blurt-fetcher').length - 1, left: execFileSync('ls', [at('tmp')], { encoding: 'utf8' }), run: readFileSync(at('here/run.sh'), 'utf8') };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
test('updates to main with everything new, or to a branch', () => {
  const main = update([]), branch = update(['some/branch']);
  assert.equal(main.status, 0, main.out);
  assert.match(main.out, /Building main, \w+ On main/);
  assert.match(main.log, /podman build --pull --no-cache /);
  assert.equal(branch.status, 0, branch.out);
  assert.match(branch.out, /Building some\/branch, \w+ On the branch/);
  assert.doesNotMatch(branch.log, /--no-cache/);
  for (const r of [main, branch]) {
    assert.match(r.log, /tag blurt-fetcher:latest blurt-fetcher:before\npodman tag blurt-fetcher:new blurt-fetcher:latest\nsystemctl/);
    assert.equal(r.restarts, 1);
    assert.equal(r.left, '');
    // What runs outside the container is only mentioned.
    assert.match(r.out, /copy it yourself if you want it: run\.sh\nDone/);
    assert.equal(r.run, 'changed here');
  }
  assert.equal(update([], { first: true }).status, 0);
});
test('the old version stays when the new one is no good', () => {
  for (const [args, how] of [[['no-such-branch'], {}], [[], { build: 1 }], [[], { works: 1 }]] as const) {
    const r = update([...args], how);
    assert.notEqual(r.status, 0);
    assert.equal(r.restarts, 0);
    assert.doesNotMatch(r.log, /podman tag/);
    assert.equal(r.left, '');
  }
  const r = update([], { answers: '000' });
  assert.equal(r.status, 1);
  assert.equal(r.restarts, 2);
  assert.match(r.log, /tag blurt-fetcher:before blurt-fetcher:latest\nsystemctl --user restart blurt-fetcher\n/);
});
