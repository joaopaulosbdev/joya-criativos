const sdk = 'https://www.gstatic.com/firebasejs/11.10.0/'
async function connect() {
  const [app, firestore, config] = await Promise.all([
    import(sdk + 'firebase-app.js'),
    import(sdk + 'firebase-firestore.js'),
    fetch('/__/firebase/init.json').then(response => response.json())
  ])
  const options = {...config, appId:'1:796884313295:web:27c3574ecdbb354bb6c3ba'}
  const instance = document.querySelector('.store, #history') ? app.initializeApp(options,'loja') : app.initializeApp(options)
  const db = firestore.getFirestore(instance)
  return {instance, db, firestore, ref: path => firestore.doc(db, path)}
}

const images = new Map()
async function getPhoto(id) {
  if (!images.has(id)) {
    const {ref, firestore} = await connection
    if (!images.has(id)) {
      const request = firestore.getDoc(ref('images/' + id)).then(snapshot => snapshot.data().url)
      images.set(id, request)
      request.catch(() => images.delete(id))
    }
  }
  return images.get(id)
}
const connection = location.protocol === 'https:' ? connect() : null
