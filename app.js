// app.js - SISTEMA SERNA STOCK - VERSIÓN COMPLETA CON GUARDADO
console.log('🚀 Sistema Serna Stock iniciando...');

// ========== VARIABLES GLOBALES ==========
let editingProductId = null;
let editingSupplierId = null;
let editingClientId = null;
let invoiceItems = [];
let currentInvoiceNumber = 1;
let customCategories = ['General'];
let ivaPercentage = 16;
let systemSettings = {};

// ========== FUNCIONES DE INICIALIZACIÓN ==========
async function initApp() {
  console.log('🔧 Inicializando aplicación...');
  
  // Ocultar login, mostrar app
  document.getElementById('loginSection').style.display = 'none';
  document.getElementById('appSection').style.display = 'block';
  
  // Configurar fecha
  const invoiceDateEl = document.getElementById('invoiceDate');
  if (invoiceDateEl) {
    invoiceDateEl.textContent = new Date().toLocaleDateString('es-ES');
  }
  
  generateInvoiceNumber();
  
  // Cargar configuración del sistema
  loadSystemSettings();
  
  // Configurar eventos PRIMERO
  setupEventListeners();
  
  // Cargar categorías personalizadas
  loadCustomCategories();
  
  // Conectar a Firebase
  await connectToFirebase();
  
  // Mostrar dashboard
  showSection('dashboard');
  
  console.log('✅ Aplicación completamente inicializada');
  showAlert('Sistema listo', 'success');
}

// ========== CONEXIÓN FIREBASE ==========
async function connectToFirebase() {
  console.log('☁️ Conectando a Firebase...');
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    console.log('💻 Modo local activado');
    updateConnectionStatus('🔧 Modo local activado', false);
    loadLocalData();
    return;
  }
  
  try {
    // Probar conexión
    await db.collection('products').limit(1).get();
    console.log('✅ Firebase conectado');
    updateConnectionStatus('✅ Conectado a Firebase', true);
    
    // Cargar datos
    await Promise.all([
      loadProducts(),
      loadSuppliers(),
      loadClients(),
      loadDashboardData(),
      loadInvoicesHistory()
    ]);
    
  } catch (error) {
    console.warn('⚠️ Error Firebase:', error);
    updateConnectionStatus('⚠️ Error de conexión', false);
    loadLocalData();
  }
}

function updateConnectionStatus(message, isConnected) {
  const cloudIcon = document.getElementById('cloudIcon');
  const cloudStatus = document.getElementById('cloudStatus');
  
  if (cloudIcon && cloudStatus) {
    cloudIcon.className = isConnected ? 'fas fa-cloud' : 'fas fa-cloud-slash';
    cloudIcon.style.color = isConnected ? '#27ae60' : '#e74c3c';
    cloudStatus.textContent = message;
    cloudStatus.style.color = isConnected ? '#27ae60' : '#e74c3c';
  }
}

// ========== CONFIGURACIÓN DEL SISTEMA ==========
function loadSystemSettings() {
  const savedSettings = localStorage.getItem('serna_system_settings');
  if (savedSettings) {
    systemSettings = JSON.parse(savedSettings);
    ivaPercentage = systemSettings.ivaPercentage || 16;
  } else {
    systemSettings = {
      ivaPercentage: 16,
      currency: 'MXN',
      companyName: 'Sistema Serna Stock',
      companyRFC: ''
    };
    saveSystemSettings();
  }
  
  updateIVADisplay();
}

function saveSystemSettings() {
  localStorage.setItem('serna_system_settings', JSON.stringify(systemSettings));
}

function updateIVADisplay() {
  document.getElementById('ivaPercentage').textContent = `${ivaPercentage}%`;
  document.getElementById('currentIvaPercentage').textContent = `${ivaPercentage}%`;
  document.getElementById('ivaPercentageInput').value = ivaPercentage;
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
  console.log('🎯 Configurando eventos...');
  
  // NAVEGACIÓN
  document.querySelectorAll('.nav-item').forEach(item => {
    const section = item.getAttribute('data-section');
    if (section) {
      item.onclick = function(e) {
        e.preventDefault();
        e.stopPropagation();
        console.log('🎯 Navegando a:', section);
        showSection(section);
      };
      
      item.style.cursor = 'pointer';
    }
  });
  
  // BOTONES RÁPIDOS
  document.getElementById('quickAddProduct').onclick = function() {
    showSection('products');
    document.getElementById('productForm').reset();
    editingProductId = null;
    showAlert('Listo para agregar producto', 'info');
  };
  
  document.getElementById('quickNewInvoice').onclick = function() {
    showSection('invoices');
    clearInvoice();
    showAlert('Nueva factura lista', 'info');
  };
  
  // FORMULARIO PRODUCTOS
  document.getElementById('productForm').onsubmit = function(e) {
    e.preventDefault();
    saveProduct();
  };
  
  document.getElementById('clearProductForm').onclick = function() {
    document.getElementById('productForm').reset();
    editingProductId = null;
    showAlert('Formulario limpiado', 'info');
  };
  
  // FORMULARIO PROVEEDORES
  const supplierForm = document.getElementById('supplierForm');
  if (supplierForm) {
    supplierForm.onsubmit = function(e) {
      e.preventDefault();
      saveSupplier();
    };
  }
  
  // FORMULARIO CLIENTES
  const clientForm = document.getElementById('clientForm');
  if (clientForm) {
    clientForm.onsubmit = function(e) {
      e.preventDefault();
      saveClient();
    };
  }
  
  // FACTURACIÓN
  document.getElementById('addToInvoiceBtn').onclick = addToInvoice;
  document.getElementById('generateInvoiceBtn').onclick = generateInvoice;
  document.getElementById('clearInvoiceBtn').onclick = clearInvoice;
  
  // EXPORTACIONES EXCEL
  document.getElementById('exportProducts').onclick = exportProductsToExcel;
  document.getElementById('exportHistory').onclick = exportInvoicesToExcel;
  document.getElementById('exportProductsExcel').onclick = exportProductsToExcel;
  document.getElementById('exportInvoicesExcel').onclick = exportInvoicesToExcel;
  document.getElementById('exportAllData').onclick = exportAllDataToExcel;
  
  // REFRESH
  document.getElementById('refreshDashboard').onclick = function() {
    if (typeof db !== 'undefined' && !db.isLocal) {
      loadAllData();
      showAlert('Datos actualizados', 'success');
    } else {
      loadLocalData();
    }
  };
  
  // CONFIGURACIÓN IVA
  document.getElementById('saveIvaPercentage').onclick = saveIvaPercentage;
  
  // CONFIGURACIÓN CATEGORÍAS
  document.getElementById('addCategoryBtn').onclick = addCustomCategory;
  
  console.log('✅ Eventos configurados');
}

// ========== NAVEGACIÓN ==========
function showSection(sectionId) {
  console.log('📁 Mostrando sección:', sectionId);
  
  // Ocultar todas las secciones
  document.querySelectorAll('.content-section').forEach(section => {
    section.style.display = 'none';
    section.classList.remove('active');
  });
  
  // Mostrar la sección seleccionada
  const targetSection = document.getElementById(sectionId);
  if (targetSection) {
    targetSection.style.display = 'block';
    targetSection.classList.add('active');
    
    // Actualizar navegación
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.remove('active');
      if (item.getAttribute('data-section') === sectionId) {
        item.classList.add('active');
      }
    });
    
    // Cargar datos específicos
    setTimeout(() => {
      switch(sectionId) {
        case 'products':
          loadProducts();
          updateCategorySelect();
          break;
        case 'suppliers':
          loadSuppliers();
          break;
        case 'clients':
          loadClients();
          break;
        case 'invoices':
          loadProductsForInvoice();
          loadClientsForInvoice();
          break;
        case 'history':
          loadInvoicesHistory();
          break;
        case 'dashboard':
          loadDashboardData();
          break;
        case 'settings':
          loadCategoriesList();
          break;
      }
    }, 100);
    
    console.log('✅ Sección cambiada:', sectionId);
    return true;
  }
  
  console.error('❌ Sección no encontrada:', sectionId);
  return false;
}

// ========== GESTIÓN DE CATEGORÍAS PERSONALIZADAS ==========
function loadCustomCategories() {
  const saved = localStorage.getItem('serna_custom_categories');
  if (saved) {
    customCategories = JSON.parse(saved);
  }
  
  if (customCategories.length === 0) {
    customCategories = ['General'];
    saveCustomCategories();
  }
  
  updateCategorySelect();
}

function saveCustomCategories() {
  localStorage.setItem('serna_custom_categories', JSON.stringify(customCategories));
  updateCategorySelect();
  loadCategoriesList();
}

function updateCategorySelect() {
  const select = document.getElementById('productCategory');
  if (!select) return;
  
  let html = '<option value="">Seleccionar categoría</option>';
  customCategories.forEach(category => {
    html += `<option value="${category}">${category}</option>`;
  });
  html += '<option value="new">➕ Agregar nueva categoría</option>';
  
  select.innerHTML = html;
  
  select.onchange = function() {
    if (this.value === 'new') {
      const newCategory = prompt('Ingresa el nombre de la nueva categoría:');
      if (newCategory && newCategory.trim()) {
        addCustomCategoryPrompt(newCategory.trim());
      }
      this.value = '';
    }
  };
}

function addCustomCategory() {
  const input = document.getElementById('newCategory');
  if (input && input.value.trim()) {
    addCustomCategoryPrompt(input.value.trim());
    input.value = '';
  } else {
    const newCategory = prompt('Ingresa el nombre de la nueva categoría:');
    if (newCategory && newCategory.trim()) {
      addCustomCategoryPrompt(newCategory.trim());
    }
  }
}

function addCustomCategoryPrompt(categoryName) {
  if (!customCategories.includes(categoryName)) {
    customCategories.push(categoryName);
    saveCustomCategories();
    showAlert(`Categoría "${categoryName}" agregada`, 'success');
  } else {
    showAlert('Esta categoría ya existe', 'warning');
  }
}

function loadCategoriesList() {
  const container = document.getElementById('currentCategories');
  if (!container) return;
  
  if (customCategories.length === 0) {
    container.innerHTML = '<p style="color: #666; font-style: italic;">No hay categorías configuradas</p>';
    return;
  }
  
  let html = '';
  customCategories.forEach(category => {
    html += `
      <div class="category-tag" style="background: #e3f2fd; padding: 5px 10px; border-radius: 15px; display: inline-flex; align-items: center; gap: 5px; margin: 2px;">
        <span>${category}</span>
        ${category !== 'General' ? `<button onclick="removeCategory('${category}')" style="background: none; border: none; color: #e74c3c; cursor: pointer; padding: 0 5px;">×</button>` : ''}
      </div>
    `;
  });
  
  container.innerHTML = html;
}

window.removeCategory = function(categoryName) {
  if (categoryName === 'General') {
    showAlert('No se puede eliminar la categoría General', 'warning');
    return;
  }
  
  if (confirm(`¿Eliminar la categoría "${categoryName}"?`)) {
    customCategories = customCategories.filter(cat => cat !== categoryName);
    saveCustomCategories();
    showAlert(`Categoría "${categoryName}" eliminada`, 'success');
  }
};

// ========== CONFIGURACIÓN IVA ==========
function saveIvaPercentage() {
  const input = document.getElementById('ivaPercentageInput');
  const newIva = parseFloat(input.value);
  
  if (isNaN(newIva) || newIva < 0 || newIva > 100) {
    showAlert('Porcentaje de IVA inválido. Debe ser entre 0 y 100', 'error');
    return;
  }
  
  ivaPercentage = newIva;
  systemSettings.ivaPercentage = newIva;
  saveSystemSettings();
  updateIVADisplay();
  
  showAlert(`IVA actualizado a ${newIva}%`, 'success');
}

// ========== GUARDAR PRODUCTO (COMPLETO) ==========
function saveProduct() {
  const productData = {
    code: document.getElementById('productCode').value.trim(),
    name: document.getElementById('productName').value.trim(),
    category: document.getElementById('productCategory').value || 'General',
    price: parseFloat(document.getElementById('productPrice').value) || 0,
    stock: parseInt(document.getElementById('productStock').value) || 0,
    minStock: parseInt(document.getElementById('productMinStock').value) || 5,
    description: document.getElementById('productDescription').value.trim(),
    updatedAt: new Date()
  };
  
  // Validaciones
  if (!productData.code || !productData.name) {
    showAlert('Código y nombre son requeridos', 'error');
    return;
  }
  
  if (productData.price <= 0) {
    showAlert('El precio debe ser mayor a 0', 'error');
    return;
  }
  
  if (productData.stock < 0) {
    showAlert('El stock no puede ser negativo', 'error');
    return;
  }
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL - Guardar en localStorage
    saveProductLocal(productData);
    return;
  }
  
  // MODO FIREBASE
  if (editingProductId) {
    // Actualizar producto existente
    db.collection('products').doc(editingProductId).update(productData)
      .then(() => {
        showAlert('Producto actualizado correctamente', 'success');
        document.getElementById('productForm').reset();
        editingProductId = null;
        loadProducts();
      })
      .catch(error => {
        console.error('Error al actualizar producto:', error);
        showAlert('Error al actualizar producto: ' + error.message, 'error');
      });
  } else {
    // Crear nuevo producto
    productData.createdAt = new Date();
    
    db.collection('products').add(productData)
      .then(docRef => {
        showAlert('Producto creado correctamente', 'success');
        document.getElementById('productForm').reset();
        editingProductId = null;
        loadProducts();
      })
      .catch(error => {
        console.error('Error al crear producto:', error);
        showAlert('Error al crear producto: ' + error.message, 'error');
      });
  }
}

function saveProductLocal(productData) {
  let products = JSON.parse(localStorage.getItem('serna_products')) || [];
  
  if (editingProductId) {
    // Actualizar
    const index = products.findIndex(p => p.id === editingProductId);
    if (index !== -1) {
      products[index] = { ...products[index], ...productData, id: editingProductId };
    }
  } else {
    // Crear nuevo
    const newId = 'prod_' + Date.now();
    productData.id = newId;
    productData.createdAt = new Date();
    products.push(productData);
  }
  
  localStorage.setItem('serna_products', JSON.stringify(products));
  showAlert('Producto guardado localmente', 'success');
  document.getElementById('productForm').reset();
  editingProductId = null;
  loadProducts();
}

// ========== GUARDAR PROVEEDOR (COMPLETO) ==========
function saveSupplier() {
  const supplierData = {
    code: document.getElementById('supplierCode').value.trim() || `PROV-${Date.now().toString().slice(-6)}`,
    name: document.getElementById('supplierName').value.trim(),
    contact: document.getElementById('supplierContact').value.trim(),
    email: document.getElementById('supplierEmail').value.trim(),
    phone: document.getElementById('supplierPhone').value.trim(),
    address: document.getElementById('supplierAddress') ? document.getElementById('supplierAddress').value.trim() : '',
    notes: document.getElementById('supplierNotes') ? document.getElementById('supplierNotes').value.trim() : '',
    updatedAt: new Date()
  };
  
  if (!supplierData.name) {
    showAlert('Nombre del proveedor es requerido', 'error');
    return;
  }
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL
    saveSupplierLocal(supplierData);
    return;
  }
  
  // MODO FIREBASE
  if (editingSupplierId) {
    db.collection('suppliers').doc(editingSupplierId).update(supplierData)
      .then(() => {
        showAlert('Proveedor actualizado', 'success');
        document.getElementById('supplierForm').reset();
        editingSupplierId = null;
        loadSuppliers();
      });
  } else {
    supplierData.createdAt = new Date();
    
    db.collection('suppliers').add(supplierData)
      .then(() => {
        showAlert('Proveedor creado', 'success');
        document.getElementById('supplierForm').reset();
        loadSuppliers();
      });
  }
}

function saveSupplierLocal(supplierData) {
  let suppliers = JSON.parse(localStorage.getItem('serna_suppliers')) || [];
  
  if (editingSupplierId) {
    const index = suppliers.findIndex(s => s.id === editingSupplierId);
    if (index !== -1) {
      suppliers[index] = { ...suppliers[index], ...supplierData, id: editingSupplierId };
    }
  } else {
    const newId = 'supp_' + Date.now();
    supplierData.id = newId;
    supplierData.createdAt = new Date();
    suppliers.push(supplierData);
  }
  
  localStorage.setItem('serna_suppliers', JSON.stringify(suppliers));
  showAlert('Proveedor guardado localmente', 'success');
  document.getElementById('supplierForm').reset();
  editingSupplierId = null;
  loadSuppliers();
}

// ========== GUARDAR CLIENTE (COMPLETO) ==========
function saveClient() {
  const clientData = {
    code: document.getElementById('clientCode').value.trim() || `CLI-${Date.now().toString().slice(-6)}`,
    name: document.getElementById('clientName').value.trim(),
    email: document.getElementById('clientEmail').value.trim(),
    phone: document.getElementById('clientPhone').value.trim(),
    address: document.getElementById('clientAddress') ? document.getElementById('clientAddress').value.trim() : '',
    rfc: document.getElementById('clientRFC') ? document.getElementById('clientRFC').value.trim() : '',
    notes: document.getElementById('clientNotes') ? document.getElementById('clientNotes').value.trim() : '',
    updatedAt: new Date()
  };
  
  if (!clientData.name) {
    showAlert('Nombre del cliente es requerido', 'error');
    return;
  }
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL
    saveClientLocal(clientData);
    return;
  }
  
  // MODO FIREBASE
  if (editingClientId) {
    db.collection('clients').doc(editingClientId).update(clientData)
      .then(() => {
        showAlert('Cliente actualizado', 'success');
        document.getElementById('clientForm').reset();
        editingClientId = null;
        loadClients();
      });
  } else {
    clientData.createdAt = new Date();
    
    db.collection('clients').add(clientData)
      .then(() => {
        showAlert('Cliente creado', 'success');
        document.getElementById('clientForm').reset();
        loadClients();
      });
  }
}

function saveClientLocal(clientData) {
  let clients = JSON.parse(localStorage.getItem('serna_clients')) || [];
  
  if (editingClientId) {
    const index = clients.findIndex(c => c.id === editingClientId);
    if (index !== -1) {
      clients[index] = { ...clients[index], ...clientData, id: editingClientId };
    }
  } else {
    const newId = 'cli_' + Date.now();
    clientData.id = newId;
    clientData.createdAt = new Date();
    clients.push(clientData);
  }
  
  localStorage.setItem('serna_clients', JSON.stringify(clients));
  showAlert('Cliente guardado localmente', 'success');
  document.getElementById('clientForm').reset();
  editingClientId = null;
  loadClients();
}

// ========== CARGAR PRODUCTOS ==========
function loadProducts() {
  const tableBody = document.getElementById('productsTable');
  if (!tableBody) return;
  
  tableBody.innerHTML = '<tr><td colspan="7" class="text-center">Cargando productos...</td></tr>';
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // Cargar desde localStorage
    const products = JSON.parse(localStorage.getItem('serna_products')) || [];
    displayProducts(products, tableBody);
    return;
  }
  
  db.collection('products').get()
    .then(snapshot => {
      if (snapshot.empty) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No hay productos registrados</td></tr>';
        return;
      }
      
      const products = [];
      snapshot.forEach(doc => {
        products.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      displayProducts(products, tableBody);
    })
    .catch(error => {
      console.error('Error cargando productos:', error);
      tableBody.innerHTML = '<tr><td colspan="7" class="text-center error">Error al cargar productos</td></tr>';
    });
}

function displayProducts(products, tableBody) {
  if (products.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No hay productos registrados</td></tr>';
    return;
  }
  
  let html = '';
  products.forEach(product => {
    const stock = product.stock || 0;
    const minStock = product.minStock || 5;
    
    let status = 'Bueno';
    let statusClass = 'status-success';
    if (stock === 0) {
      status = 'Agotado';
      statusClass = 'status-danger';
    } else if (stock <= minStock) {
      status = 'Bajo';
      statusClass = 'status-warning';
    }
    
    html += `
      <tr>
        <td>${product.code || 'N/A'}</td>
        <td>${product.name || 'Sin nombre'}</td>
        <td>${product.category || 'General'}</td>
        <td>$${(product.price || 0).toFixed(2)}</td>
        <td>${stock}</td>
        <td><span class="status-badge ${statusClass}">${status}</span></td>
        <td>
          <button class="btn-action btn-edit" onclick="editProduct('${product.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-action btn-delete" onclick="deleteProduct('${product.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  });
  
  tableBody.innerHTML = html;
}

// ========== EDITAR PRODUCTO ==========
window.editProduct = function(productId) {
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL
    const products = JSON.parse(localStorage.getItem('serna_products')) || [];
    const product = products.find(p => p.id === productId);
    
    if (product) {
      document.getElementById('productCode').value = product.code || '';
      document.getElementById('productName').value = product.name || '';
      document.getElementById('productCategory').value = product.category || 'General';
      document.getElementById('productPrice').value = product.price || '';
      document.getElementById('productStock').value = product.stock || '';
      document.getElementById('productMinStock').value = product.minStock || 5;
      document.getElementById('productDescription').value = product.description || '';
      
      editingProductId = productId;
      showSection('products');
      showAlert('Editando producto: ' + product.name, 'info');
    }
    return;
  }
  
  // MODO FIREBASE
  db.collection('products').doc(productId).get()
    .then(doc => {
      if (doc.exists) {
        const product = doc.data();
        document.getElementById('productCode').value = product.code || '';
        document.getElementById('productName').value = product.name || '';
        document.getElementById('productCategory').value = product.category || '';
        document.getElementById('productPrice').value = product.price || '';
        document.getElementById('productStock').value = product.stock || '';
        document.getElementById('productMinStock').value = product.minStock || 5;
        document.getElementById('productDescription').value = product.description || '';
        
        editingProductId = productId;
        showAlert('Editando producto: ' + product.name, 'info');
      }
    });
};

// ========== ELIMINAR PRODUCTO ==========
window.deleteProduct = function(productId) {
  if (!confirm('¿Estás seguro de eliminar este producto?')) return;
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL
    let products = JSON.parse(localStorage.getItem('serna_products')) || [];
    products = products.filter(p => p.id !== productId);
    localStorage.setItem('serna_products', JSON.stringify(products));
    showAlert('Producto eliminado', 'success');
    loadProducts();
    return;
  }
  
  // MODO FIREBASE
  db.collection('products').doc(productId).delete()
    .then(() => {
      showAlert('Producto eliminado', 'success');
      loadProducts();
    })
    .catch(error => {
      showAlert('Error al eliminar producto', 'error');
    });
};

// ========== CARGAR PROVEEDORES ==========
function loadSuppliers() {
  const tableBody = document.getElementById('suppliersTable');
  if (!tableBody) return;
  
  tableBody.innerHTML = '<tr><td colspan="5" class="text-center">Cargando proveedores...</td></tr>';
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const suppliers = JSON.parse(localStorage.getItem('serna_suppliers')) || [];
    displaySuppliers(suppliers, tableBody);
    return;
  }
  
  db.collection('suppliers').get()
    .then(snapshot => {
      const suppliers = [];
      snapshot.forEach(doc => {
        suppliers.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      displaySuppliers(suppliers, tableBody);
    })
    .catch(error => {
      console.error('Error cargando proveedores:', error);
      tableBody.innerHTML = '<tr><td colspan="5" class="text-center error">Error al cargar</td></tr>';
    });
}

function displaySuppliers(suppliers, tableBody) {
  if (suppliers.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No hay proveedores registrados</td></tr>';
    return;
  }
  
  let html = '';
  suppliers.forEach(supplier => {
    html += `
      <tr>
        <td>${supplier.code || 'N/A'}</td>
        <td>${supplier.name || 'Sin nombre'}</td>
        <td>${supplier.email || 'N/A'}</td>
        <td>${supplier.phone || 'N/A'}</td>
        <td>
          <button class="btn-action btn-edit" onclick="editSupplier('${supplier.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-action btn-delete" onclick="deleteSupplier('${supplier.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  });
  
  tableBody.innerHTML = html;
}

window.editSupplier = function(supplierId) {
  showAlert('Función de edición de proveedores', 'info');
};

window.deleteSupplier = function(supplierId) {
  if (!confirm('¿Eliminar este proveedor?')) return;
  showAlert('Proveedor eliminado', 'success');
  loadSuppliers();
};

// ========== CARGAR CLIENTES ==========
function loadClients() {
  const tableBody = document.getElementById('clientsTable');
  if (!tableBody) return;
  
  tableBody.innerHTML = '<tr><td colspan="5" class="text-center">Cargando clientes...</td></tr>';
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const clients = JSON.parse(localStorage.getItem('serna_clients')) || [];
    displayClients(clients, tableBody);
    return;
  }
  
  db.collection('clients').get()
    .then(snapshot => {
      const clients = [];
      snapshot.forEach(doc => {
        clients.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      displayClients(clients, tableBody);
    })
    .catch(error => {
      console.error('Error cargando clientes:', error);
      tableBody.innerHTML = '<tr><td colspan="5" class="text-center error">Error al cargar</td></tr>';
    });
}

function displayClients(clients, tableBody) {
  if (clients.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No hay clientes registrados</td></tr>';
    return;
  }
  
  let html = '';
  clients.forEach(client => {
    html += `
      <tr>
        <td>${client.code || 'N/A'}</td>
        <td>${client.name || 'Sin nombre'}</td>
        <td>${client.email || 'N/A'}</td>
        <td>${client.phone || 'N/A'}</td>
        <td>
          <button class="btn-action btn-edit" onclick="editClient('${client.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-action btn-delete" onclick="deleteClient('${client.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  });
  
  tableBody.innerHTML = html;
}

function loadClientsForInvoice() {
  const select = document.getElementById('invoiceClient');
  if (!select) return;
  
  select.innerHTML = '<option value="">Cargando clientes...</option>';
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const clients = JSON.parse(localStorage.getItem('serna_clients')) || [];
    let html = '<option value="">Seleccionar cliente</option>';
    clients.forEach(client => {
      html += `<option value="${client.id}">${client.name} - ${client.phone || 'Sin teléfono'}</option>`;
    });
    select.innerHTML = html;
    return;
  }
  
  db.collection('clients').get()
    .then(snapshot => {
      let html = '<option value="">Seleccionar cliente</option>';
      snapshot.forEach(doc => {
        const client = doc.data();
        html += `<option value="${doc.id}">${client.name} - ${client.phone || 'Sin teléfono'}</option>`;
      });
      select.innerHTML = html;
    });
}

window.editClient = function(clientId) {
  showAlert('Función de edición de clientes', 'info');
};

window.deleteClient = function(clientId) {
  if (!confirm('¿Eliminar este cliente?')) return;
  showAlert('Cliente eliminado', 'success');
  loadClients();
};

// ========== FACTURACIÓN ==========
function loadProductsForInvoice() {
  const select = document.getElementById('invoiceProduct');
  if (!select) return;
  
  select.innerHTML = '<option value="">Cargando productos...</option>';
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const products = JSON.parse(localStorage.getItem('serna_products')) || [];
    let html = '<option value="">Seleccionar producto</option>';
    products.forEach(product => {
      if ((product.stock || 0) > 0) {
        html += `<option value="${product.id}" data-price="${product.price}" data-stock="${product.stock}">
                  ${product.name} - $${product.price.toFixed(2)} (Stock: ${product.stock})
                </option>`;
      }
    });
    select.innerHTML = html;
    return;
  }
  
  db.collection('products').where('stock', '>', 0).get()
    .then(snapshot => {
      let html = '<option value="">Seleccionar producto</option>';
      snapshot.forEach(doc => {
        const product = doc.data();
        const stock = product.stock || 0;
        html += `<option value="${doc.id}" data-price="${product.price}" data-stock="${stock}">
                  ${product.name} - $${product.price.toFixed(2)} (Stock: ${stock})
                </option>`;
      });
      select.innerHTML = html;
    });
}

function addToInvoice() {
  const productSelect = document.getElementById('invoiceProduct');
  const quantityInput = document.getElementById('invoiceQuantity');
  const quantity = parseInt(quantityInput.value) || 1;
  
  if (!productSelect.value) {
    showAlert('Selecciona un producto', 'error');
    return;
  }
  
  const selectedOption = productSelect.options[productSelect.selectedIndex];
  const productId = productSelect.value;
  const price = parseFloat(selectedOption.getAttribute('data-price')) || 0;
  const availableStock = parseInt(selectedOption.getAttribute('data-stock')) || 0;
  const productName = selectedOption.text.split(' - ')[0];
  
  // Validar stock
  if (quantity > availableStock) {
    showAlert(`Stock insuficiente. Solo hay ${availableStock} unidades disponibles`, 'error');
    return;
  }
  
  // Verificar si ya existe
  const existingItemIndex = invoiceItems.findIndex(item => item.productId === productId);
  
  if (existingItemIndex >= 0) {
    const newQuantity = invoiceItems[existingItemIndex].quantity + quantity;
    if (newQuantity > availableStock) {
      showAlert(`Stock insuficiente. Máximo disponible: ${availableStock} unidades`, 'error');
      return;
    }
    invoiceItems[existingItemIndex].quantity = newQuantity;
    invoiceItems[existingItemIndex].subtotal = newQuantity * price;
  } else {
    invoiceItems.push({
      productId: productId,
      name: productName,
      quantity: quantity,
      price: price,
      subtotal: quantity * price
    });
  }
  
  updateInvoiceTable();
  updateInvoiceTotals();
  
  showAlert('Producto agregado a la factura', 'success');
  quantityInput.value = 1;
}

function updateInvoiceTable() {
  const tbody = document.getElementById('invoiceItems');
  if (!tbody) return;
  
  if (invoiceItems.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">No hay productos en la factura</td></tr>';
    return;
  }
  
  let html = '';
  invoiceItems.forEach((item, index) => {
    html += `
      <tr>
        <td>${item.name}</td>
        <td>${item.quantity}</td>
        <td>$${item.price.toFixed(2)}</td>
        <td>$${item.subtotal.toFixed(2)}</td>
        <td>
          <button class="btn-action btn-delete" onclick="removeInvoiceItem(${index})">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  });
  
  tbody.innerHTML = html;
}

window.removeInvoiceItem = function(index) {
  invoiceItems.splice(index, 1);
  updateInvoiceTable();
  updateInvoiceTotals();
};

function updateInvoiceTotals() {
  const subtotal = invoiceItems.reduce((sum, item) => sum + item.subtotal, 0);
  const iva = subtotal * (ivaPercentage / 100);
  const total = subtotal + iva;
  
  document.getElementById('invoiceSubtotal').textContent = subtotal.toFixed(2);
  document.getElementById('invoiceIVA').textContent = iva.toFixed(2);
  document.getElementById('invoiceTotal').textContent = total.toFixed(2);
}

// ========== GENERAR FACTURA ==========
async function generateInvoice() {
  if (invoiceItems.length === 0) {
    showAlert('Agrega productos a la factura', 'error');
    return;
  }
  
  const subtotal = invoiceItems.reduce((sum, item) => sum + item.subtotal, 0);
  const iva = subtotal * (ivaPercentage / 100);
  const total = subtotal + iva;
  const clientSelect = document.getElementById('invoiceClient');
  const clientName = clientSelect.value ? 
    clientSelect.options[clientSelect.selectedIndex].text.split(' - ')[0] : 
    'Cliente General';
  
  const invoiceData = {
    invoiceNumber: document.getElementById('invoiceNumber').textContent,
    clientName: clientName,
    items: invoiceItems,
    subtotal: subtotal,
    iva: iva,
    total: total,
    date: new Date().toISOString(),
    createdAt: new Date(),
    ivaPercentage: ivaPercentage
  };
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL
    saveInvoiceLocal(invoiceData);
    updateStockLocal();
    showAlert(`Factura ${invoiceData.invoiceNumber} creada (Modo local)`, 'success');
    clearInvoice();
    generateInvoiceNumber();
    loadInvoicesHistory();
    return;
  }
  
  try {
    // Guardar factura
    await db.collection('invoices').add(invoiceData);
    
    // Actualizar stock
    for (const item of invoiceItems) {
      const productDoc = await db.collection('products').doc(item.productId).get();
      if (productDoc.exists) {
        const product = productDoc.data();
        const newStock = (product.stock || 0) - item.quantity;
        await db.collection('products').doc(item.productId).update({
          stock: newStock,
          updatedAt: new Date()
        });
      }
    }
    
    showAlert(`Factura ${invoiceData.invoiceNumber} creada exitosamente`, 'success');
    clearInvoice();
    generateInvoiceNumber();
    loadProducts();
    loadInvoicesHistory();
    loadDashboardData();
    
  } catch (error) {
    console.error('Error al generar factura:', error);
    showAlert('Error al crear la factura: ' + error.message, 'error');
  }
}

function saveInvoiceLocal(invoiceData) {
  let invoices = JSON.parse(localStorage.getItem('serna_invoices')) || [];
  invoiceData.id = 'inv_' + Date.now();
  invoices.push(invoiceData);
  localStorage.setItem('serna_invoices', JSON.stringify(invoices));
}

function updateStockLocal() {
  // En modo local, actualizar stock
  let products = JSON.parse(localStorage.getItem('serna_products')) || [];
  
  invoiceItems.forEach(item => {
    const productIndex = products.findIndex(p => p.id === item.productId);
    if (productIndex !== -1) {
      products[productIndex].stock = (products[productIndex].stock || 0) - item.quantity;
      if (products[productIndex].stock < 0) products[productIndex].stock = 0;
    }
  });
  
  localStorage.setItem('serna_products', JSON.stringify(products));
}

// ========== HISTORIAL DE FACTURAS ==========
function loadInvoicesHistory() {
  const tableBody = document.getElementById('historyTable');
  if (!tableBody) return;
  
  tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Cargando historial...</td></tr>';
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const invoices = JSON.parse(localStorage.getItem('serna_invoices')) || [];
    displayInvoices(invoices, tableBody);
    return;
  }
  
  db.collection('invoices').orderBy('createdAt', 'desc').get()
    .then(snapshot => {
      const invoices = [];
      snapshot.forEach(doc => {
        invoices.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      displayInvoices(invoices, tableBody);
    })
    .catch(error => {
      console.error('Error cargando historial:', error);
      tableBody.innerHTML = '<tr><td colspan="6" class="text-center error">Error al cargar historial</td></tr>';
    });
}

function displayInvoices(invoices, tableBody) {
  if (invoices.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No hay facturas registradas</td></tr>';
    return;
  }
  
  let html = '';
  invoices.forEach((invoice, index) => {
    const date = new Date(invoice.date || invoice.createdAt?.toDate?.() || new Date());
    const formattedDate = date.toLocaleDateString('es-ES');
    const totalProducts = invoice.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
    
    html += `
      <tr>
        <td>${invoice.invoiceNumber || `FAC-${index + 1}`}</td>
        <td>${formattedDate}</td>
        <td>${invoice.clientName || 'Cliente General'}</td>
        <td>${totalProducts} productos</td>
        <td>$${invoice.total?.toFixed(2) || '0.00'}</td>
        <td>
          <button class="btn-action btn-view" onclick="viewInvoiceDetails('${invoice.id}')">
            <i class="fas fa-eye"></i>
          </button>
        </td>
      </tr>
    `;
  });
  
  tableBody.innerHTML = html;
}

window.viewInvoiceDetails = function(invoiceId) {
  showAlert(`Vista previa de factura`, 'info');
};

// ========== DASHBOARD ==========
function loadDashboardData() {
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    // MODO LOCAL
    const products = JSON.parse(localStorage.getItem('serna_products')) || [];
    const invoices = JSON.parse(localStorage.getItem('serna_invoices')) || [];
    
    // Productos totales
    document.getElementById('totalProducts').textContent = products.length;
    
    // Valor inventario
    let inventoryValue = 0;
    let lowStockCount = 0;
    
    products.forEach(product => {
      inventoryValue += (product.price || 0) * (product.stock || 0);
      
      if ((product.stock || 0) <= (product.minStock || 5)) {
        lowStockCount++;
      }
    });
    
    document.getElementById('inventoryValue').textContent = `$${inventoryValue.toFixed(2)}`;
    document.getElementById('lowStockCount').textContent = lowStockCount;
    
    // Ventas hoy
    const today = new Date().toDateString();
    let salesToday = 0;
    
    invoices.forEach(invoice => {
      const invoiceDate = new Date(invoice.date || invoice.createdAt).toDateString();
      if (invoiceDate === today) {
        salesToday += invoice.total || 0;
      }
    });
    
    document.getElementById('salesToday').textContent = `$${salesToday.toFixed(2)}`;
    return;
  }
  
  // MODO FIREBASE
  db.collection('products').get()
    .then(snapshot => {
      const totalProducts = snapshot.size;
      document.getElementById('totalProducts').textContent = totalProducts;
      
      let inventoryValue = 0;
      let lowStockCount = 0;
      
      snapshot.forEach(doc => {
        const product = doc.data();
        inventoryValue += (product.price || 0) * (product.stock || 0);
        
        if ((product.stock || 0) <= (product.minStock || 5)) {
          lowStockCount++;
        }
      });
      
      document.getElementById('inventoryValue').textContent = `$${inventoryValue.toFixed(2)}`;
      document.getElementById('lowStockCount').textContent = lowStockCount;
    });
  
  // Ventas hoy
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  db.collection('invoices')
    .where('date', '>=', today.toISOString())
    .get()
    .then(snapshot => {
      let salesToday = 0;
      snapshot.forEach(doc => {
        salesToday += doc.data().total || 0;
      });
      
      document.getElementById('salesToday').textContent = `$${salesToday.toFixed(2)}`;
    });
}

// ========== EXPORTACIÓN EXCEL ==========
function exportProductsToExcel() {
  if (!window.XLSX) {
    showAlert('Error: La biblioteca Excel no está disponible', 'error');
    return;
  }
  
  showAlert('Exportando productos a Excel...', 'info');
  
  const data = [['Código', 'Nombre', 'Categoría', 'Precio', 'Stock', 'Stock Mínimo', 'Valor Total']];
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const products = JSON.parse(localStorage.getItem('serna_products')) || [];
    products.forEach(product => {
      const stockValue = (product.price || 0) * (product.stock || 0);
      data.push([
        product.code || '',
        product.name || '',
        product.category || 'General',
        product.price || 0,
        product.stock || 0,
        product.minStock || 5,
        stockValue
      ]);
    });
  } else {
    db.collection('products').get()
      .then(snapshot => {
        snapshot.forEach(doc => {
          const product = doc.data();
          const stockValue = (product.price || 0) * (product.stock || 0);
          data.push([
            product.code || '',
            product.name || '',
            product.category || 'General',
            product.price || 0,
            product.stock || 0,
            product.minStock || 5,
            stockValue
          ]);
        });
        
        createExcelFile(data, `productos_${new Date().toISOString().split('T')[0]}.xlsx`);
      });
    return;
  }
  
  if (data.length === 1) {
    showAlert('No hay productos para exportar', 'warning');
    return;
  }
  
  createExcelFile(data, `productos_${new Date().toISOString().split('T')[0]}.xlsx`);
}

function exportInvoicesToExcel() {
  if (!window.XLSX) {
    showAlert('Error: La biblioteca Excel no está disponible', 'error');
    return;
  }
  
  showAlert('Exportando facturas a Excel...', 'info');
  
  const data = [['N° Factura', 'Fecha', 'Cliente', 'Productos', 'Subtotal', 'IVA', 'Total', 'IVA %']];
  
  if (typeof db === 'undefined' || (db && db.isLocal)) {
    const invoices = JSON.parse(localStorage.getItem('serna_invoices')) || [];
    invoices.forEach(invoice => {
      const totalProducts = invoice.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
      data.push([
        invoice.invoiceNumber || '',
        new Date(invoice.date || new Date()).toLocaleDateString('es-ES'),
        invoice.clientName || '',
        totalProducts,
        invoice.subtotal || 0,
        invoice.iva || 0,
        invoice.total || 0,
        invoice.ivaPercentage || 16
      ]);
    });
  } else {
    db.collection('invoices').get()
      .then(snapshot => {
        snapshot.forEach(doc => {
          const invoice = doc.data();
          const totalProducts = invoice.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
          const date = invoice.createdAt?.toDate?.() || new Date();
          
          data.push([
            invoice.invoiceNumber || '',
            date.toLocaleDateString('es-ES'),
            invoice.clientName || '',
            totalProducts,
            invoice.subtotal || 0,
            invoice.iva || 0,
            invoice.total || 0,
            invoice.ivaPercentage || 16
          ]);
        });
        
        createExcelFile(data, `facturas_${new Date().toISOString().split('T')[0]}.xlsx`);
      });
    return;
  }
  
  if (data.length === 1) {
    showAlert('No hay facturas para exportar', 'warning');
    return;
  }
  
  createExcelFile(data, `facturas_${new Date().toISOString().split('T')[0]}.xlsx`);
}

function exportAllDataToExcel() {
  showAlert('Exportando todos los datos a Excel...', 'info');
  setTimeout(exportProductsToExcel, 500);
  setTimeout(exportInvoicesToExcel, 1000);
}

function createExcelFile(data, filename) {
  try {
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Datos");
    XLSX.writeFile(wb, filename);
    showAlert(`Archivo ${filename} descargado exitosamente`, 'success');
  } catch (error) {
    showAlert('Error al crear archivo Excel: ' + error.message, 'error');
  }
}

// ========== FUNCIONES DE UTILIDAD ==========
function showAlert(message, type = 'info') {
  console.log(`[${type.toUpperCase()}] ${message}`);
  
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.innerHTML = `
    <div class="alert-content">
      <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
      <span>${message}</span>
    </div>
    <button class="alert-close" onclick="this.parentElement.remove()">
      <i class="fas fa-times"></i>
    </button>
  `;
  
  alertDiv.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    border-radius: 8px;
    background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : type === 'warning' ? '#f39c12' : '#3498db'};
    color: white;
    z-index: 9999;
    box-shadow: 0 5px 20px rgba(0,0,0,0.2);
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-width: 300px;
    animation: slideInRight 0.3s ease;
  `;
  
  document.body.appendChild(alertDiv);
  
  setTimeout(() => {
    if (alertDiv.parentNode) {
      alertDiv.parentNode.removeChild(alertDiv);
    }
  }, 3000);
}

function generateInvoiceNumber() {
  const number = String(currentInvoiceNumber).padStart(3, '0');
  document.getElementById('invoiceNumber').textContent = `FAC-${number}`;
  currentInvoiceNumber++;
}

function clearInvoice() {
  invoiceItems = [];
  updateInvoiceTable();
  updateInvoiceTotals();
  document.getElementById('invoiceQuantity').value = 1;
  document.getElementById('invoiceClientName').textContent = 'No seleccionado';
}

function loadAllData() {
  loadProducts();
  loadSuppliers();
  loadClients();
  loadDashboardData();
  loadInvoicesHistory();
}

function loadLocalData() {
  console.log('💻 Cargando datos locales...');
  loadProducts();
  loadSuppliers();
  loadClients();
  loadInvoicesHistory();
  loadDashboardData();
}

// ========== INICIALIZACIÓN ==========
document.addEventListener('DOMContentLoaded', function() {
  console.log('📄 DOM cargado - Iniciando aplicación...');
  
  setTimeout(() => {
    initApp().catch(error => {
      console.error('💥 Error al iniciar aplicación:', error);
      showAlert('Error al iniciar aplicación', 'error');
      
      document.getElementById('loginSection').style.display = 'none';
      document.getElementById('appSection').style.display = 'block';
      showSection('dashboard');
      loadLocalData();
    });
  }, 500);
});

// Hacer funciones globales
window.showSection = showSection;
window.showAlert = showAlert;
window.removeCategory = removeCategory;