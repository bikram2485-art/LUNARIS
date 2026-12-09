import { expect, test } from '@playwright/test';

test('LUNARIS critical user journey: Sites -> select site -> Dashboard -> adjust input -> save scenario -> Scenarios & Reports', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /In-Situ Resource Intelligence/i })).toBeVisible();

  // Navigate to Site Explorer and select Shackleton PSR
  await page.getByRole('button', { name: 'Site Explorer' }).click();
  await expect(
    page.getByRole('heading', { name: /Lunar Environments & Source Provenance Registry/i }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Shackleton PSR Basin/i }).click();
  await page.getByRole('button', { name: /Simulate Selected Site/i }).click();

  // Dashboard loads and lets user adjust parameter & save scenario
  await expect(page.getByText(/Energy-Constrained Water/i)).toBeVisible();

  const tempInput = page.getByLabel('Mean Surface Temperature');
  await tempInput.fill('45');

  const scenarioInput = page.getByPlaceholder('Scenario name...');
  await scenarioInput.fill('E2E PSR 45K Run');
  await page.getByRole('button', { name: /Save Scenario/i }).click();
  await expect(page.getByText(/Saved "E2E PSR 45K Run"/i)).toBeVisible();

  // Navigate to Scenarios & Reports and verify saved scenario appears
  await page.getByRole('button', { name: 'Scenarios' }).click();
  await expect(
    page.getByRole('heading', { name: /Multi-Objective Scenario Trade-Study & Reports/i }),
  ).toBeVisible();
  await expect(page.getByText('E2E PSR 45K Run').first()).toBeVisible();
});
