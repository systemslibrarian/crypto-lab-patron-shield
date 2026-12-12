import { expect, test } from '@playwright/test';
import { boot } from './gate';

const expected = [
  ['doi:10.1109/sfcs.1995.492461', 'https://doi.org/10.1109/sfcs.1995.492461'],
  [
    'Official source (no DOI)',
    'https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information',
  ],
  ['Official source (no DOI)', 'https://www.usenix.org/conference/usenixsecurity21/presentation/kogan'],
] as const;

test('Further reading is visible on initial load outside main in pinned order', async ({ page }) => {
  await boot(page, 'dark');
  const section = page.locator('#lecture-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  await expect(page.locator('main #lecture-reading')).toHaveCount(0);
  const links = section.locator('a');
  await expect(links).toHaveCount(expected.length);
  for (let index = 0; index < expected.length; index += 1) {
    await expect(links.nth(index)).toHaveText(expected[index]![0]);
    await expect(links.nth(index)).toHaveAttribute('href', expected[index]![1]);
  }
});
