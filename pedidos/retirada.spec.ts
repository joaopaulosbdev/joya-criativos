import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge',viewport:{width:360,height:800}})
test('Mapa interativo da retirada acompanha a escolha sem recarregar ao digitar',async ({page})=>{
  await page.route('https://www.google.com/maps/embed**',r=>r.fulfill({body:'Mapa de teste',contentType:'text/html'}))
  await page.goto(pathToFileURL('index.html').href)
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
