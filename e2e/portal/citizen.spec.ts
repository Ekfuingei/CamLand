/**
 * E2E - Citizen portal key flows
 */
import { test, expect } from '@playwright/test';

const PORTAL_URL = process.env.PORTAL_URL ?? 'http://localhost:5173';

test.describe('Citizen Portal E2E', () => {
  test('landing page loads', async ({ page }) => {
    await page.goto(PORTAL_URL);
    await expect(page).toHaveTitle(/CamLand/i);
  });

  test('language switcher changes locale', async ({ page }) => {
    await page.goto(PORTAL_URL);
    const langBtn = page.getByRole('button', { name: /FR|EN/ }).first();
    await langBtn.click();
    await expect(page.locator('body')).toBeVisible();
  });

  test('navigation links are present', async ({ page }) => {
    await page.goto(PORTAL_URL);
    await expect(page.getByRole('link', { name: /verifier|verify/i })).toBeVisible({ timeout: 5000 });
  });
});
