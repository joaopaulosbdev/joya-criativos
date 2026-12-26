import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge',viewport:{width:360,height:740}})
test.beforeEach(async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(() => {
    Object.assign(products[0],{price:3000,sale:2400,highlight:true})
    products[1].price = 4500
    render()
  })
})

test('Destaque, promoções e sacola fixa com edição de item',async ({page}) => {
  await expect(page.locator('#highlights')).toContainText('Topo de bolo Safari')
  await page.getByRole('link',{name:'Promoções'}).click()
  await expect(page.locator('#items article')).toHaveCount(1)
  await page.locator('article .open').first().click()
  await page.getByLabel('Personalização').fill('Davi')
  await page.getByLabel('Aumentar quantidade').click()
  await page.getByText('Adicionar à sacola').click()
  await expect(page.locator('#viewCart')).toContainText('R$ 48,00')
  await page.locator('#viewCart').click()
  await page.getByText('Editar',{exact:true}).click()
  await expect(page.getByLabel('Personalização')).toHaveValue('Davi')
  await page.getByLabel('Diminuir quantidade').click()
  await page.getByText('Salvar alterações').click()
  await expect(page.locator('#totals')).toContainText('R$ 24,00')
  await expect(page.locator('#suggestions')).toContainText('Kit festa Borboletas')
  await page.getByText('Calcular taxa e prazo').last().click()
  await page.getByLabel('Bairro').fill('Centro')
  await page.getByText('Usar estimativa').click()
  await expect(page.locator('#totals')).toContainText('R$ 29,00')
  await page.getByText('Tem um cupom?').click()
  await page.getByLabel('Código do cupom').fill('JOYA10')
  await page.getByText('Aplicar cupom').click()
  await expect(page.locator('[role=alert]')).not.toBeEmpty()
  await page.getByLabel('Fechar').click()
  await expect(page.getByText('Sua sacola',{exact:true})).toBeVisible()
  page.once('dialog',dialog=>dialog.accept())
  await page.getByText('Limpar',{exact:true}).click()
  await expect(page.locator('#viewCart')).toBeHidden()
  await expect(page.locator('dialog')).toContainText('Sua sacola está vazia.')
})

test('Pedido com desconto conserva o frete e abre a página do perfil',async ({page}) => {
  await page.evaluate(() => {
    cart.push({id:products[0].id,qty:2})
    coupon = {code:'JOYA10',percent:10}
    deliveryForm({name:'Ana',phone:'82999999999'},true,async () => {})
  })
  await expect(page.locator('.lines')).toContainText('Total: R$ 48,20')
  await page.getByLabel('Retirar no local').check()
  await expect(page.locator('.lines')).toContainText('Total: R$ 43,20')
  await page.getByLabel('Fechar').click()
  await page.getByRole('button',{name:'Perfil'}).click()
  await page.getByText('Entrar ou cadastrar').click()
  await expect(page).toHaveURL(/pedidos\/index.html/)
})

test('Visitante cadastra nome e telefone sem endereço ou senha',async ({page}) => {
  await page.evaluate(() => {
    phoneLogin(async (profile,password) => { window.guest = {profile,password} },true)
  })
  await expect(page.getByLabel('CEP')).toHaveCount(0)
  await page.getByLabel('Telefone com DDD').fill('82999999999')
  await page.getByLabel('Nome completo').fill('Cliente Teste')
  await page.getByRole('button',{name:'Criar conta'}).click()
  expect(await page.evaluate(() => window.guest)).toEqual({
    profile:{name:'Cliente Teste',phone:'82999999999',address:''}, password:''
  })
})

test('Pausa de pedidos e consulta de prazo pelo celular',async ({page}) => {
  await page.evaluate(() => {
    settings = {paused:true,leadTime:'5 dias úteis',schedule:'Voltamos segunda'}
    updateDelivery()
    cart.push({id:products[0].id,qty:1})
    updateCart()
  })
  await expect(page.locator('#availability')).toContainText('Voltamos segunda')
  await page.locator('#estimate').click()
  await expect(page.locator('dialog')).toContainText('5 dias úteis')
  await page.getByLabel('Retirada',{exact:true}).check()
  await page.getByText('Usar estimativa').click()
  await page.locator('#viewCart').click()
  await expect(page.locator('#finish')).toBeDisabled()
  await expect(page.locator('#totals')).toContainText('Grátis')
})
