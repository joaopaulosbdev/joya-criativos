async function authenticate(firebase, details, password, register) {
  const {auth,api,ref,firestore} = firebase
  // Identificador interno do provedor de senha. O domínio reservado não recebe e-mails.
  const alias = details.phone + '@clientes.joya-criativos.invalid'
  if (!register) {
    await api.signInWithEmailAndPassword(auth,alias,password)
    return
  }
  const {user} = password
    ? await api.createUserWithEmailAndPassword(auth,alias,password)
    : await api.signInAnonymously(auth)
  try {
    await firestore.setDoc(ref('customers/'+user.uid),details)
  } catch {
    // A conta já existe. A próxima abertura retoma o preenchimento do perfil.
    throw Error('profile')
  }
}

function phoneLogin(enter, register = false, previousPhone = '') {
  const title = register ? 'Criar conta' : 'Entrar na Joya'
  show(title,`<form class="delivery">
    <label>Telefone com DDD<input name="phone" type="tel" autocomplete="username" required maxlength="20" placeholder="(82) 99999-9999"></label>
    ${register ? '<label>Nome completo<input name="name" autocomplete="name" required maxlength="100"></label>' : ''}
    ${register ? '<p>A senha é opcional. Sem ela, seus pedidos ficam disponíveis somente neste navegador.</p>' : ''}
    <label>Senha<input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" ${register ? '' : 'required'}
      ${register ? 'minlength="8" placeholder="Pelo menos 8 caracteres"' : ''}></label>
    ${register ? `<label>Confirmar senha<input name="confirmation" type="password" autocomplete="new-password"></label>` : ''}
    <p role="alert"></p>
    <button class="primary">${register ? 'Criar conta' : 'Entrar'}</button>
    <button class="more" type="button">${register ? 'Já tenho conta' : 'Criar conta'}</button>
  </form>`)
  const form = accountView.querySelector('form')
  const error = form.querySelector('[role=alert]')
  const fields = form.elements
  fields.phone.value = previousPhone
  form.querySelector('.more').onclick = () => phoneLogin(enter,!register,fields.phone.value)
  form.onsubmit = async event => {
    event.preventDefault()
    const phone = normalizePhone(fields.phone.value)
    const name = fields.namedItem('name')?.value.trim()
    const password = fields.password.value
    if (!/^[1-9]\d{9,10}$/.test(phone)) {
      error.textContent = 'Informe o telefone com DDD, com 10 ou 11 dígitos.'
      return
    }
    if (register && name.length < 2) {
      error.textContent = 'Informe seu nome completo.'
      return
    }
    if (register && fields.confirmation.value !== password) {
      error.textContent = 'As senhas precisam ser iguais.'
      return
    }
    const details = register ? {phone,name,address:''} : {phone}
    const close = accountView.querySelector('.bar button')
    close.disabled = true
    accountView.oncancel = event => event.preventDefault()
    for (const field of fields) field.disabled = true
    error.textContent = register ? 'Criando conta…' : 'Entrando…'
    try {
      await enter(details,password,register)
    } catch (err) {
      const messages = {
        'auth/email-already-in-use':'Telefone já cadastrado. Use “Já tenho conta”.',
        'auth/too-many-requests':'Muitas tentativas. Aguarde um pouco e tente novamente.',
        'auth/network-request-failed':'Confira sua conexão e tente novamente.',
        'auth/weak-password':'Escolha uma senha mais forte.',
        profile:'Conta criada. Feche e abra Pedidos para completar seu cadastro.'
      }
      error.textContent = messages[err.code || err.message] ||
        (register ? 'Não foi possível criar a conta. Tente novamente.' : 'Confira o telefone e a senha.')
    } finally {
      for (const field of fields) field.disabled = false
      close.disabled = false
      accountView.oncancel = null
    }
  }
}
