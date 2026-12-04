import { escapeHtml, loadConfig, portalPolicy, webmailPolicy } from './build.mjs';

async function get(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

async function verify(config) {
  const portal = await get(`${config.portalOrigin}/`);
  const html = await portal.text();
  const csp = portal.headers.get('content-security-policy') ?? '';
  const frames = [...html.matchAll(/<iframe\b[^>]*\bsrc="([^"]+)"/g)].map((match) => match[1]);
  const expected = config.mailboxes.map(({ url }) => escapeHtml(url.href));
  if (frames.length !== 2 || frames.some((url, i) => url !== expected[i]) || !csp.includes(portalPolicy(config))) {
    throw new Error('The deployed portal HTML or Content-Security-Policy does not match this configuration.');
  }
  const styles = await get(`${config.portalOrigin}/screen.css`);
  if (!styles.headers.get('content-type')?.startsWith('text/css')) {
    throw new Error('The portal must serve /screen.css as text/css.');
  }
  console.log('Portal: HTTPS, two configured frames, CSS and CSP verified.');

  for (const { url } of config.mailboxes) {
    const page = await get(url);
    const ancestors = (page.headers.get('content-security-policy') ?? '').split(/[,;]/)
      .map((entry) => entry.trim()).filter((entry) => /^frame-ancestors(?:\s|$)/i.test(entry));
    if (ancestors.length === 0 || ancestors.some((entry) => entry !== webmailPolicy(config))) {
      throw new Error(`${url}: add the exact portal frame-ancestors policy and remove any conflicting frame-ancestors directive on this dedicated webmail host.`);
    }
    const app = await (await get(new URL('?/AppData/', url))).json();
    if (app.Auth !== false || app.System?.webPath !== url.pathname) {
      throw new Error(`${url}: expected the signed-out SnappyMail bootstrap for ${url.pathname}.`);
    }
    console.log(`${url}: embedding policy and SnappyMail sign-in bootstrap verified.`);
  }
}

try {
  await verify(await loadConfig(process.argv[2] ?? 'config.json'));
} catch (error) {
  console.error(`Verification failed: ${error.cause?.code ?? error.message}`);
  process.exitCode = 1;
}
