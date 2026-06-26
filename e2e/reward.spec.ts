// Betterways55: e2e test for reward button on project detail page da
import { test, expect } from '@playwright/test';

test.describe('Task Reward Flow', () => {
  test('should show Claim Reward button for completed tasks', async ({ page }) => {
    // Betterways55: go to a project detail page da
    await page.goto('/projects/test-project-id');

    // Betterways55: wait for the page to load da
    await page.waitForSelector('text=Tasks');

    // Betterways55: check that completed tasks have a reward button da
    const completedBadges = page.locator('text=complete');
    const completedCount = await completedBadges.count();

    if (completedCount > 0) {
      // Betterways55: look for the claim reward button near completed tasks da
      const rewardButton = page.locator('button:has-text("Claim Reward")').first();
      await expect(rewardButton).toBeVisible({ timeout: 10000 });
    }
  });

  test('should show rewarded badge for already claimed tasks', async ({ page }) => {
    await page.goto('/projects/test-project-id');
    await page.waitForSelector('text=Tasks');

    // Betterways55: check for rewarded badge with tx hash da
    const rewardedBadge = page.locator('text=/Reward: 0x/');
    const count = await rewardedBadge.count();
    // Betterways55: if any tasks are already rewarded, the badge should be visible da
    if (count > 0) {
      await expect(rewardedBadge.first()).toBeVisible();
    }
  });

  test('should navigate to project from projects list', async ({ page }) => {
    // Betterways55: go to projects list first da
    await page.goto('/projects');
    await page.waitForSelector('text=Projects');

    // Betterways55: click on the first project card da
    const projectLink = page.locator('a:has-text("Project"), button:has-text("View")').first();
    if (await projectLink.isVisible()) {
      await projectLink.click();
      // Betterways55: should land on project detail page da
      await expect(page.locator('text=Project Details')).toBeVisible({ timeout: 10000 });
    }
  });
});
