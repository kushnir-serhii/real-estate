// Opens the main routes of a running production build and checks the status codes: `pnpm smoke` (SMOKE_URL, default the
// port of `pnpm start`). A build can compile fine and still answer 500 (Payload opens its database on first request).
const BASE = process.env.SMOKE_URL ?? "http://localhost:3000";
const WAIT_S = 90;
// The same values the server was started with (spec 022): the origin lock and Cloudflare Access.
const ORIGIN_SECRET = process.env.ORIGIN_SECRET?.trim() ?? "";
// Without a JWT the admin and the CMS API answer 403 when Access is on.
const admin = (status) => (process.env.CF_ACCESS_TEAM_DOMAIN?.trim() || process.env.CF_ACCESS_AUD?.trim() ? 403 : status);

const EXPECTED = [
  ["/", 200],
  ["/about", 200],
  ["/catalog", 200],
  ["/catalog?deal=sell&sort=price_desc", 200],
  ["/blog", 200],
  ["/contacts", 200],
  ["/favorites", 200],
  ["/privacy", 200],
  ["/sitemap.xml", 200],
  ["/robots.txt", 200],
  ["/api/price-histogram", 200],
  ["/admin", admin(200)],
  ["/admin/login", admin(200)],
  ["/cms", 308],
  ["/api/cms/users/me", admin(200)],
  ["/api/health", 200],
  ["/no-such-page", 404],
];

const get = (path, headers = ORIGIN_SECRET ? { "x-origin-auth": ORIGIN_SECRET } : {}) =>
  fetch(BASE + path, { headers, redirect: "manual", signal: AbortSignal.timeout(30_000) });

const waitForServer = async () => {
  for (let i = 0; i < WAIT_S; i += 1) {
    try {
      await get("/robots.txt");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error(`no answer from ${BASE} in ${WAIT_S} s`);
};

await waitForServer();
let failed = 0;
for (const [path, status] of EXPECTED) {
  const response = await get(path);
  await response.arrayBuffer();
  const ok = response.status === status;
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${response.status} ${path}${ok ? "" : ` (expected ${status})`}`);
}
if (ORIGIN_SECRET) {
  // The lock itself: without the header only the health check answers.
  for (const [path, status] of [["/", 403], ["/api/health", 200]]) {
    const response = await get(path, {});
    await response.arrayBuffer();
    const ok = response.status === status;
    if (!ok) failed += 1;
    console.log(`${ok ? "ok  " : "FAIL"} ${response.status} ${path} without the origin header${ok ? "" : ` (expected ${status})`}`);
  }
}
if (failed > 0) process.exit(1);
