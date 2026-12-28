import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const vite = await createServer({
  configFile: false,
  resolve: { dedupe: ['react', 'react-dom'] },
  optimizeDeps: { include: ['react', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client', '@inertiajs/react', '@iconify/react', 'tailwind-merge'] },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 5178 },
});
await vite.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: globalThis.process.env.REVIEW_CHROMIUM });
  const page = await browser.newPage();
  page.on('pageerror', error => globalThis.console.error(error));
  const loads = [];
  let releaseMove;
  const moveGate = new Promise(resolve => { releaseMove = resolve; });
  await page.route('**/review-board*', async route => {
    const request = route.request();
    if (!request.headers()['x-inertia']) {
      await route.fulfill({ contentType: 'text/html', body: '<div id="root"></div><script type="module" src="/scripts/review-fixture.jsx"></script>' });
      return;
    }
    const url = new globalThis.URL(request.url());
    const pageNumber = Number(url.searchParams.get('kanban[columns][todo][page]'));
    if (pageNumber) loads.push(pageNumber);
    if (url.searchParams.has('sort') && !url.searchParams.has('filters')) {
      await new Promise(resolve => globalThis.setTimeout(resolve, 200));
    }
    if (url.searchParams.has('move')) await moveGate;
    const errors = request.method() === 'POST' ? { value: 'Not permitted' } : {};
    await route.fulfill({
      headers: { 'X-Inertia': 'true' },
      json: { component: 'Review', url: url.pathname + url.search, version: '1',
        props: { errors, pageNumber: pageNumber || 1 } },
    });
  });
  await page.goto(vite.resolvedUrls.local[0] + 'review-board');
  await page.getByText('Draft', { exact: true }).click({ timeout: 10000 });
  await page.locator('input').first().fill('Changed');
  await page.locator('input').first().press('Enter');
  await page.getByText('Not permitted').first().waitFor({ timeout: 5000 });
  assert.equal(await page.locator('input').first().inputValue(), 'Changed');
  const moveRequest = page.waitForRequest(request => request.url().includes('?move'));
  await page.getByText('Move and load').click();
  await moveRequest;
  await page.waitForFunction(() => globalThis.document.body.textContent.includes('Task 6'), null, { timeout: 8000 });
  assert.deepEqual(loads, [2, 3, 4, 5, 6]);
  releaseMove();
  await page.locator('output').filter({ hasText: 'Not permitted' }).waitFor({ timeout: 5000 });
  await page.getByText('Sort and filter').click();
  await page.waitForURL(url => url.searchParams.has('filters'), { timeout: 5000 });
  const result = new globalThis.URL(page.url());
  assert.equal(result.searchParams.get('sort'), 'name');
  assert.equal(JSON.parse(result.searchParams.get('filters'))[0].value, 'Ada');
} finally {
  await browser?.close();
  await vite.close();
}
