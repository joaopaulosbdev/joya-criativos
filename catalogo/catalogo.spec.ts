import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'

test.use({ channel: 'msedge' })
test('Produto sem personalização permite escolher a quantidade', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(() => {
    products[0].customizable = false
    render()
  })
  const product = page.locator('article').first()
  await expect(product).not.toContainText('Personalizar')
  await product.locator('.open').click()
  await expect(page.locator('dialog textarea')).toHaveCount(0)
  await page.getByText('Adicionar à sacola').click()
  await expect(page.getByText('Finalizar pedido')).toBeVisible()
})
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
    await page.getByText('Finalizar pedido').click()
    await expect(page.locator('dialog input')).toHaveCount(2)
    await expect(page.getByText('Entrar com Google')).toHaveCount(0)
    await page.getByLabel('Telefone com DDD').fill('123')
    await page.getByLabel('Senha').fill('teste123')
    await page.getByRole('button',{name:'Entrar',exact:true}).click()
    await expect(page.getByRole('alert')).toContainText('DDD')
    await page.getByLabel('Fechar').click()
    await page.getByLabel('Sacola',{exact:true}).click()
    await page.getByLabel('Remover item').click()
    await expect(page.getByText('Sua sacola está vazia.')).toBeVisible()
  })
}
