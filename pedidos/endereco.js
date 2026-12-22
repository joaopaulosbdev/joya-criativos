const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

function addressFields(form, saved, checkout) {
  const area = form.querySelector('.address')
  const legacy = typeof saved === 'string' ? saved : ''
  area.innerHTML = `<legend>Endereço para entrega${checkout ? '' : ' (opcional)'}</legend>
    <p hidden></p>
    <label>CEP<input name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9" pattern="[0-9]{5}-?[0-9]{3}"></label>
    <div role="status"></div>
    <label>Rua<input name="street" autocomplete="address-line1" maxlength="150"></label>
    <div class="addressRow">
      <label>Número<input name="number" maxlength="20"></label>
      <label>Bairro<input name="district" autocomplete="address-level3" maxlength="100"></label>
    </div>
    <div class="addressRow">
      <label>Cidade<input name="city" autocomplete="address-level2" maxlength="100"></label>
      <label>Estado<select name="state" autocomplete="address-level1">
        <option value="">UF</option>${states.map(state => '<option>'+state+'</option>').join('')}
      </select></label>
    </div>
    <label>Complemento (opcional)<input name="extra" autocomplete="address-line2" maxlength="150" placeholder="Apartamento, bloco, referência"></label>`
  if (legacy) {
    const note = area.querySelector('p')
    note.hidden = false
    note.textContent = 'Endereço anterior: ' + legacy + '. Confira e preencha os campos para a entrega.'
  }
  const controls = Array.from(area.elements)
  const cep = form.elements.cep
  const status = area.querySelector('[role=status]')
  function format(value) {
    return value.replace(/\D/g,'').slice(0,8).replace(/^(\d{5})(\d)/,'$1-$2')
  }
  for (const control of controls) {
    control.required = checkout && control.name !== 'extra'
    if (saved && !legacy) control.value = saved[control.name] || ''
  }
  cep.value = format(cep.value)
  let request
  let last = cep.value
  const mapping = {street:'logradouro',district:'bairro',city:'localidade',state:'uf'}
  cep.oninput = async () => {
    cep.value = format(cep.value)
    if (cep.value === last) return
    request?.abort()
    if (last.length === 9) {
      for (const name of Object.keys(mapping)) form.elements[name].value = ''
    }
    last = cep.value
    status.textContent = ''
    const digits = last.replace('-','')
    if (digits.length !== 8) return
    const controller = new AbortController()
    request = controller
    const timer = setTimeout(() => controller.abort(),8000)
    status.textContent = 'Consultando CEP…'
    try {
      const response = await fetch('https://viacep.com.br/ws/' + digits + '/json/', {
        signal:controller.signal,referrerPolicy:'no-referrer'
      })
      if (!response.ok) throw Error()
      const data = await response.json()
      if (request !== controller || !area.isConnected) return
      if (data.erro) throw Error()
      for (const [name,key] of Object.entries(mapping)) {
        const field = form.elements[name]
        if (!field.value && data[key]) field.value = data[key]
      }
      form.elements.district.dispatchEvent(new Event('input',{bubbles:true}))
      status.textContent = 'Confira o endereço e complete os campos que faltam.'
    } catch {
      if (request === controller) status.textContent = 'Confira o CEP e preencha o endereço manualmente.'
    } finally {
      clearTimeout(timer)
    }
  }
  return () => {
    const address = Object.fromEntries(controls.map(field => [field.name,field.value.trim()]))
    address.cep = address.cep.replace('-','')
    if (!checkout && !Object.values(address).some(Boolean)) return legacy
    const missing = controls.find(field => field.name !== 'extra' && !address[field.name])
    if (missing) {
      form.querySelector('[role=alert]').textContent = 'Complete os campos do endereço para entrega.'
      missing.focus()
      return null
    }
    return address
  }
}
