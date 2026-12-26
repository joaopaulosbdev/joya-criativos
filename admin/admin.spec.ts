import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge', viewport:{width:360,height:800}})

test('Configurações na página preservam os rascunhos de outras seções', async ({page}) => {
  await page.route('https://www.google.com/maps/embed**',r=>r.fulfill({body:'Mapa de teste',contentType:'text/html'}))
  await page.goto(pathToFileURL('admin/index.html').href)
  await page.evaluate(() => window.startEditor({products:[],categories:['Todos','Festa'],featured:1},
    async next => window.saved = next))
  await expect(page.locator('dialog')).toHaveCount(0)
  await page.getByRole('button',{name:'Horários'}).click()
  await page.getByLabel('Pausar novos pedidos').check()
  await page.locator('#leadTime').fill('2 dias úteis')
  await page.getByRole('button',{name:'Entrega',exact:true}).click()
  const fee = page.getByLabel('Taxa de entrega')
  await expect(fee).toHaveValue('5,00')
  const route = page.getByRole('link',{name:'Traçar rota'})
  const destination = await route.getAttribute('href')
  expect(destination).toContain('destination_place_id=ChIJ2y0kep43AQcRI4nn2_WPRkM')
  for (const value of ['7,50','0,00']) {
    await fee.fill(value)
    await page.getByLabel('Endereço de retirada').fill('Rua das Flores, 10')
    await expect(route).toHaveAttribute('href',destination!)
    await page.getByText('Salvar entrega').click()
    await page.getByRole('button',{name:'Horários'}).click()
    await expect(page.getByLabel('Pausar novos pedidos')).toBeChecked()
    await expect(page.locator('#leadTime')).toHaveValue('2 dias úteis')
    await page.getByText('Salvar horários').click()
    await page.getByRole('button',{name:'Entrega',exact:true}).click()
    await expect(fee).toHaveValue(value)
    await expect(page.getByLabel('Endereço de retirada')).toHaveValue('Rua das Flores, 10')
  }
  await page.getByRole('button',{name:'Vitrine'}).click()
  await page.locator('#groups').fill('Festa\nCanecas')
  await page.getByText('Salvar vitrine').click()
  expect(await page.evaluate(() => window.saved.categories)).toEqual(['Todos','Festa','Canecas'])
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})

test('Celular recebe alterações e conserva a edição aberta de outro produto', async ({page}) => {
  await page.goto(pathToFileURL('admin/index.html').href)
  await page.evaluate(() => {
    const products = ['Topo','Caneca'].map(name => ({name,id:name,active:true,category:1}))
    const initial = {products,categories:['Todos','Festa'],featured:1}
    window.remote = structuredClone(initial)
    window.refresh = window.startEditor(initial,async (next,change) => {
      window.remote = mergeCatalog(window.remote,next,change)
      return structuredClone(window.remote)
    })
  })
  await page.getByText('Caneca').click()
  await page.getByLabel('Permitir personalização').uncheck()
  await page.evaluate(() => {
    window.remote.products[0].customizable = false
    window.refresh(structuredClone(window.remote))
  })
  await page.getByText('Salvar produto').click()
  await expect(page.locator('#sheet')).not.toBeVisible()
  expect(await page.evaluate(() => window.remote.products.map(p => p.customizable))).toEqual([false,false])
  await page.getByText('Topo').click()
  await expect(page.getByLabel('Permitir personalização')).not.toBeChecked()
  await page.evaluate(() => {
    window.remote.products[0].name = 'Topo novo'
    window.refresh(structuredClone(window.remote))
  })
  await page.getByLabel('Permitir personalização').check()
  await page.getByText('Salvar produto').click()
  await expect(page.getByRole('alert')).toContainText('outro aparelho')
  await page.getByLabel('Fechar',{exact:true}).click()
  await expect(page.getByText('Topo novo')).toBeVisible()
})

test('Recusa PNG quando o navegador não consegue gerar WebP', async ({page}) => {
  await page.goto(pathToFileURL('admin/index.html').href)
  const result = await page.evaluate(async () => {
    HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA'
    const file = await new Promise(resolve => document.createElement('canvas').toBlob(resolve))
    return window.compress(file,false).then(() => 'aceitou',error => error.message)
  })
  expect(result).toBe('webp')
})

test('Cadastro, preço promocional, foto e pausa no celular', async ({page}) => {
  await page.goto(pathToFileURL('admin/index.html').href)
  await page.evaluate(() => {
    window.startEditor({products:[], categories:['Todos','Topos de bolo']}, async data => {
      window.saved = data
    })
  })
  await page.getByText('Novo produto').click()
  await expect(page.getByLabel('Permitir personalização')).not.toBeChecked()
  await page.getByLabel('Permitir personalização').check()
  await page.getByLabel('Nome do produto').fill('Topo & festa')
  await page.getByLabel('Temas').fill('Anime, Séries, anime, Filmes')
  await page.getByLabel('Mostrar nos destaques').check()
  await page.getByLabel('Selo do produto').selectOption('Novidade')
  await page.getByLabel('Preço (R$)').fill('29,90')
  await page.getByLabel('Preço promocional').fill('19,90')
  await page.locator('#photo').setInputFiles('capa.webp')
  await page.getByText('Salvar produto').click()
  await expect(page.locator('#list')).toContainText('19,90')
  await expect(page.locator('#list')).toContainText('Anime, Séries, Filmes')
  expect(await page.evaluate(() => window.saved.products[0].image)).toBeTruthy()
  await page.getByText('Topo & festa').click()
  await expect(page.getByLabel('Temas')).toHaveValue('Anime, Séries, Filmes')
  await expect(page.getByLabel('Mostrar nos destaques')).toBeChecked()
  await expect(page.getByLabel('Selo do produto')).toHaveValue('Novidade')
  await page.getByLabel('Temas').fill('')
  await expect(page.getByLabel('Permitir personalização')).toBeChecked()
  await page.getByLabel('Permitir personalização').uncheck()
  await page.getByLabel('Exibir na loja').uncheck()
  await page.getByText('Salvar produto').click()
  await expect(page.locator('#list')).toContainText('Pausado')
  expect(await page.evaluate(() => window.saved.products[0].themes)).toEqual([])
  expect(await page.evaluate(() => window.saved.products[0].customizable)).toBe(false)
  await page.getByText('Topo & festa').click()
  page.once('dialog', dialog => dialog.dismiss())
  await page.getByText('Excluir produto').click()
  await expect(page.locator('#sheet')).toBeVisible()
  page.once('dialog', dialog => dialog.accept())
  await page.getByText('Excluir produto').click()
  await expect(page.locator('#list')).toContainText('Nenhum produto')
  expect(await page.evaluate(() => window.saved.products)).toEqual([])
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})
