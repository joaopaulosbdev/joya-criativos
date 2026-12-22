import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge', viewport:{width:360,height:800}})

test('Cadastro com DDI brasileiro e confirmação de senha', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(() => {
    phoneLogin(async details => { window.savedProfile = details })
  })
  await page.getByText('Criar conta').click()
  await page.getByLabel('Telefone com DDD').fill('+55 (82) 99999-9999')
  await page.getByLabel('Nome completo').fill('Ana Silva')
  await page.getByLabel('Senha',{exact:true}).fill('teste1234')
  await page.getByLabel('Confirmar senha').fill('teste123')
  await page.getByRole('button',{name:'Criar conta',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('senhas')
  await page.getByLabel('Confirmar senha').fill('teste1234')
  await page.getByRole('button',{name:'Criar conta',exact:true}).click()
  expect(await page.evaluate(() => window.savedProfile)).toEqual({name:'Ana Silva',phone:'82999999999',address:''})
})

test('Dados obrigatórios, revisão e acompanhamento', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.getByText('Topo de bolo Safari').click()
  await page.getByLabel('Personalização').fill('Ana & Bia')
  await page.getByLabel('Aumentar quantidade').click()
  await page.getByText('Adicionar à sacola').click()
  await page.evaluate(() => {
    deliveryForm({phone:'82999999999'}, true, async (customer, summary) => {
      window.order = {customer,summary,status:'Recebido',id:'abc12345'}
      receipt(window.order)
    })
  })
  await page.getByText('Confirmar pedido').click()
  await expect(page.locator('input:invalid')).toHaveCount(2)
  await page.getByLabel('Nome completo').fill('Ana Silva')
  await expect(page.getByLabel('Telefone')).not.toBeEditable()
  const address = page.getByLabel('Endereço para entrega')
  await expect(address).toHaveJSProperty('required',true)
  await address.fill('   ')
  await page.getByText('Confirmar pedido').click()
  await expect(page.getByRole('alert')).toContainText('endereço')
  await address.fill('Rua Um, 123, Centro')
  await page.getByText('Confirmar pedido').click()
  expect(await page.evaluate(() => window.order.customer.address)).toBe('Rua Um, 123, Centro')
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
