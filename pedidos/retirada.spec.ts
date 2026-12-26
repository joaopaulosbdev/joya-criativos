import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge',viewport:{width:360,height:800}})
const address = 'Residencial Jardim das Tulipas QD.B-01 - Al. das Amendoeiras - Cidade Universitária, Maceió - AL, 57074-500'
const place = 'ChIJ2y0kep43AQcRI4nn2_WPRkM'
test.beforeEach(async ({page})=>{
  await page.route('https://www.google.com/maps/embed**',r=>r.fulfill({body:'Mapa de teste',contentType:'text/html'}))
  await page.goto(pathToFileURL('index.html').href)
})

test('Mapa interativo da retirada acompanha a escolha sem recarregar ao digitar',async ({page})=>{
  await page.evaluate(()=>{
    updateDelivery({fee:500,pickupAddress:'Endereço de retirada'})
    cart.push({id:products[0].id,qty:1})
    deliveryForm({},true,async()=>{})
  })
  const map = page.locator('dialog iframe')
  await expect(map).toHaveCount(0)
  await page.getByLabel('Retirar no local').check()
  await expect(map).toBeVisible()
  await expect(map).toHaveAttribute('src',/google\.com\/maps\/embed\?pb=.*0x43468ff5dbe78923!2sjoya%20criativos/)
  await expect(map).toHaveAttribute('loading','lazy')
  await expect(map).toHaveAttribute('title',/Joya Criativos/)
  await map.evaluate(frame=>frame.dataset.loaded='true')
  await page.getByLabel('Nome completo').fill('Ana')
  await expect(map).toHaveAttribute('data-loaded','true')
  expect(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true)
  await page.getByLabel('Entrega',{exact:true}).check()
  await expect(map).toHaveCount(0)
  await page.getByLabel('Fechar',{exact:true}).click()
  await page.locator('#about').click()
  await expect(map).toBeVisible()
})

test('Rota, ficha da Joya e cópia usam o marcador mesmo com outro texto no painel',async ({page})=>{
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value}})
    updateDelivery({fee:500,pickupAddress:'Rua das Flores, 10'})
    estimate()
  })
  await page.getByLabel('Retirada',{exact:true}).check()
  const route = page.getByRole('link',{name:'Traçar rota'})
  const maps = page.getByRole('link',{name:'Abrir no Google Maps'})
  await expect(route).toHaveAttribute('href','https://www.google.com/maps/dir/?api=1&destination=-9.5244467%2C-35.7779816&destination_place_id=' + place)
  await expect(maps).toHaveAttribute('href','https://www.google.com/maps/search/?api=1&query=-9.5244467%2C-35.7779816&query_place_id=' + place)
  await expect(maps).toHaveAttribute('target','_blank')
  await page.getByRole('button',{name:'Copiar endereço'}).click()
  expect(await page.evaluate(()=>window.copied)).toBe(address)
})

test('A cópia manual seleciona só o endereço do marcador e mantém as orientações separadas',async ({page})=>{
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('blocked')}}})
    updateDelivery({fee:500,pickupAddress:'Chame na portaria'})
  })
  await page.locator('#about').click()
  const pickup = page.locator('#shopInfo .pickup')
  await expect(pickup).toContainText('Orientações da loja: Chame na portaria')
  await pickup.getByRole('button',{name:'Copiar endereço'}).click()
  expect(await page.evaluate(()=>window.getSelection()?.toString())).toBe(address)
  await page.evaluate(value=>updateDelivery({fee:500,pickupAddress:value}),address)
  expect((await pickup.innerText()).split(address)).toHaveLength(2)
})
