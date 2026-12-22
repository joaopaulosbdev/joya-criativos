async function access() {
  const [{instance,db,ref,firestore},authSdk] = await Promise.all([
    connection, import(sdk + 'firebase-auth.js')
  ])
  const auth = authSdk.getAuth(instance)
  const catalog = ref('private/catalog')
  const status = document.querySelector('#status')
  const login = document.querySelector('#signin')
  login.disabled = false
  login.onclick = async () => {
    login.disabled = true
    try {
      await authSdk.signInWithPopup(auth, new authSdk.GoogleAuthProvider())
    } catch (error) {
      status.textContent = 'Login interrompido. Permita a janela do Google e tente novamente.'
    } finally {
      login.disabled = false
    }
  }
  document.querySelector('#logout').onclick = () => authSdk.signOut(auth)
  authSdk.onAuthStateChanged(auth, async user => {
    closeOrders()
    document.querySelector('#logout').hidden = !user
    document.querySelector('#login').hidden = Boolean(user)
    document.querySelector('#editor').hidden = true
    document.querySelector('#sheet').close()
    status.textContent = ''
    if (!user) return
    status.textContent = 'Verificando acesso…'
    try {
      const snapshot = await firestore.getDocFromServer(catalog)
      if (auth.currentUser !== user) return
      let {json, revision} = snapshot.data()
      setupOrders({ref,db,firestore})
      status.textContent = ''
      startEditor(JSON.parse(json), async (data,change) => {
        const visible = {...data, products:data.products.filter(p => p.active)}
        const next = revision + 1
        await firestore.runTransaction(db, async tx => {
          const current = await tx.get(catalog)
          if (current.data().revision !== revision) throw Error('conflict')
          tx.set(catalog, {revision:next,json:JSON.stringify(data)})
          tx.set(ref('shop/catalog'), {revision:next,json:JSON.stringify(visible)})
          if (change.previous && change.previous !== change.id) {
            tx.delete(ref('images/' + change.previous))
          }
          if (change.url) {
            tx.set(ref('images/' + change.id), {url:change.url,visible:change.visible})
          } else if (change.id) {
            tx.update(ref('images/' + change.id), {visible:change.visible})
          }
        })
        revision = next
      })
    } catch (error) {
      if (auth.currentUser === user) status.textContent = error.code === 'permission-denied'
        ? 'Conta sem acesso. Saia e escolha uma conta autorizada.'
        : 'Falha ao carregar o catálogo. Confira a conexão e recarregue.'
    }
  })
}
if (connection) access().catch(() => {
  document.querySelector('#status').textContent = 'Confira a conexão e recarregue o painel.'
})
