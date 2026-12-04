import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../build.mjs', import.meta.url));
const sample = {
  portalOrigin: 'https://inboxes.example.com',
  mailboxes: [
    { name: 'Ops & <Team>', url: 'https://ops-mail.example.com/' },
    { name: 'Support', url: 'https://support-mail.example.com/webmail/', openUrl: 'https://support.example.net/' },
  ],
};

async function runBuild(t, config) {
  const temp = await realpath(tmpdir());
  const work = await mkdtemp(join(temp, 'dual-mailbox-test-'));
  assert.equal(dirname(await realpath(work)), temp);
  t.after(() => rm(work, { recursive: true, force: true }));
  const input = join(work, 'config.json');
  const output = join(work, 'dist');
  await writeFile(input, JSON.stringify(config));
  const result = spawnSync(process.execPath, [cli, input, output], { encoding: 'utf8' });
  return { result, output };
}

test('the CLI builds one page with two isolated webmail origins and exact CSP', async (t) => {
  const { result, output } = await runBuild(t, sample);
  assert.equal(result.status, 0, result.stderr);
  const index = await readFile(join(output, 'site', 'index.html'), 'utf8');
  const styles = await readFile(join(output, 'site', 'screen.css'), 'utf8');
  const portal = await readFile(join(output, 'nginx', 'portal-headers.conf'), 'utf8');
  const webmail = await readFile(join(output, 'nginx', 'webmail-frame-ancestors.conf'), 'utf8');

  assert.deepEqual([...index.matchAll(/<iframe\b[^>]*\bsrc="([^"]+)"/g)].map((match) => match[1]),
    ['https://ops-mail.example.com/', 'https://support-mail.example.com/webmail/']);
  assert.equal((index.match(/sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-downloads"/g) || []).length, 2);
  assert.match(index, /Ops &amp; &lt;Team&gt;/);
  assert.match(index, /href="https:\/\/support\.example\.net\/" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(index, /<script\b|<form\b/);
  assert.match(styles, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /@media \(max-width: 940px\)/);
  assert.match(portal, /frame-src https:\/\/ops-mail\.example\.com https:\/\/support-mail\.example\.com; frame-ancestors 'none'/);
  assert.match(portal, /form-action 'none'/);
  assert.equal(webmail.trim(), 'add_header Content-Security-Policy "frame-ancestors https://inboxes.example.com" always;');
});

for (const [name, change, error] of [
  ['shared origin', (c) => { c.mailboxes[1].url = c.mailboxes[0].url; }, /distinct origins/],
  ['portal origin reused', (c) => { c.mailboxes[0].url = c.portalOrigin; }, /distinct origins/],
  ['insecure webmail URL', (c) => { c.mailboxes[0].url = 'http://ops-mail.example.com/'; }, /HTTPS URL/],
  ['URL with embedded credentials', (c) => { c.mailboxes[0].url = 'https://example:test@ops-mail.example.com/'; }, /HTTPS URL/],
  ['one mailbox', (c) => { c.mailboxes.pop(); }, /exactly two/],
]) {
  test(`the CLI rejects ${name}`, async (t) => {
    const config = structuredClone(sample);
    change(config);
    const { result } = await runBuild(t, config);
    assert.equal(result.status, 1);
    assert.match(result.stderr, error);
  });
}
