import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge', viewport:{width:360,height:800}})

test('Cadastro, preço promocional, foto e pausa no celular', async ({page}) => {
  await page.goto(pathToFileURL('admin/index.html').href)
  await page.evaluate(() => {
    window.startEditor({products:[], categories:['Todos','Topos de bolo']}, async data => {
      window.saved = data
    })
  })
  await page.getByText('Novo produto').click()
  await page.getByLabel('Nome do produto').fill('Topo & festa')
  await page.getByLabel('Preço (R$)').fill('29,90')
  await page.getByLabel('Preço promocional').fill('19,90')
  await page.locator('#photo').setInputFiles('capa.webp')
  await page.getByText('Salvar produto').click()
  await expect(page.locator('#list')).toContainText('19,90')
  expect(await page.evaluate(() => window.saved.products[0].image)).toBeTruthy()
  await page.getByText('Topo & festa').click()
  await page.getByLabel('Exibir na loja').uncheck()
  await page.getByText('Salvar produto').click()
  await expect(page.locator('#list')).toContainText('Pausado')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})
