import {test, expect} from '@playwright/test'

test.use({channel:'msedge'})

for (const path of ['/','/admin/']) {
  test('Atualiza ' + path + ' após fechar o formulário, mantendo a sacola', async ({page}) => {
    let version = '111111111111'
    let checks = 0
    const url = 'https://joya.test' + path
    await page.clock.install()
    await page.route('https://joya.test/**', route => {
      const resource = new URL(route.request().url()).pathname
      if (resource === '/versao.json') {
        checks++
        return route.fulfill({json:{version}})
      }
      if (resource === '/atualizacao/versao.js') return route.fulfill({path:'atualizacao/versao.js'})
      return route.fulfill({contentType:'text/html',body:`
        <script defer src="/atualizacao/versao.js?v=${version}"></script>
        <main>${version}</main><dialog><input></dialog>`})
    })
    await page.goto(url)
    await page.evaluate(() => {
      localStorage.joyaCart = '[{"qty":2}]'
      document.querySelector('dialog')!.showModal()
    })
    await page.locator('input').fill('Edição em andamento')
    version = '222222222222'
    await page.clock.fastForward(61000)
    await expect.poll(() => checks).toBeGreaterThan(0)
    await expect(page.locator('input')).toHaveValue('Edição em andamento')
    await page.evaluate(() => document.querySelector('dialog')!.close())
    await expect(page.locator('main')).toHaveText(version)
    expect(page.url()).toBe(url)
    expect(await page.evaluate(() => localStorage.joyaCart)).toBe('[{"qty":2}]')
  })
}
