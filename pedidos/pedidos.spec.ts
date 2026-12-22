import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge', viewport:{width:360,height:800}})

test('Entrada pelo telefone com DDI brasileiro', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(() => {
    phoneLogin(async phone => { window.savedPhone = phone })
  })
  await page.getByLabel('Telefone com DDD').fill('+55 (82) 99999-9999')
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  expect(await page.evaluate(() => window.savedPhone)).toBe('82999999999')
})

test('Dados obrigatórios, revisão e acompanhamento', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.getByText('Topo de bolo Safari').click()
  await page.getByLabel('Personalização').fill('Ana & Bia')
  await page.getByLabel('Aumentar quantidade').click()
  await page.getByText('Adicionar à sacola').click()
  await page.evaluate(() => {
    deliveryForm({}, true, async (customer, summary) => {
      window.order = {customer,summary,status:'Recebido',id:'abc12345'}
      receipt(window.order)
    })
  })
  await page.getByText('Confirmar pedido').click()
  await expect(page.locator('input:invalid')).toHaveCount(3)
  await page.getByLabel('Nome completo').fill('Ana Silva')
  await page.getByLabel('Telefone').fill('(82) 99999-9999')
  await page.getByLabel('Endereço').fill('Rua Um, 12, Centro, Maceió')
  await page.getByText('Confirmar pedido').click()
  const link = await page.getByRole('link',{name:/WhatsApp/}).getAttribute('href')
  const text = new URL(link!).searchParams.get('text')
  expect(text).toContain('2x Topo de bolo Safari')
  expect(text).toContain('Ana & Bia')
  await page.evaluate(() => {
    const row = orderCard({...window.order,status:'Confeccionando'})
    document.querySelector('dialog').replaceChildren(row)
  })
  await expect(page.locator('dialog')).toContainText('Confeccionando')
  expect(await page.locator('dialog select').count()).toBe(0)
})
