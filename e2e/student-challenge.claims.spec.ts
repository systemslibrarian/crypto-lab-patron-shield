import { expect, test, type Page } from '@playwright/test';
import { boot, NARROW, scan } from './gate';

const SOLUTION = `def adversary(oracle) -> int:
    i0, i1 = 2, 6
    view = oracle.query({"i0": i0, "i1": i1})
    if "maskS" in view:
        # Colluding servers: S XOR S' has one bit set,
        # the bit of the fetched book.
        difference = view["maskS"] ^ view["maskSPrime"]
        return 0 if difference == (1 << i0) else 1
    # One server: the fetched book's bit was flipped.
    # A biased S has mostly 0 bits, so a 1 there
    # points to the fetched book.
    bit0 = (view["maskSPrime"] >> i0) & 1
    bit1 = (view["maskSPrime"] >> i1) & 1
    return 0 if bit0 >= bit1 else 1
`;
// The control: the worked program without its XOR of the two masks.
const CONTROL = SOLUTION.replace('if "maskS" in view:', 'if False:');

async function enter(page: Page): Promise<void> {
  await boot(page, 'dark');
  await expect(page.locator('#challenge')).toBeVisible();
  await expect(page.locator('#student-code')).toBeVisible();
}

async function select(page: Page, id: string): Promise<void> {
  await page.locator('#student-exercise').selectOption(id);
}

async function loadWorked(page: Page): Promise<void> {
  const disclosure = page.locator('#student-worked');
  if ((await disclosure.getAttribute('open')) === null) await disclosure.locator('summary').click();
  await page.locator('#student-load-worked').click();
}

async function runBatch(page: Page, trials: number): Promise<number> {
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

test.describe('Python Challenge', () => {
  test.setTimeout(300_000);

  test('standard identity, order, lazy runtime and legacy links remain exact', async ({ page }) => {
    const pythonRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/pyodide/')) pythonRequests.push(request.url());
    });
    await boot(page, 'dark');
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveText(
      '🎯 Challenge — write your own attack in Python and measure it →',
    );
    for (const anchor of ['student-adversary', 'attack-challenge', 'challenge']) {
      await page.goto(`#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(page.locator('#student-code')).toBeVisible();
    }
    await expect(page.locator('#challenge h2')).toHaveText('Challenge');
    await expect(page.locator('.challenge-kind')).toHaveText('Distinguish');
    await expect(page.locator('.challenge-level')).toHaveText('Advanced');
    await expect(page.locator('#challenge')).toHaveAttribute('data-language', 'python');
    await expect(page.locator('input[name="student-language"]')).toHaveCount(0);
    await expect(page.locator('#student-code')).toHaveValue(/^def adversary\(oracle\) -> int:/);
    expect(await page.locator('[data-challenge-part]').evaluateAll((nodes) =>
      nodes.map((node) => (node as HTMLElement).dataset.challengePart),
    )).toEqual(['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit']);
    await expect(page.locator('#student-python-kit a')).toHaveAttribute('href', 'patron-shield-python-kit.zip');
    await expect(page.locator('#student-python-reference')).toContainText('oracle.query({"i0": 2, "i1": 6})');
    await expect(page.locator('#student-python-reference')).not.toContainText('oracle.encrypt');
    // Typed signs stay as typed: no -> arrow or == bar drawn as one glyph.
    expect(await page.locator('#student-code').evaluate((node) => getComputedStyle(node).fontVariantLigatures)).toBe('none');
    for (const badge of ['.challenge-kind', '.challenge-level']) {
      expect(await page.locator(badge).evaluate((node) => getComputedStyle(node).borderTopStyle)).toBe('solid');
      expect(await page.locator(badge).evaluate((node) => parseFloat(getComputedStyle(node).borderTopWidth))).toBeGreaterThan(0);
    }
    expect(pythonRequests).toEqual([]);
  });

  for (const viewport of [{ width: 1280, height: 900 }, NARROW]) {
    test(`the Challenge link shows the panel heading below the sticky bars, in the page column, at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await boot(page, 'dark');
      await page.locator('.challenge-callout a').click();
      await expect(page).toHaveURL(/#challenge$/);
      await expect.poll(() => page.evaluate(() => {
        const bars = [...document.querySelectorAll('.cl-topbar, .site-header')].map((bar) => bar.getBoundingClientRect().bottom);
        return document.querySelector('#challenge .section-index')!.getBoundingClientRect().top - Math.max(...bars);
      })).toBeGreaterThan(0);
      const column = await page.evaluate(() => {
        const panel = document.getElementById('challenge')!.getBoundingClientRect();
        const exhibit = document.querySelector('#scaling .section-inner')!.getBoundingClientRect();
        return { panel: [Math.round(panel.left), Math.round(panel.right)], exhibit: [Math.round(exhibit.left), Math.round(exhibit.right)] };
      });
      expect(column.panel).toEqual(column.exhibit);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    });
  }

  test('worked Python attack reaches the independently derived predictions', async ({ page }) => {
    await enter(page);
    await select(page, 'pir-colluding');
    await loadWorked(page);
    await expect(page.locator('#student-code')).toHaveValue(SOLUTION);
    expect(await runBatch(page, 20)).toBe(20);
    await expect(page.locator('#student-success')).toHaveAttribute('data-value', '1');

    await select(page, 'pir-server');
    await page.locator('#student-code').fill(SOLUTION);
    const uniformWins = await runBatch(page, 100);
    expect(uniformWins).toBeGreaterThan(29);
    expect(uniformWins).toBeLessThan(71);

    // Success 3/4 over 400 games: P(X <= 259) is 3e-6 and P(X >= 341) is 4e-7, while a
    // program at 1/2 reaches 260 with probability 1e-9, so this bound separates the two.
    await select(page, 'pir-biased');
    await page.locator('#student-code').fill(SOLUTION);
    const biasedWins = await runBatch(page, 400);
    expect(biasedWins).toBeGreaterThan(259);
    expect(biasedWins).toBeLessThan(341);
  });

  test('the control without the XOR is a coin flip when the servers collude', async ({ page }) => {
    expect(CONTROL).not.toBe(SOLUTION);
    await enter(page);
    await select(page, 'pir-colluding');
    await page.locator('#student-code').fill(CONTROL);
    // Exactly 1/2 in theory; 200 games fall outside 70..130 with probability 1.4e-5.
    const wins = await runBatch(page, 200);
    expect(wins).toBeGreaterThan(69);
    expect(wins).toBeLessThan(131);
  });

  test('values that the kit accepts count the same on the page', async ({ page }) => {
    await enter(page);
    await select(page, 'pir-colluding');
    for (const call of ['{"i0": 2.0, "i1": 6}', '{"i0": 2, "i1": 6, "note": "x"}']) {
      await page.locator('#student-code').fill(
        `def adversary(oracle) -> int:\n    view = oracle.query(${call})\n    return (view["maskS"] ^ view["maskSPrime"]) == (1 << 6)\n`,
      );
      expect(await runBatch(page, 10)).toBe(10);
    }
  });

  test('edits retire results, no-op events preserve them, reruns are fresh, and duplicates are ignored', async ({ page }) => {
    await enter(page);
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 0\n');
    await page.locator('#student-trials').fill('10');
    await page.locator('#student-run').click();
    const first = await page.locator('#student-state').getAttribute('data-run-id');
    await page.locator('#student-run').dispatchEvent('click');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    await expect(page.locator('#student-batches-attempted')).toHaveText('1');
    await page.locator('#student-code').dispatchEvent('input');
    await page.locator('#student-trials').dispatchEvent('input');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete');
    await expect(page.locator('#student-state')).toHaveAttribute('data-run-id', first!);
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 180_000 });
    const second = await page.locator('#student-state').getAttribute('data-run-id');
    expect(second).not.toBe(first);
    await expect(page.locator('#student-batches-attempted')).toHaveText('2');
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 1\n');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'retired');
    await expect(page.locator('#student-state')).toContainText('Run again');
    await expect(page.locator('#student-success')).toHaveText('—');
  });

  test('fail-closed errors identify wrong types, oracle refusal, exception, timeout and oversized sharing', async ({ page }) => {
    await enter(page);
    for (const [source, message] of [
      ['def adversary(oracle) -> int:\n    return 2\n', 'must return the number 0 or 1'],
      [
        'def adversary(oracle) -> int:\n    oracle.query({"i0": 2, "i1": 2})\n    return 0\n',
        'i0 and i1 must be two different books.',
      ],
      [
        'def adversary(oracle) -> int:\n    oracle.query({"i0": 2, "i1": 6})\n    try:\n        oracle.query({"i0": 2, "i1": 6})\n    except Exception:\n        pass\n    return 0\n',
        'This game fetches one book, so you may call query only once.',
      ],
      [
        'def adversary(oracle) -> int:\n    oracle.query(2, 6)\n    return 0\n',
        'query expects one dict with two book numbers',
      ],
      [
        'def adversary(oracle) -> int:\n    oracle.query({"i0": 2.5, "i1": 6})\n    return 0\n',
        'Book numbers must be whole numbers from 0 to 7.',
      ],
      ["def adversary(oracle) -> int:\n    raise ValueError('student boom')\n", 'student boom'],
    ] as const) {
      await page.locator('#student-code').fill(source);
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
      await expect(page.locator('#student-state')).toContainText(message);
      await expect(page.locator('#student-completed')).toHaveText('0');
    }
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    while True:\n        pass\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
    await expect(page.locator('#student-state')).toContainText('time limit');
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 0\n');
    await runBatch(page, 10);
    await page.locator('#student-code').fill(`# ${'x'.repeat(9000)}\ndef adversary(oracle) -> int:\n    return 0\n`);
    await page.locator('#student-share').click();
    await expect(page.locator('#student-share-status')).toContainText('too long to share as a link');
  });

  test('runtime-load failure names the cause, links the kit, and recovers', async ({ page }) => {
    await page.route('**/pyodide/**', (route) => route.fulfill({ status: 404, body: 'gone' }));
    await enter(page);
    await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 0\n');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 60_000 });
    await expect(page.locator('#student-state')).toContainText('Python could not be loaded');
    await expect(page.locator('#student-python-fallback a')).toHaveAttribute('href', 'patron-shield-python-kit.zip');
    await page.unroute('**/pyodide/**');
    await runBatch(page, 10);
  });

  test('Share my solution puts only code in the fragment and never auto-runs it', async ({ page, context }) => {
    await enter(page);
    await select(page, 'pir-biased');
    const source = 'def adversary(oracle) -> int:\n    return 1  # shared\n';
    await page.locator('#student-code').fill(source);
    await page.locator('#student-share').click();
    const link = await page.locator('#student-share-link').inputValue();
    const url = new URL(link);
    expect(url.search).toBe('');
    expect(url.hash.startsWith('#share=')).toBe(true);
    const second = await context.newPage();
    const requests: string[] = [];
    second.on('request', (request) => requests.push(request.url()));
    await second.goto(link);
    await expect(second.locator('#student-code')).toHaveValue(source);
    await expect(second.locator('#student-exercise')).toHaveValue('pir-biased');
    await expect(second.locator('#student-share-status')).toContainText('It has not been run');
    await expect(second.locator('#student-attempted')).toHaveText('0');
    expect(requests.some((request) => request.includes('share='))).toBe(false);
    expect(requests.some((request) => request.includes('/pyodide/'))).toBe(false);
  });

  for (const viewport of [{ width: 1280, height: 900 }, NARROW]) {
    test(`Challenge result and error pass accessibility at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await enter(page);
      await select(page, 'pir-colluding');
      await page.locator('#student-code').fill(SOLUTION);
      await runBatch(page, 10);
      await page.evaluate(() => window.scrollTo(0, 0));
      await scan(page, 'Challenge complete');
      await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 2\n');
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 180_000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await scan(page, 'Challenge error');
    });
  }
});
