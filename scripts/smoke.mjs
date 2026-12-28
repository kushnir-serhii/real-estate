// Opens the main routes of a running production build and checks the status codes: `pnpm smoke` (SMOKE_URL, default the
// port of `pnpm start`). A build can compile fine and still answer 500 (the CMS opens its database on first request).
const BASE = process.env.SMOKE_URL ?? "http://localhost:3000";
const WAIT_S = 90;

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
  ["/admin", 307],
  ["/admin/leads", 307],
  ["/admin/sign-in", 200],
  ["/cms", 200],
  ["/api/cms/users/me", 200],
  ["/no-such-page", 404],
];

const get = (path) => fetch(BASE + path, { redirect: "manual", signal: AbortSignal.timeout(30_000) });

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
if (failed > 0) process.exit(1);
