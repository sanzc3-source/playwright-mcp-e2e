// spec: specs/bank-accounts-plan.md
// seed: tests/seed.spec.ts
import { test, expect } from '../../src/fixtures/auth.fixture.js';
import { BankAccountPage } from '../../src/pages/BankAccountPage.js';

test.describe('Create Bank Account', () => {
  test('Required field errors after blur', async ({ authedPage }) => {
    const bankAccountPage = new BankAccountPage(authedPage);

    // 1. Open /bankaccounts/new, click into each of the three fields in order, then click the heading to blur
    await bankAccountPage.goto('/bankaccounts/new');
    await bankAccountPage.bankNameInput.click();
    await bankAccountPage.routingNumberInput.click();
    await bankAccountPage.accountNumberInput.click();
    await bankAccountPage.heading.click();

    // Errors shown
    await expect(bankAccountPage.getErrorMessage('Enter a bank name')).toBeVisible();
    await expect(bankAccountPage.getErrorMessage('Enter a valid bank routing number')).toBeVisible();
    await expect(bankAccountPage.getErrorMessage('Enter a valid bank account number')).toBeVisible();

    // Fields marked invalid
    await expect(bankAccountPage.bankNameInput).toHaveAttribute('aria-invalid', 'true');
    await expect(bankAccountPage.routingNumberInput).toHaveAttribute('aria-invalid', 'true');
    await expect(bankAccountPage.accountNumberInput).toHaveAttribute('aria-invalid', 'true');

    // Save is disabled
    await expect(bankAccountPage.submitButton).toBeDisabled();
  });
});
