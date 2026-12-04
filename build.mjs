import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function httpsUrl(value, field) {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  // Host and path are rendered into Nginx header values and HTML attributes.
  if (!url || url.protocol !== 'https:' || url.username || url.password ||
      /[?#]/.test(url.href) || !/^[a-z0-9.-]+$/i.test(url.hostname)) {
    throw new Error(`${field} must be an HTTPS URL with a DNS hostname, without credentials, a query or a fragment.`);
  }
  return url;
}

export async function loadConfig(path) {
  const config = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
  if (!Array.isArray(config?.mailboxes) || config.mailboxes.length !== 2) {
    throw new Error('mailboxes must contain exactly two entries.');
  }
  const portal = httpsUrl(config.portalOrigin, 'portalOrigin');
  if (portal.pathname !== '/') throw new Error('portalOrigin must not include a path.');

  const mailboxes = config.mailboxes.map((entry, i) => {
    const key = `mailboxes[${i}]`;
    const url = httpsUrl(entry?.url, `${key}.url`);
    if (!url.pathname.endsWith('/')) throw new Error(`${key}.url must be the canonical webmail URL ending in /.`);
    const openUrl = entry.openUrl === undefined ? url : httpsUrl(entry.openUrl, `${key}.openUrl`);
    if (entry.name !== undefined && (typeof entry.name !== 'string' || !entry.name.trim())) {
      throw new Error(`${key}.name must be non-empty text when supplied.`);
    }
    return { url, openUrl, name: entry.name?.trim() ?? `Mailbox ${i + 1}` };
  });

  if (new Set([portal.origin, ...mailboxes.map(({ url }) => url.origin)]).size !== 3) {
    throw new Error('The portal and both webmails must use distinct origins.');
  }
  return { portalOrigin: portal.origin, mailboxes };
}

export const portalPolicy = ({ mailboxes }) =>
  `default-src 'none'; style-src 'self'; frame-src ${mailboxes.map(({ url }) => url.origin).join(' ')}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;

export const webmailPolicy = ({ portalOrigin }) => `frame-ancestors ${portalOrigin}`;

export const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

async function build(configPath, output) {
  const config = await loadConfig(configPath);
  const source = new URL('./src/', import.meta.url);
  const template = await readFile(new URL('index.html.tpl', source), 'utf8');
  const site = join(output, 'site');
  const nginx = join(output, 'nginx');
  const values = {};
  config.mailboxes.forEach(({ name, url, openUrl }, i) => {
    values[`NAME_${i}`] = name;
    values[`HOST_${i}`] = url.host;
    values[`FRAME_${i}`] = url.href;
    values[`OPEN_${i}`] = openUrl.href;
  });
  const index = template.replace(/\{\{([A-Z]+_[01])\}\}/g, (_, key) => escapeHtml(values[key]));

  await mkdir(site, { recursive: true });
  await mkdir(nginx, { recursive: true });
  await writeFile(join(site, 'index.html'), index);
  await copyFile(new URL('screen.css', source), join(site, 'screen.css'));
  await writeFile(join(nginx, 'portal-headers.conf'), [
    `add_header Content-Security-Policy "${portalPolicy(config)}" always;`,
    'add_header Referrer-Policy no-referrer always;',
    'add_header X-Content-Type-Options nosniff always;',
    'add_header X-Frame-Options DENY always;',
    '',
  ].join('\n'));
  await writeFile(join(nginx, 'webmail-frame-ancestors.conf'),
    `add_header Content-Security-Policy "${webmailPolicy(config)}" always;\n`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [config = 'config.json', output = 'dist'] = process.argv.slice(2);
  try {
    await build(config, output);
    console.log(`Built ${join(output, 'site')} and ${join(output, 'nginx')}`);
  } catch (error) {
    console.error(`Build failed: ${error.message}`);
    process.exitCode = 1;
  }
}
