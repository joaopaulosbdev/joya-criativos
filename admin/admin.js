const el = id => document.getElementById(id)
const form = el('sheet')
const fields = form.querySelector('fieldset')
const money = value => (value / 100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})

function readPrice(input,allowZero = false) {
  const text = input.value.trim()
  if (!text) return null
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(text)) throw Error('price')
  const cents = Math.round(Number(text.replace(',','.')) * 100)
  if (!allowZero && cents < 1) throw Error('price')
  return cents
}

async function compress(file, banner) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  let scale = Math.min(1,(banner ? 1440 : 900) / Math.max(bitmap.width,bitmap.height))
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
    const url = canvas.toDataURL('image/webp',0.8)
    if (!url.startsWith('data:image/webp;base64,UklGR')) {
      bitmap.close()
      throw Error('webp')
    }
    if (url.length < (banner ? 320000 : 155000)) {
      bitmap.close()
      return url
    }
    scale *= 0.75
  }
  bitmap.close()
  throw Error('photo')
}

function startEditor(data, persist, orders) {
  el('login').hidden = true
  el('status').textContent = ''
  el('panel').hidden = false
  let current, previous, remove, base
  function showList() {
    form.hidden = true
    delete form.dataset.editing
    el('productList').hidden = false
    el('editor').scrollIntoView()
  }
  function refresh(latest) {
    data = latest
    list()
    config()
  }
  const config = setupStore(() => data,persist,refresh,orders)
  form.hidden = true
  el('productList').hidden = false
  delete form.dataset.editing
  function list() {
    const query = el('find').value.toLowerCase().trim()
    const rows = data.products.filter(p => normalize([p.name,...p.themes || []].join(' ')).includes(normalize(query)))
    el('list').replaceChildren()
    for (const product of rows) {
      const button = document.createElement('button')
      const title = document.createElement('span')
      title.textContent = product.name
      const info = document.createElement('small')
      const price = product.sale || product.price
      info.textContent = (product.active ? data.categories[product.category] : 'Pausado') +
        ' · ' + (price ? money(price) : 'A combinar')
      if (product.themes?.length) info.textContent += ' · ' + product.themes.join(', ')
      title.append(info)
      if (product.image) {
        const img = new Image()
        img.alt = ''
        button.append(img)
        getPhoto(product.image).then(url => img.src = url).catch(() => img.remove())
      }
      button.append(title)
      button.onclick = () => edit(product)
      el('list').append(button)
    }
    if (!rows.length) el('list').innerHTML = '<p>Nenhum produto encontrado.</p>'
  }
  function edit(product) {
    base = data
    current = product
    remove = false
    form.reset()
    el('error').textContent = ''
    el('heading').textContent = product ? 'Editar produto' : 'Novo produto'
    el('deleteProduct').hidden = !product
    el('highlight').checked = !!product?.highlight
    el('badge').value = product?.badge || ''
    el('category').replaceChildren(...data.categories.slice(1).map((name,i) => new Option(name,i+1)))
    el('name').value = product?.name || ''
    el('description').value = product?.description || ''
    el('category').value = product?.category || 1
    editThemes(product,data.products)
    el('active').checked = product?.active ?? true
    el('customizable').checked = product ? product.customizable !== false : false
    for (const key of ['price','sale']) {
      el(key).value = product?.[key] ? (product[key]/100).toFixed(2).replace('.',',') : ''
    }
    previous = product?.image
    el('remove').hidden = !previous
    el('preview').hidden = true
    if (previous) getPhoto(previous).then(url => {
      if (current === product && !remove && !el('photo').files.length) preview(url)
    }).catch(() => {})
    el('productList').hidden = true
    form.hidden = false
    form.dataset.editing = 'true'
    el('feedback').textContent = ''
    form.scrollIntoView()
  }
  function preview(url) {
    el('preview').src = url
    el('preview').hidden = false
    el('remove').hidden = false
  }
  el('photo').onchange = () => {
    if (el('photo').files.length) preview(URL.createObjectURL(el('photo').files[0]))
  }
  el('remove').onclick = () => {
    remove = true
    el('photo').value = ''
    el('preview').hidden = el('remove').hidden = true
  }
  el('new').onclick = () => edit(null)
  el('find').oninput = list
  el('close').onclick = showList
  form.onsubmit = async event => {
    event.preventDefault()
    const deleting = event.submitter === el('deleteProduct')
    if (deleting && (!current || !confirm('Excluir “' + current.name + '” e sua foto? Os pedidos anteriores serão preservados.'))) return
    fields.disabled = el('close').disabled = true
    el('error').textContent = ''
    const next = structuredClone(base)
    let productId = current?.id
    try {
      const file = !deleting && el('photo').files[0]
      const url = file ? await compress(file,false).catch(error => {
        throw Error(error.message === 'webp' ? 'webp' : 'photo')
      }) : null
      const image = url ? crypto.randomUUID() : remove || deleting ? null : previous || null
      let visible = true
      if (deleting) {
        next.products.splice(base.products.indexOf(current),1)
      } else {
        const price = readPrice(el('price'))
        const sale = readPrice(el('sale'))
        if (sale && sale >= price) throw Error('sale')
        const name = el('name').value.trim()
        if (!name) throw Error('name')
        visible = el('active').checked
        const product = {id:current?.id || crypto.randomUUID(),name,description:el('description').value.trim(),
          highlight:el('highlight').checked,badge:el('badge').value,
          themes:uniqueThemes(el('productThemes').value.split(',')),
          category:Number(el('category').value),price,sale,image,active:visible,customizable:el('customizable').checked}
        productId = product.id
        if (current) next.products[base.products.indexOf(current)] = product
        else next.products.unshift(product)
      }
      const saved = await persist(next,{previous,id:image,url,visible,base,productId})
      if (url) images.set(image,Promise.resolve(url))
      el('find').value = ''
      refresh(saved || next)
      showList()
      el('feedback').textContent = deleting ? 'Produto excluído.' : 'Alterações salvas.'
    } catch (error) {
      const messages = {
        name:'Informe o nome.', price:'Use valores positivos como 29,90.',
        sale:'Informe um preço normal maior que o promocional.',
        photo:'Escolha outra foto em JPEG, PNG ou WebP.',
        webp:'Este navegador não gerou WebP. Use outro navegador atualizado para enviar a foto.',
        conflict:'Este cadastro mudou em outro aparelho. Feche e abra a edição novamente para ver a versão atual.'
      }
      el('error').textContent = messages[error.message] || 'Não foi possível salvar. Verifique a conexão e tente novamente.'
    } finally {
      fields.disabled = el('close').disabled = false
    }
  }
  refresh(data)
  return refresh
}
