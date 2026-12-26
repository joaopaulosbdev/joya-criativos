import {test,expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

test.use({channel:'msedge',viewport:{width:360,height:800},timezoneId:'Asia/Tokyo'})

test('Agenda semanal admite intervalo, dia fechado, 24h e virada da noite',async ({page}) => {
  await page.goto(pathToFileURL('admin/index.html').href)
  await page.evaluate(()=>window.startEditor({products:[],categories:['Todos','Canecas'],featured:1},async next=>window.saved=next))
  await page.getByRole('button',{name:'Horários'}).click()
  await page.locator('#autoHours').check()
  await expect(page.locator('#week select')).toHaveCount(7)
  const monday = page.locator('#week .day').first()
  await monday.locator('select').selectOption('split')
  const inputs = monday.locator('input')
  for (const [i,value] of ['08:00','12:00','11:00','18:00'].entries()) await inputs.nth(i).fill(value)
  await page.getByText('Salvar horários').click()
  await expect(page.getByRole('alert')).toContainText('Segunda')
  await inputs.nth(2).fill('13:00')
  await page.locator('#week select').nth(2).selectOption('all')
  const sunday = page.locator('#week .day').last()
  await sunday.locator('select').selectOption('single')
  await sunday.locator('input').first().fill('19:00')
  await sunday.locator('input').nth(1).fill('02:00')
  await page.getByText('Salvar horários').click()
  await expect(page.locator('#feedback')).toContainText('salvas')
  await expect(inputs.nth(2)).toHaveValue('13:00')
  await expect(page.locator('#week select').nth(2)).toHaveValue('all')
  expect(await page.evaluate(()=>document.body.scrollWidth)).toBe(360)
  const states = await page.evaluate(()=>[
    '2026-12-28T01:59','2026-12-28T02:00','2026-12-28T08:00','2026-12-28T12:00',
    '2026-12-28T13:00','2026-12-28T18:00','2026-12-29T15:00','2026-12-30T23:59'
  ].map(time=>storeHours(window.saved,Date.parse(time+':00-03:00')).open))
  expect(states).toEqual([true,false,true,false,true,false,false,true])
})

test('Sacola e confirmação mudam sozinhas no horário de Brasília',async({page})=>{
  await page.clock.install({time:new Date('2026-12-28T10:59:45Z')})
  await page.goto(pathToFileURL('index.html').href)
  await page.evaluate(()=>{
    const week = Array.from({length:7},()=>({open:480,close:481,reopen:0,until:0}))
    settings = {week,autoHours:true}
    updateDelivery()
    cart.push({id:products[0].id,qty:1})
    openCart()
  })
  await expect(page.locator('#finish')).toBeDisabled()
  await page.clock.fastForward(20000)
  await expect(page.locator('#finish')).toBeEnabled()
  await page.locator('#finish').click()
  const confirm = page.locator('#confirmOrder')
  await expect(confirm).toBeEnabled()
  await page.clock.fastForward(60000)
  await expect(confirm).toBeDisabled()
  await expect(confirm).toContainText('Fechada')
  await expect(page.locator('#availability')).toContainText('Fechada')
})
