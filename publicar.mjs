import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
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
