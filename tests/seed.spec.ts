// Starting point for the Playwright planner, generator and healer.
// authedPage is already logged in from the saved session, opened on the home page.
import { test, expect } from '../src/fixtures/auth.fixture.js';

test('seed', async ({ authedPage }) => {
  // A redirect to /signin here would mean the saved login is missing or expired
  await expect(authedPage).toHaveURL('/');
});

