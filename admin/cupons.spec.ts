import {test, expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'
test.use({channel:'msedge',viewport:{width:360,height:800}})

test('Cupons antigos e novos, vigência, edição e exclusão no celular',async ({page}) => {
  await page.goto(pathToFileURL('admin/index.html').href)
  await page.evaluate(() => window.startEditor({products:[],categories:['Todos','Canecas'],featured:1,
    coupons:[{code:'ANTIGO',percent:10}]},async next => window.saved = next))
  await page.getByRole('button',{name:'Cupons',exact:true}).click()
  await expect(page.locator('#couponList')).toContainText('ANTIGO')
  await page.getByRole('button',{name:'Novo cupom'}).click()
  await page.getByLabel('Código do cupom').fill('alegria')
  await page.getByLabel('Desconto (%)').fill('20')
  await page.getByLabel('Início da validade').fill('2035-02-20T10:00')
  await page.getByLabel('Fim da validade').fill('2035-02-19T12:00')
  await page.getByLabel('Uma vez por usuário').check()
  await page.getByText('Salvar cupom').click()
  await expect(page.getByRole('alert')).toContainText('depois')
  await page.getByLabel('Fim da validade').fill('2035-02-22T13:00')
  await page.getByText('Salvar cupom').click()
  const list = page.locator('#couponList')
  await expect(list).toContainText('Agendado')
  expect(await page.evaluate(() => window.saved.coupons)).toContainEqual(expect.objectContaining({
    code:'ALEGRIA',percent:20,start:Date.parse('2035-02-20T13:00Z'),once:true
  }))
  await page.getByLabel('Editar ALEGRIA').click()
  await expect(page.getByLabel('Uma vez por usuário')).toBeChecked()
  await expect(page.getByLabel('Início da validade')).toHaveValue('2035-02-20T10:00')
  await page.getByLabel('Código do cupom').fill('antigo')
  await page.getByText('Salvar cupom').click()
  await expect(page.getByRole('alert')).toContainText('já existe')
  await page.getByLabel('Código do cupom').fill('alegria')
  await page.getByLabel('Desconto (%)').fill('25')
  await page.getByText('Salvar cupom').click()
  await expect(list).toContainText('25%')
  await page.getByLabel('Excluir ANTIGO').click()
  await page.getByText('Confirmar exclusão').click()
  await expect(list).not.toContainText('ANTIGO')
  expect(await page.evaluate(() => window.saved.coupons.length)).toBe(1)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})

test('Vigência inclui o início e encerra no minuto escolhido, incluindo cupons antigos',async ({page}) => {
  await page.goto(pathToFileURL('index.html').href)
  const result = await page.evaluate(() => {
    const now = Date.now()
    return [
      couponIssue({percent:10}),
      couponIssue({percent:10,start:now,end:now+60000}),
      couponIssue({percent:10,start:now+60000}),
      couponIssue({percent:10,end:now})
    ]
  })
  expect(result).toEqual(['','','A validade deste cupom ainda não começou.','Este cupom já expirou.'])
})
