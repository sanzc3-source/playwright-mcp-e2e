// spec: specs/bank-accounts-plan.md
// seed: tests/seed.spec.ts
import { test, expect } from '../../src/fixtures/auth.fixture.js';

test.describe('Create Bank Account', () => {
  test('Required field errors after blur', async ({ authedPage: page }) => {
    // 1. Open /bankaccounts/new, click into each of the three fields in order, then click the heading to blur
    await page.goto('/bankaccounts/new');

    await page.getByRole('textbox', { name: 'Bank Name' }).click();
    await page.getByRole('textbox', { name: 'Routing Number' }).click();
    await page.getByRole('textbox', { name: 'Account Number' }).click();
    await page.getByRole('heading', { name: 'Create Bank Account' }).click();

    // Errors shown
    await expect(page.getByText('Enter a bank name')).toBeVisible();
    await expect(page.getByText('Enter a valid bank routing number')).toBeVisible();
    await expect(page.getByText('Enter a valid bank account number')).toBeVisible();

    // Fields marked invalid
    await expect(page.getByRole('textbox', { name: 'Bank Name' })).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('textbox', { name: 'Routing Number' })).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('textbox', { name: 'Account Number' })).toHaveAttribute('aria-invalid', 'true');

    // Save is disabled
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
