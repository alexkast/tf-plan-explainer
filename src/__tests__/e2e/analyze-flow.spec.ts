import { test, expect } from '@playwright/test'

test('page loads with textarea', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('textarea')).toBeVisible()
  await expect(page.getByText('Terraform Plan Explainer')).toBeVisible()
})

test('example plan populates textarea', async ({ page }) => {
  await page.goto('/')
  const exampleButton = page.getByText('CRITICAL: RDS Destroy')
  await exampleButton.click()
  const textarea = page.locator('textarea')
  const value = await textarea.inputValue()
  expect(value.length).toBeGreaterThan(100)
})
