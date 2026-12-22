import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'

test.use({ channel: 'msedge' })
for (const width of [360, 1366]) {
  test('Encomenda em ' + width, async ({page}) => {
    await page.setViewportSize({width, height: 800})
    await page.goto(pathToFileURL('index.html').href)
    const banner = await page.locator('.hero').evaluate(async element => {
      const image = new Image()
      image.src = getComputedStyle(element, '::before').backgroundImage.slice(5, -2)
      await image.decode()
      return image.src
    })
    expect(banner).toMatch(/capa\.webp$/)
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await page.getByRole('searchbox').fill('safari')
    await expect(page.locator('article')).toHaveCount(1)
    await page.getByText('Topo de bolo Safari').click()
    await page.getByRole('textbox', {name:'Personalização'}).fill('Ana & Bia')
    await page.getByLabel('Aumentar quantidade').click()
    await page.getByText('Adicionar à sacola').click()
    const link = page.getByRole('link',{name:/WhatsApp/})
    const url = new URL(await link.getAttribute('href') || '')
    expect(url.searchParams.get('text')).toContain('2x Topo de bolo Safari')
    expect(url.searchParams.get('text')).toContain('Ana & Bia')
    await page.getByLabel('Remover item').click()
    await expect(link).toHaveCount(0)
  })
}
