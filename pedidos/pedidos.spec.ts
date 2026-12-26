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
  await expect(page.locator('dialog :is(input,select):invalid')).toHaveCount(7)
  await page.getByLabel('Nome completo').fill('Ana Silva')
  await expect(page.getByLabel('Telefone')).not.toBeEditable()
  await page.route('https://viacep.com.br/ws/01001000/json/', route => route.fulfill({
    json:{logradouro:'Praça da Sé',bairro:'Sé',localidade:'São Paulo',uf:'SP'}
  }))
  await page.getByLabel('CEP',{exact:true}).fill('01001000')
  await expect(page.getByLabel('Rua',{exact:true})).toHaveValue('Praça da Sé')
  await expect(page.getByLabel('Estado')).toHaveValue('SP')
  await page.getByLabel('Número').fill('   ')
  await page.getByText('Confirmar pedido').click()
  await expect(page.getByRole('alert')).toContainText('endereço')
  await page.getByLabel('Número').fill('123')
  await page.getByText('Confirmar pedido').click()
  expect(await page.evaluate(() => window.order.customer.address)).toEqual({
    cep:'01001000',street:'Praça da Sé',number:'123',district:'Sé',city:'São Paulo',state:'SP',extra:''
  })
  const link = await page.getByRole('link',{name:'Pagar pelo WhatsApp'}).getAttribute('href')
  const text = new URL(link!).searchParams.get('text')
  expect(text).toContain('2x Topo de bolo Safari')
  expect(text).toContain('Ana & Bia')
  await page.evaluate(() => {
    const row = orderCard({...window.order,status:'Confeccionando'})
    document.querySelector('dialog').replaceChildren(row)
  })
  await expect(page.locator('dialog')).toContainText('Confeccionando')
  await expect(page.locator('dialog')).toContainText('Praça da Sé, 123')
  expect(await page.locator('dialog select').count()).toBe(0)
})

test('Frete fixo por pedido, isenção por bairro e retirada sem endereço', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(() => {
    products[0].price = 2000
    products[0].sale = 1500
    cart.push({id:products[0].id,qty:2})
    deliveryForm({name:'Ana',phone:'82999999999'},true,async (customer,summary,shipping) => {
      window.order = {customer,summary,...shipping,id:'abc12345'}
      receipt(window.order)
    })
  })
  const lines = page.locator('dialog .lines')
  await page.getByLabel('Bairro').fill('Centro')
  await expect(lines).toContainText('Total: R$ 35,00')
  for (const district of ['Cidade Universitária','  cidade   UNIVERSITARIA ']) {
    await page.getByLabel('Bairro').fill(district)
    await expect(lines).toContainText('Entrega grátis')
    await expect(lines).toContainText('Total: R$ 30,00')
  }
  await page.getByLabel('Bairro').fill('Jardim Cidade Universitária')
  await expect(lines).toContainText('Total: R$ 35,00')
  await page.evaluate(() => updateDelivery({fee:750,pickupAddress:'Rua das Flores, 10'}))
  await expect(lines).toContainText('Total: R$ 37,50')
  await expect(lines).not.toContainText('Rua das Flores')
  const maps = page.getByRole('link',{name:'Abrir no Google Maps'})
  await expect(maps).toHaveCount(0)
  await page.getByLabel('Retirar no local').check()
  await expect(lines).toContainText('Rua das Flores, 10')
  await expect(maps).toBeVisible()
  await expect(maps).toHaveAttribute('target','_blank')
  await expect(maps).toHaveAttribute('href','https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%2010')
  await page.getByLabel('Entrega',{exact:true}).check()
  await expect(maps).toHaveCount(0)
  await page.evaluate(() => updateDelivery({fee:750,pickupAddress:''}))
  await page.getByLabel('Retirar no local').check()
  await expect(maps).toHaveCount(0)
  await page.evaluate(() => updateDelivery({fee:750,pickupAddress:'Rua das Flores, 10'}))
  await expect(maps).toBeVisible()
  await expect(page.getByLabel('Rua',{exact:true})).toBeHidden()
  await page.getByText('Confirmar pedido').click()
  const link = await page.getByRole('link',{name:'Pagar pelo WhatsApp'}).getAttribute('href')
  expect(new URL(link!).searchParams.get('text')).toContain('Retirada no local grátis')
  expect(new URL(link!).searchParams.get('text')).toContain('Rua das Flores, 10')
  expect(await page.evaluate(() => window.order.fee)).toBe(0)
})

test('CEP indisponível permite preencher à mão e preservar o complemento', async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  await page.route('https://viacep.com.br/**',route => route.abort())
  await page.evaluate(() => {
    deliveryForm({phone:'82999999999',name:'Ana',address:'Rua antiga, 12'},false,async customer => {
      window.savedProfile = customer
    })
  })
  await expect(page.locator('dialog')).toContainText('Rua antiga, 12')
  await page.getByLabel('CEP',{exact:true}).fill('57000-000')
  await expect(page.locator('dialog [role=status]')).toContainText('manualmente')
  await page.getByLabel('Rua',{exact:true}).fill('Rua Nova')
  await page.getByLabel('Número').fill('32A')
  await page.getByLabel('Bairro').fill('Centro')
  await page.getByLabel('Cidade').fill('Maceió')
  await page.getByLabel('Estado').selectOption('AL')
  await page.getByLabel('Complemento').fill('Bloco B')
  await page.getByText('Salvar cadastro').click()
  expect(await page.evaluate(() => window.savedProfile.address.extra)).toBe('Bloco B')
})
