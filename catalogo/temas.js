const normalize = text => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()

function uniqueThemes(values) {
  const names = new Map()
  for (const value of values) {
    const key = normalize(value)
    if (key && !names.has(key)) names.set(key,value.trim())
  }
  return [...names.values()]
}

function categoryThemes(products,category) {
  return uniqueThemes(products.filter(p => p.category === category).flatMap(p => p.themes || []))
    .sort((a,b) => a.localeCompare(b,'pt-BR'))
}

function editThemes(product,products) {
  const input = document.querySelector('#productThemes')
  const category = document.querySelector('#category')
  const suggestions = document.querySelector('#suggestions')
  input.value = (product?.themes || []).join(', ')
  function suggest() {
    const current = uniqueThemes(input.value.split(','))
    const selected = current.map(normalize)
    suggestions.replaceChildren()
    for (const name of categoryThemes(products,Number(category.value))) {
      if (selected.includes(normalize(name)) || [...current,name].join(', ').length > input.maxLength) continue
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = '+ ' + name
      button.onclick = () => {
        input.value = [...current,name].join(', ')
        suggest()
      }
      suggestions.append(button)
    }
  }
  category.onchange = input.oninput = suggest
  suggest()
}

let selectedTheme = ''
function themeFilters(products,category) {
  const group = document.querySelector('#themes')
  const themes = category ? categoryThemes(products,category) : []
  if (!themes.some(name => normalize(name) === selectedTheme)) selectedTheme = ''
  group.replaceChildren()
  if (!themes.length) return
  for (const name of ['',...themes]) {
    const button = document.createElement('button')
    button.textContent = name || 'Todos os temas'
    button.setAttribute('aria-pressed',normalize(name) === selectedTheme)
    button.onclick = () => {
      selectedTheme = normalize(name)
      render()
      group.querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
    group.append(button)
  }
}
