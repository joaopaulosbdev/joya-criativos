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
  await page.locator('#viewCart').click()
  await expect(page.getByText('Finalizar pedido')).toBeVisible()
})
test('Temas por categoria e busca sem acentos', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(() => {
    products[0].category = products[1].category = 3
    products[0].themes = ['Anime','Séries']
    products[1].themes = ['Filmes','anime']
    render()
  })
  await page.locator('#categoryMenu').click()
  await page.locator('nav').getByText('Canecas').click()
  await expect(page.locator('.themes button')).toHaveCount(4)
  await page.locator('.themes').getByText('Séries').click()
  await expect(page.locator('[data-category=Canecas] article')).toHaveCount(1)
  await page.locator('.themes').getByText('Anime').click()
  await expect(page.locator('[data-category=Canecas] article')).toHaveCount(2)
  await page.locator('#searchButton').click()
  await page.getByRole('searchbox').fill('series')
  await expect(page.locator('article')).toHaveCount(1)
  await expect(page.locator('.themes button')).toHaveCount(0)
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
    await expect(page.getByLabel('WhatsApp da Joya')).toHaveAttribute('href','https://wa.me/5582987589003')
    await expect(page.getByLabel('Instagram da Joya')).toHaveAttribute('href','https://www.instagram.com/joyacriativos/')
    await expect(page.getByText('joaopaulosbdev')).toHaveAttribute('href','https://github.com/joaopaulosbdev')
    await page.locator('#searchButton').click()
    await page.getByRole('searchbox').fill('safari')
    await expect(page.locator('article')).toHaveCount(1)
    await page.locator('#items').getByText('Topo de bolo Safari').click()
    await page.getByRole('textbox', {name:'Personalização'}).fill('Ana & Bia')
    await page.getByLabel('Aumentar quantidade').click()
    await page.getByText('Adicionar à sacola').click()
    await page.locator('#viewCart').click()
    await expect(page.locator('dialog')).toContainText('Entrega grátis para Cidade Universitária ou se preferir pode retirar no local. R$ 5,00 para demais localidades')
    await page.evaluate(() => updateDelivery({fee:750,pickupAddress:'Rua das Flores, 10'}))
    await expect(page.locator('dialog')).toContainText('R$ 7,50 para demais localidades')
    await page.getByText('Finalizar pedido').click()
    await expect(page.locator('dialog input[type=password]')).toHaveCount(0)
    await page.getByLabel('Retirar no local').check()
    await expect(page.locator('dialog input:visible:required')).toHaveCount(2)
    await page.getByText('Já tenho senha').click()
    await expect(page.locator('dialog input')).toHaveCount(2)
    await expect(page.getByText('Entrar com Google')).toHaveCount(0)
    await page.getByLabel('Telefone com DDD').fill('123')
    await page.getByLabel('Senha').fill('teste123')
    await page.getByRole('button',{name:'Entrar',exact:true}).click()
    await expect(page.getByRole('alert')).toContainText('DDD')
    await page.getByLabel('Fechar',{exact:true}).click()
    await page.getByLabel('Sacola',{exact:true}).click()
    await page.getByLabel('Remover item').click()
    await expect(page.getByText('Sua sacola está vazia.')).toBeVisible()
  })
}
