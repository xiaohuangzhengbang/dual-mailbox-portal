# Dual Mailbox Portal

Open two independently hosted SnappyMail inboxes on one page. They appear side by side on desktop and stack on smaller screens. A direct link for each is always available.

The portal is static: no server-side mail client, account database, credential forwarding, mail sync, or third-party scripts. The browser connects directly to each webmail host, which handles its own sign-in and requests. This project does **not** install a mail server, create mailbox accounts, or configure SMTP, IMAP, or MX records.

## Requirements

- Two existing, working HTTPS [SnappyMail installations](https://github.com/the-djmaze/snappymail/wiki/Installation-instructions). You need control of the headers served by both webmail hosts. Test standalone login on each before embedding them.
- Three distinct HTTPS origins with valid certificates: one for the portal and one per webmail. Use sibling subdomains of the same registrable domain for cookies inside frames, for example `inboxes.example.com`, `ops-mail.example.com`, and `support-mail.example.com`. The origins can point to different servers. A separate reverse-proxy hostname for webmail can preserve its existing standalone URL and policies.
- Node.js 22.1 or later to build and verify. There are no npm packages to install. In production, only a static HTTPS server such as Nginx is required for the portal.

## Set up your portal

1. Clone this repository. Copy `config.example.json` to `config.json`, then set `portalOrigin` and both `mailboxes[].url` values. Use canonical URLs ending in `/`, including a subpath such as `/webmail/` if needed. `name` is optional. `openUrl` optionally overrides the separate-tab link with another HTTPS URL. Do not put credentials or tokens in these URLs.
2. Run `npm run build`. Copy `dist/site/` and `dist/nginx/` to `/srv/dual-mailbox/site/` and `/srv/dual-mailbox/nginx/` (or choose your own paths). Put [the example vhost](deploy/nginx-portal.conf.example) in your Nginx configuration, replacing the hostname and certificate paths. Use your existing mechanism for certificate issuance and renewal. The portal vhost does not replace existing mail or webmail vhosts.
3. At each **embedded webmail host**, include the generated `webmail-frame-ancestors.conf` (or set the equivalent response header at the reverse proxy). It names just your portal as an allowed parent. Leave unrelated CSP directives in place; a separate, conflicting `frame-ancestors` policy will still block embedding. At a new Nginx config level, [adding a header can stop inheritance of existing headers](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header), so preserve the other headers or add this directive alongside them. Do not add a broad wildcard or relax the original standalone hostname if you have a dedicated embedded hostname.
4. Test each changed configuration with `nginx -t` before reloading. Run `npm run verify` from the project directory, then open your portal and sign in separately to each pane. The verifier uses signed-out HTTPS requests: it checks the expected frame URLs, CSS, frame policies, and each SnappyMail sign-in bootstrap. It does not test credentials or mail delivery.

To use a different config, run `npm run build -- path/to/config.json` and `npm run verify -- path/to/config.json`. An optional second argument to `build` changes the output directory. The example domains are placeholders, not a working hosted demo.

## Troubleshooting

- **A frame is blank or refused**: confirm its exact HTTPS URL opens on its own and does not redirect to another origin. Check the browser console for a CSP error. Keep each webmail's normal policy on its standalone host; change only the dedicated embedded response when possible. In modern browsers an enforced [CSP `frame-ancestors`](https://www.w3.org/TR/CSP3/#directive-frame-ancestors) takes precedence over `X-Frame-Options` for framing.
- **Sign-in does not stick**: configure all three URLs as same-site HTTPS subdomains and make sure the webmails use separate, host-specific session cookies. Don't disable browser privacy protections. The **Open separately** links work independently of embedding.
- **Account not allowed**: that account must be enabled on its own SnappyMail installation and able to authenticate against its own mail server. There is no mailbox whitelist in the portal.

Run `npm test` to test the build, including input validation, origin separation, and generated headers.

[MIT license](LICENSE). SnappyMail is a separate project and is not bundled here.
