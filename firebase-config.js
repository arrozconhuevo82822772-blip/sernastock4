// firebase-config.js - VERSIÓN SIMPLIFICADA Y ROBUSTA
console.log('⚡ Configuración Firebase cargando...');

// Configuración de Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBA1RV-edgiqjgKscjXF4vExKCGQLPYXdI",
  authDomain: "serna-stock.firebaseapp.com",
  projectId: "serna-stock",
  storageBucket: "serna-stock.firebasestorage.app",
  messagingSenderId: "55818297044",
  appId: "1:55818297044:web:53c7cf5a58649c0e3d6541"
};

// Función para inicializar Firebase
function initializeFirebase() {
  console.log('🔄 Inicializando Firebase...');
  
  try {
    // Verificar que Firebase esté disponible
    if (typeof firebase === 'undefined') {
      console.error('❌ Firebase SDK no está disponible');
      throw new Error('Firebase SDK no cargado');
    }
    
    // Inicializar o usar instancia existente
    let app;
    try {
      app = firebase.initializeApp(firebaseConfig);
      console.log('✅ Firebase App inicializada');
    } catch (initError) {
      if (initError.code === 'app/duplicate-app') {
        console.log('🔁 Usando instancia existente de Firebase');
        app = firebase.app();
      } else {
        throw initError;
      }
    }
    
    // Inicializar Firestore
    const db = firebase.firestore();
    console.log('✅ Firestore inicializado');
    
    // Configurar para desarrollo (opcional)
    if (window.location.hostname === 'localhost') {
      console.log('💻 Modo desarrollo local');
      db.settings({
        host: 'localhost:8080',
        ssl: false
      });
    }
    
    // Hacer disponibles globalmente
    window.firebaseApp = app;
    window.db = db;
    window.firebase = firebase;
    
    console.log('🎉 Firebase configurado correctamente');
    console.log('📊 Proyecto:', app.options.projectId);
    
    // Actualizar UI
    updateFirebaseUI('✅ Conectado a Firebase', true);
    
    return db;
    
  } catch (error) {
    console.error('💥 Error crítico en Firebase:', error);
    
    // Crear base de datos local como respaldo
    const localDB = createLocalDatabase();
    window.db = localDB;
    
    updateFirebaseUI('🔧 Modo local activado', false);
    
    // Mostrar mensaje informativo
    showFirebaseError(error);
    
    return localDB;
  }
}

// Base de datos local (LocalStorage)
function createLocalDatabase() {
  console.log('💾 Creando base de datos local...');
  
  const STORAGE_KEY = 'serna_stock_local_data_v2';
  let data = {};
  
  // Cargar datos existentes
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      data = JSON.parse(saved);
    }
  } catch (e) {
    console.warn('⚠️ Error cargando datos locales:', e);
  }
  
  return {
    isLocal: true,
    
    // Guardar datos
    _save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {
        console.error('❌ Error guardando datos locales:', e);
      }
    },
    
    // Obtener colección
    collection(collectionName) {
      return {
        get: () => {
          if (!data[collectionName]) {
            data[collectionName] = [];
          }
          
          const collection = data[collectionName];
          console.log(`📥 GET local: ${collectionName} (${collection.length} items)`);
          
          return Promise.resolve({
            empty: collection.length === 0,
            size: collection.length,
            forEach: (callback) => {
              collection.forEach(doc => {
                callback({
                  id: doc.id,
                  data: () => doc
                });
              });
            },
            docs: collection.map(doc => ({
              id: doc.id,
              data: () => doc
            }))
          });
        },
        
        doc: (docId) => ({
          get: () => {
            const collection = data[collectionName] || [];
            const doc = collection.find(d => d.id === docId) || null;
            
            return Promise.resolve({
              exists: !!doc,
              data: () => doc,
              id: docId
            });
          },
          
          set: (docData) => {
            if (!data[collectionName]) {
              data[collectionName] = [];
            }
            
            const index = data[collectionName].findIndex(d => d.id === docId);
            const newDoc = { ...docData, id: docId, updatedAt: new Date().toISOString() };
            
            if (index >= 0) {
              data[collectionName][index] = newDoc;
            } else {
              newDoc.createdAt = new Date().toISOString();
              data[collectionName].push(newDoc);
            }
            
            this._save();
            return Promise.resolve();
          },
          
          update: (updateData) => {
            if (data[collectionName]) {
              const index = data[collectionName].findIndex(d => d.id === docId);
              if (index >= 0) {
                data[collectionName][index] = {
                  ...data[collectionName][index],
                  ...updateData,
                  updatedAt: new Date().toISOString()
                };
                this._save();
              }
            }
            return Promise.resolve();
          },
          
          delete: () => {
            if (data[collectionName]) {
              data[collectionName] = data[collectionName].filter(d => d.id !== docId);
              this._save();
            }
            return Promise.resolve();
          }
        }),
        
        add: (docData) => {
          if (!data[collectionName]) {
            data[collectionName] = [];
          }
          
          const newId = `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const newDoc = {
            ...docData,
            id: newId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          
          data[collectionName].push(newDoc);
          this._save();
          
          console.log(`➕ ADD local: ${collectionName}/${newId}`);
          
          return Promise.resolve({ id: newId });
        },
        
        where: (field, operator, value) => ({
          get: () => {
            const collection = data[collectionName] || [];
            let filtered = [];
            
            switch(operator) {
              case '==': filtered = collection.filter(d => d[field] === value); break;
              case '>': filtered = collection.filter(d => d[field] > value); break;
              case '<': filtered = collection.filter(d => d[field] < value); break;
              case '>=': filtered = collection.filter(d => d[field] >= value); break;
              case '<=': filtered = collection.filter(d => d[field] <= value); break;
              default: filtered = collection;
            }
            
            return Promise.resolve({
              empty: filtered.length === 0,
              size: filtered.length,
              forEach: (callback) => {
                filtered.forEach(doc => {
                  callback({
                    id: doc.id,
                    data: () => doc
                  });
                });
              }
            });
          }
        })
      };
    }
  };
}

// Actualizar UI con estado de Firebase
function updateFirebaseUI(message, isConnected) {
  setTimeout(() => {
    const statusEl = document.getElementById('cloudStatus');
    const iconEl = document.getElementById('cloudIcon');
    
    if (statusEl && iconEl) {
      statusEl.textContent = message;
      statusEl.style.color = isConnected ? '#27ae60' : '#f39c12';
      iconEl.className = isConnected ? 'fas fa-cloud' : 'fas fa-cloud-slash';
      iconEl.style.color = isConnected ? '#27ae60' : '#f39c12';
    }
  }, 500);
}

// Mostrar error de Firebase
function showFirebaseError(error) {
  setTimeout(() => {
    const errorHtml = `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        background: #e74c3c;
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 5px 20px rgba(0,0,0,0.3);
        z-index: 9999;
        max-width: 400px;
        animation: slideInRight 0.3s ease;
      ">
        <div style="display: flex; align-items: flex-start; gap: 10px;">
          <i class="fas fa-exclamation-triangle" style="font-size: 1.2rem;"></i>
          <div>
            <strong style="display: block; margin-bottom: 5px;">⚠️ Modo Local Activado</strong>
            <p style="margin: 0; font-size: 0.9rem; opacity: 0.9;">
              Los datos se guardarán en tu navegador.
              <br>
              <small>Error: ${error.message}</small>
            </p>
          </div>
          <button onclick="this.parentElement.parentElement.remove()" 
                  style="background: none; border: none; color: white; cursor: pointer; padding: 0; margin-left: 10px;">
            ✕
          </button>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', errorHtml);
  }, 1000);
}

// Esperar a que Firebase SDK cargue
function waitForFirebaseSDK() {
  const maxAttempts = 50;
  let attempts = 0;
  
  const checkInterval = setInterval(() => {
    attempts++;
    
    if (typeof firebase !== 'undefined') {
      clearInterval(checkInterval);
      console.log('🎯 Firebase SDK disponible, inicializando...');
      initializeFirebase();
    } else if (attempts >= maxAttempts) {
      clearInterval(checkInterval);
      console.warn('⏰ Firebase SDK no cargó, usando modo local');
      window.db = createLocalDatabase();
      updateFirebaseUI('⚠️ Firebase no disponible', false);
    }
  }, 100);
}

// Iniciar la verificación
waitForFirebaseSDK();

console.log('✅ firebase-config.js cargado');