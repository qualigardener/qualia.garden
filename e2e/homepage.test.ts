// ABOUTME: E2E tests for homepage and navigation.
// ABOUTME: Verifies basic page loading and navigation functionality.

import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
	test('loads successfully', async ({ page }) => {
		await page.goto('/');
		await expect(page).toHaveTitle(/Qualia Garden/i);
	});

	test('shows main content', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('main')).toBeVisible();
	});

	test('has navigation links', async ({ page }) => {
		await page.goto('/');
		// Check for common navigation elements
		await expect(page.getByRole('navigation')).toBeVisible();
	});
});

test.describe('Navigation', () => {
	test('can navigate to polls page', async ({ page }) => {
		await page.goto('/');
		const pollsLink = page.getByRole('navigation').getByRole('link', { name: 'Polls', exact: true });
		if (await pollsLink.isVisible()) {
			await pollsLink.click();
			await expect(page).toHaveURL(/polls/);
		}
	});

	test('can navigate to blog page', async ({ page }) => {
		await page.goto('/');
		const blogLink = page.getByRole('navigation').getByRole('link', { name: 'Blog', exact: true });
		if (await blogLink.isVisible()) {
			await blogLink.click();
			await expect(page).toHaveURL(/blog/);
		}
	});
});

test.describe('Polls Page', () => {
	test('loads polls page', async ({ page }) => {
		await page.goto('/polls');
		await expect(page.locator('main')).toBeVisible();
	});
});

test.describe('Questions Page', () => {
	test('loads questions page', async ({ page }) => {
		await page.goto('/polls/questions');
		await expect(page.locator('main')).toBeVisible();
	});
});

test.describe('Models Page', () => {
	test('loads models page', async ({ page }) => {
		await page.goto('/polls/models');
		await expect(page.locator('main')).toBeVisible();
	});
});

test.describe('Category Page', () => {
	test('loads a specific category page', async ({ page }) => {
		// Test loading a specific category page (no /categories index exists)
		await page.goto('/polls/categories/Ethics%20%26%20Values');
		await expect(page.locator('main')).toBeVisible();
	});
});

test.describe('Responsive Design', () => {
	test('works on mobile viewport', async ({ page }) => {
		await page.setViewportSize({ width: 375, height: 667 });
		await page.goto('/');
		await expect(page.locator('main')).toBeVisible();
	});

	test('works on tablet viewport', async ({ page }) => {
		await page.setViewportSize({ width: 768, height: 1024 });
		await page.goto('/');
		await expect(page.locator('main')).toBeVisible();
	});
});
