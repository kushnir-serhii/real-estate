import { expect, test } from '@playwright/test'

// Usage (from the repo root): SPEC=001 ROUTES=root,design pnpm ui-check
// Routes go without the leading slash (Git Bash rewrites "/x" into a Windows path); "root" is "/".
// Admin routes: the SQLite demo's sign-in form is prefilled; against Postgres set
// UI_CHECK_EMAIL / UI_CHECK_PASSWORD (a staff account) to sign in first.
// Without ROUTES the default list below is checked. Screenshots: e2e/screenshots/<SPEC>/<route>-<viewport>-<theme>.png

const DEFAULT_ROUTES = ['/', '/design']

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'desktop', width: 1280, height: 800 },
] as const

const THEMES = ['light', 'dark'] as const

const SPEC = process.env.SPEC ?? 'adhoc'
const ROUTES = process.env.ROUTES
  ? process.env.ROUTES.split(',')
      .map((route) => route.trim().replace(/^\/+/, ''))
      .filter(Boolean)
      .map((route) => (route === 'root' ? '/' : `/${route}`))
  : DEFAULT_ROUTES

const fileName = (route: string) => route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-') || 'root'

for (const route of ROUTES) {
  for (const viewport of VIEWPORTS) {
    for (const theme of THEMES) {
      test(`${route} · ${viewport.name} · ${theme}`, async ({ page }) => {
        const errors: string[] = []
        // every request must stay on localhost (links are not followed); data: / blob: are local too
        const external: string[] = []
        page.on('request', (request) => {
          const { protocol, hostname } = new URL(request.url())
          if (protocol === 'data:' || protocol === 'blob:' || protocol === 'about:') return
          if (hostname !== 'localhost' && hostname !== '127.0.0.1') external.push(request.url())
        })
        page.on('pageerror', (error) => errors.push(error.message))
        page.on('console', (message) => {
          if (message.type() !== 'error') return
          // a 404 route answers with status 404 on purpose; Chrome logs that for the document itself
          const isOwnDocument404 =
            message.text().includes('status of 404') && message.location().url === page.url()
          if (!isOwnDocument404) errors.push(message.text())
        })

        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.emulateMedia({ colorScheme: theme })
        await page.addInitScript((value) => {
          try {
            localStorage.setItem('diplomat-hall-theme', value)
          } catch {
            // storage blocked: the page falls back to the system theme
          }
        }, theme)

        // admin routes: sign in first (the demo form is prefilled; credentials override it)
        const email = process.env.UI_CHECK_EMAIL
        const password = process.env.UI_CHECK_PASSWORD
        if (route.startsWith('/admin') && route !== '/admin/login') {
          await page.goto('/admin/login')
          // A signed-in session is sent straight on to the dashboard.
          if (new URL(page.url()).pathname === '/admin/login') {
            if (email && password) {
              await page.locator('input[name="email"]').fill(email)
              await page.locator('input[name="password"]').fill(password)
            }
            await page.locator('form button[type="submit"]').click()
            await page.waitForURL((url) => url.pathname !== '/admin/login')
          }
        }

        await page.goto(route)
        await page.waitForLoadState('networkidle')
        // scroll through the page so lazy images load before the full-page screenshot
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
            window.scrollTo(0, y)
            await new Promise((resolve) => setTimeout(resolve, 100))
          }
          window.scrollTo(0, 0)
        })
        await page.waitForLoadState('networkidle')

        await page.screenshot({
          path: `e2e/screenshots/${SPEC}/${fileName(route)}-${viewport.name}-${theme}.png`,
          fullPage: true,
        })

        expect(external, 'requests to hosts other than localhost').toEqual([])
        expect(errors, 'console or page errors').toEqual([])
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow, 'horizontal scroll (px)').toBeLessThanOrEqual(0)
      })
    }
  }
}
