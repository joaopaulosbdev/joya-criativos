import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'

const files = [
  'admin/horarios.js', 'catalogo/horarios.js', 'catalogo/abertura.js', 'pedidos/retirada.js',
  'admin/loja.js', 'admin/cupons.js', 'catalogo/vitrine.js', 'pedidos/menu.js', 'sacola/entrega.js', 'pedidos/encomenda.js',
  'catalogo/vitrine.css', 'pedidos/menu.css', 'sacola/compra.css',
  'index.html', 'logo.svg', 'capa.webp', 'atualizacao/versao.js',
  'admin/index.html', 'admin/admin.css', 'admin/acesso.js', 'admin/admin.js',
  'catalogo/nuvem.js', 'admin/pedidos.js',
  'pedidos/pedidos.js', 'pedidos/endereco.js', 'pedidos/login.js', 'pedidos/conta.js', 'pedidos/pedidos.css',
  'catalogo/loja.css', 'catalogo/catalogo.js', 'catalogo/temas.js',
  'pedidos/index.html', 'pedidos/historico.js',
  'sacola/sacola.css', 'sacola/sacola.js'
]
for (const name of readdirSync('fotos')) {
  if (/\.(jpe?g|webp|png|avif)$/i.test(name)) files.push('fotos/' + name)
}

rmSync('dist', { recursive: true, force: true })
for (const file of files) {
  const target = 'dist/' + file
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(file, target)
}

// A mesma publicação tem o mesmo identificador na vitrine e no painel.
const hash = createHash('sha256')
for (const file of [...files,'publicar.mjs'].sort()) {
  hash.update(file).update(readFileSync(file))
}
const version = hash.digest('hex').slice(0,12)
writeFileSync('dist/versao.json',JSON.stringify({version}))

for (const file of files.filter(name => name.endsWith('.html') || name.endsWith('.css'))) {
  const target = 'dist/' + file
  const content = readFileSync(target,'utf8')
  if (file.endsWith('.html')) {
    const html = content.replace('</head>', '  <script defer src="/atualizacao/versao.js"></script>\n</head>')
    writeFileSync(target,html.replace(/(src|href)="([^"]+\.(?:js|css|svg|webp))"/g, `$1="$2?v=${version}"`))
  } else {
    writeFileSync(target,content.replace(/url\(([^)]+\.(?:webp|svg))\)/g, `url($1?v=${version})`))
  }
}
