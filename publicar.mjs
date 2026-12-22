import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'

const files = [
  'index.html', 'logo.svg', 'capa.webp',
  'admin/index.html', 'admin/admin.css', 'admin/acesso.js', 'admin/admin.js',
  'catalogo/nuvem.js', 'admin/pedidos.js',
  'pedidos/pedidos.js', 'pedidos/endereco.js', 'pedidos/login.js', 'pedidos/conta.js', 'pedidos/pedidos.css',
  'catalogo/loja.css', 'catalogo/catalogo.js',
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

// Cada revisão do painel aponta para as versões correspondentes dos scripts e estilos.
const panel = 'dist/admin/index.html'
const html = readFileSync(panel,'utf8').replace(/(src|href)="([^"]+\.(?:js|css))"/g, (_,attr,file) => {
  const hash = createHash('sha256').update(readFileSync('dist/admin/' + file)).digest('hex').slice(0,12)
  return `${attr}="${file}?v=${hash}"`
})
writeFileSync(panel,html)
