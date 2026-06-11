// --- 1. ESTADO DE LA APLICACIÓN (STATE) ---
let state = {
    products: [],
    cart: [],
    users: [],
    currentUser: null,
    orders: [],
    reviews: {}, // { productId: [ {user, rating, comment} ] }
    offlineQueue: []
};

// Cuentas por defecto para desarrollo ágil y testeo
const DEFAULT_USERS = [
    { email: 'admin@ucab.edu', name: 'Administrador Web', password: '123', role: 'Administrador', avatar: '', address: 'Sede Montalbán Caracas' },
    { email: 'cliente@ucab.edu', name: 'Estudiante UCAB', password: '123', role: 'Cliente', avatar: '', address: 'Caracas, Venezuela' }
];

// --- 2. INICIALIZACIÓN DE DATOS ---
document.addEventListener("DOMContentLoaded", async () => {
    loadLocalStorageData();
    initTheme();
    await checkAndPopulateProducts();
    registerServiceWorker();
    initNetworkListeners();
    renderLandingView();
    navigateTo('landing');
});

function loadLocalStorageData() {
    state.products = JSON.parse(localStorage.getItem('products')) || [];
    state.users = JSON.parse(localStorage.getItem('users')) || [...DEFAULT_USERS];
    state.orders = JSON.parse(localStorage.getItem('orders')) || [];
    state.reviews = JSON.parse(localStorage.getItem('reviews')) || {};
    state.offlineQueue = JSON.parse(localStorage.getItem('offlineQueue')) || [];
    
    // Sesión persistida temporalmente por pestaña activa
    state.currentUser = JSON.parse(sessionStorage.getItem('currentUser')) || null;
    updateAuthNavbarUI();
}

function saveToLocalStorage(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

async function checkAndPopulateProducts() {
    if (state.products.length === 0) {
        if (navigator.onLine) {
            try {
                const response = await fetch('https://fakestoreapi.com/products');
                const data = await response.json();
                // Ajustar mapeo leve de la API externa
                state.products = data.map(p => ({
                    id: p.id,
                    title: p.title,
                    price: p.price,
                    description: p.description,
                    category: p.category,
                    image: p.image,
                    rating: p.rating ? p.rating.rate : 5
                }));
                saveToLocalStorage('products', state.products);
                populateCategoryFilter();
            } catch (err) {
                console.error("Error cargando productos de FakeStoreAPI:", err);
            }
        }
    } else {
        populateCategoryFilter();
    }
}

// --- 3. ENRUTADOR (ROUTING CLIENT-SIDE) ---
function navigateTo(viewName) {
    // Validar control estricto de roles antes de entrar a vistas bloqueadas
    if (viewName === 'admin' && (!state.currentUser || state.currentUser.role !== 'Administrador')) {
        alert("Acceso denegado: Se requieren permisos de Administrador.");
        return navigateTo('landing');
    }
    if (viewName === 'profile' && !state.currentUser) {
        return navigateTo('auth');
    }

    // Ocultar todas las vistas
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    
    // Mostrar la vista objetivo
    const activeView = document.getElementById(`view-${viewName}`);
    if (activeView) activeView.classList.remove('hidden');

    // Inicializaciones bajo demanda por vista
    if (viewName === 'landing') renderLandingView();
    if (viewName === 'catalog') renderCatalog();
    if (viewName === 'cart') renderCart();
    if (viewName === 'profile') loadProfileForm();
    if (viewName === 'admin') renderAdminPanel();
}

// --- 4. CONTROL DE TEMAS (LIGHT / DARK) ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.getElementById('theme-toggle').innerText = savedTheme === 'dark' ? '☀️' : '🌙';
    
    document.getElementById('theme-toggle').addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        document.getElementById('theme-toggle').innerText = newTheme === 'dark' ? '☀️' : '🌙';
    });
}

// --- 5. ADMINISTRACIÓN DE SESIONES Y ROLES ---
function toggleAuthTab(tab) {
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
    document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
    toggleForgotPassword(false);
}

function toggleForgotPassword(show) {
    document.getElementById('recovery-form').classList.toggle('hidden', !show);
    if (show) {
        document.getElementById('login-form').classList.add('hidden');
        document.getElementById('register-form').classList.add('hidden');
    } else {
        document.getElementById('login-form').classList.remove('hidden');
    }
}

document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;

    const user = state.users.find(u => u.email === email && u.password === pass);
    if (user) {
        state.currentUser = user;
        sessionStorage.setItem('currentUser', JSON.stringify(user));
        updateAuthNavbarUI();
        alert(`¡Bienvenido de vuelta, ${user.name}!`);
        navigateTo('landing');
    } else {
        alert("Credenciales incorrectas.");
    }
});

document.getElementById('register-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const role = document.getElementById('register-role').value;

    if (state.users.some(u => u.email === email)) {
        alert("El correo electrónico ya se encuentra registrado.");
        return;
    }

    const newUser = { name, email, password, role, avatar: '', address: '' };
    state.users.push(newUser);
    saveToLocalStorage('users', state.users);
    alert("Usuario creado exitosamente. Ahora puedes iniciar sesión.");
    toggleAuthTab('login');
});

function handlePasswordRecovery() {
    const email = document.getElementById('recovery-email').value;
    const user = state.users.find(u => u.email === email);
    if (user) {
        alert(`Flujo simulado: Tu contraseña recuperada es: "${user.password}"`);
        toggleForgotPassword(false);
    } else {
        alert("El correo electrónico no existe en el sistema.");
    }
}

function handleLogout() {
    state.currentUser = null;
    sessionStorage.removeItem('currentUser');
    updateAuthNavbarUI();
    alert("Sesión finalizada con éxito.");
    navigateTo('landing');
}

function updateAuthNavbarUI() {
    const authBtn = document.getElementById('auth-nav-btn');
    const profileLink = document.getElementById('nav-profile-link');
    const adminLink = document.getElementById('nav-admin-link');

    if (state.currentUser) {
        authBtn.innerText = `Cerrar Sesión (${state.currentUser.name})`;
        authBtn.onclick = handleLogout;
        profileLink.classList.remove('hidden');
        if (state.currentUser.role === 'Administrador') {
            adminLink.classList.remove('hidden');
        } else {
            adminLink.classList.add('hidden');
        }
    } else {
        authBtn.innerText = "Iniciar Sesión";
        authBtn.onclick = () => navigateTo('auth');
        profileLink.classList.add('hidden');
        adminLink.classList.add('hidden');
    }
}

// --- 6. PERFIL DE USUARIO ---
function loadProfileForm() {
    if (!state.currentUser) return;
    document.getElementById('profile-name').value = state.currentUser.name;
    document.getElementById('profile-avatar-url').value = state.currentUser.avatar || '';
    document.getElementById('profile-address').value = state.currentUser.address || '';
    document.getElementById('profile-avatar-img').src = state.currentUser.avatar || 'https://via.placeholder.com/150';
}

document.getElementById('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.currentUser.name = document.getElementById('profile-name').value;
    state.currentUser.avatar = document.getElementById('profile-avatar-url').value;
    state.currentUser.address = document.getElementById('profile-address').value;

    // Actualizar en el arreglo de usuarios locales
    const idx = state.users.findIndex(u => u.email === state.currentUser.email);
    if (idx !== -1) state.users[idx] = state.currentUser;
    
    saveToLocalStorage('users', state.users);
    sessionStorage.setItem('currentUser', JSON.stringify(state.currentUser));
    document.getElementById('profile-avatar-img').src = state.currentUser.avatar || 'https://via.placeholder.com/150';
    updateAuthNavbarUI();
    alert("Perfil de usuario actualizado localmente.");
});

// --- 7. VISTA LANDING Y RENDERS ---
function renderLandingView() {
    const container = document.getElementById('featured-products-container');
    container.innerHTML = '';
    // Mostrar dinámicamente de 3 a 4 productos mejor calificados
    const topProducts = [...state.products].sort((a,b) => b.rating - a.rating).slice(0, 4);
    
    topProducts.forEach(p => {
        container.innerHTML += `
            <div class="product-card">
                <img src="${p.image}" alt="${p.title}">
                <h4>${p.title}</h4>
                <p>Precio: $${p.price.toFixed(2)}</p>
                <button class="cta-btn" onclick="openProductModal(${p.id})">Detalles</button>
            </div>
        `;
    });
}

document.getElementById('newsletter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    alert(`¡Gracias por suscribirte con: ${document.getElementById('newsletter-email').value}!`);
    document.getElementById('newsletter-form').reset();
});

// --- 8. CATÁLOGO, FILTROS Y BÚSQUEDA ---
function populateCategoryFilter() {
    const select = document.getElementById('catalog-category');
    const categories = new Set(state.products.map(p => p.category));
    select.innerHTML = '<option value="all">Todas las Categorías</option>';
    categories.forEach(c => {
        select.innerHTML += `<option value="${c}">${c}</option>`;
    });
}

function renderCatalog() {
    const searchVal = document.getElementById('catalog-search').value.toLowerCase();
    const catVal = document.getElementById('catalog-category').value;
    const maxPrice = parseFloat(document.getElementById('catalog-price').value);
    
    document.getElementById('price-val').innerText = maxPrice;
    const container = document.getElementById('catalog-products-container');
    container.innerHTML = '';

    const filtered = state.products.filter(p => {
        const matchesSearch = p.title.toLowerCase().includes(searchVal);
        const matchesCat = catVal === 'all' || p.category === catVal;
        const matchesPrice = p.price <= maxPrice;
        return matchesSearch && matchesCat && matchesPrice;
    });

    filtered.forEach(p => {
        container.innerHTML += `
            <div class="product-card">
                <img src="${p.image}" alt="${p.title}">
                <h4>${p.title}</h4>
                <p><strong>$${p.price.toFixed(2)}</strong></p>
                <button class="cta-btn" style="margin-bottom:0.5rem;" onclick="addToCart(${p.id})">Añadir al carrito</button>
                <button class="btn-block btn-secondary" style="font-size:0.8rem; padding:0.4rem;" onclick="openProductModal(${p.id})">Ver Detalles</button>
            </div>
        `;
    });
}

// Listeners en tiempo real para búsqueda y filtros
document.getElementById('catalog-search').addEventListener('input', renderCatalog);
document.getElementById('catalog-category').addEventListener('change', renderCatalog);
document.getElementById('catalog-price').addEventListener('input', renderCatalog);

// --- 9. MODAL DETALLES Y SISTEMA DE CALIFICACIONES (FEEDBACK) ---
let activeModalProductId = null;
function openProductModal(id) {
    activeModalProductId = id;
    const prod = state.products.find(p => p.id === id);
    if (!prod) return;

    const body = document.getElementById('modal-product-body');
    body.innerHTML = `
        <div style="display:flex; gap:1rem; flex-wrap:wrap;">
            <img src="${prod.image}" style="max-width:150px; object-fit:contain; background:white;">
            <div style="flex:1;">
                <h2>${prod.title}</h2>
                <p style="color:var(--primary-color); font-weight:bold; font-size:1.2rem;">$${prod.price.toFixed(2)}</p>
                <p><strong>Categoría:</strong> ${prod.category}</p>
                <p>${prod.description}</p>
            </div>
        </div>
    `;

    renderReviewsList(id);
    document.getElementById('product-modal').classList.remove('hidden');
}

function closeProductModal() {
    document.getElementById('product-modal').classList.add('hidden');
    activeModalProductId = null;
}

function renderReviewsList(productId) {
    const list = document.getElementById('product-reviews-list');
    list.innerHTML = '';
    const reviews = state.reviews[productId] || [];
    if (reviews.length === 0) {
        list.innerHTML = '<p style="font-style:italic;">No hay reseñas para este producto aún.</p>';
        return;
    }
    reviews.forEach(r => {
        list.innerHTML += `
            <div style="border-bottom:1px solid var(--border-color); padding:0.5rem 0;">
                <strong>${r.userName}</strong> (${"⭐".repeat(r.rating)})
                <p>${r.comment}</p>
            </div>
        `;
    });
}

document.getElementById('review-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.currentUser) {
        alert("Debes iniciar sesión para dejar una reseña.");
        return navigateTo('auth');
    }
    if (!activeModalProductId) return;

    const rating = parseInt(document.getElementById('review-rating').value);
    const comment = document.getElementById('review-comment').value;
    
    if (!state.reviews[activeModalProductId]) {
        state.reviews[activeModalProductId] = [];
    }

    state.reviews[activeModalProductId].push({
        userName: state.currentUser.name,
        rating: rating,
        comment: comment
    });

    saveToLocalStorage('reviews', state.reviews);
    renderReviewsList(activeModalProductId);
    document.getElementById('review-form').reset();
    alert("¡Muchas gracias por tu reseña!");
});

// --- 10. CARRITO DE COMPRAS Y PASARELA DE CHECKOUT ---
function addToCart(id) {
    const prod = state.products.find(p => p.id === id);
    const cartItem = state.cart.find(item => item.product.id === id);
    if (cartItem) {
        cartItem.qty++;
    } else {
        state.cart.push({ product: prod, qty: 1 });
    }
    updateCartCountUI();
    alert(`${prod.title} añadido al carrito.`);
}

function updateCartCountUI() {
    const count = state.cart.reduce((acc, item) => acc + item.qty, 0);
    document.getElementById('cart-count').innerText = count;
}

function renderCart() {
    const list = document.getElementById('cart-items-list');
    list.innerHTML = '';
    if (state.cart.length === 0) {
        list.innerHTML = '<p>El carrito de compras se encuentra vacío.</p>';
        updateCartTotals(0);
        return;
    }

    let subtotal = 0;
    state.cart.forEach((item, index) => {
        const cost = item.product.price * item.qty;
        subtotal += cost;
        list.innerHTML += `
            <div class="cart-item">
                <img src="${item.product.image}" alt="${item.product.title}">
                <div style="flex:1; margin-left:1rem;">
                    <h4>${item.product.title}</h4>
                    <p>$${item.product.price.toFixed(2)} x ${item.qty} = $${cost.toFixed(2)}</p>
                </div>
                <div style="display:flex; gap:0.3rem; align-items:center;">
                    <button onclick="alterQty(${index}, 1)">➕ (Clonar)</button>
                    <button onclick="alterQty(${index}, -1)">➖</button>
                    <button onclick="removeFromCart(${index})" style="background-color:red; color:white; border:none; padding:4px;">🗑️</button>
                </div>
            </div>
        `;
    });
    updateCartTotals(subtotal);
}

function alterQty(index, offset) {
    state.cart[index].qty += offset;
    if (state.cart[index].qty <= 0) {
        removeFromCart(index);
    } else {
        renderCart();
        updateCartCountUI();
    }
}

function removeFromCart(index) {
    state.cart.splice(index, 1);
    renderCart();
    updateCartCountUI();
}

function updateCartTotals(subtotal) {
    document.getElementById('cart-subtotal').innerText = `$${subtotal.toFixed(2)}`;
    document.getElementById('cart-total').innerText = `$${subtotal.toFixed(2)}`;
}

// Envío de Orden / Pasarela
document.getElementById('checkout-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.cart.length === 0) return alert("Tu carrito está vacío.");
    if (!state.currentUser) {
        alert("Inicia sesión para poder procesar la orden.");
        return navigateTo('auth');
    }

    const total = state.cart.reduce((acc, i) => acc + (i.product.price * i.qty), 0);
    const newOrder = {
        id: 'ORD-' + Date.now(),
        clientEmail: state.currentUser.email,
        clientName: state.currentUser.name,
        items: [...state.cart],
        total: total,
        status: 'Pendiente',
        date: new Date().toISOString()
    };

    if (navigator.onLine) {
        state.orders.push(newOrder);
        saveToLocalStorage('orders', state.orders);
        alert(`¡Órden de compra generada en línea de manera exitosa! ID: ${newOrder.id}`);
    } else {
        // Modo Offline activo: Guardar en cola de espera diferida
        state.offlineQueue.push(newOrder);
        saveToLocalStorage('offlineQueue', state.offlineQueue);
        alert(`🚨 Estás offline. Tu compra ha sido guardada en la cola de espera local y se sincronizará automáticamente al recuperar la conexión.`);
    }

    state.cart = [];
    updateCartCountUI();
    document.getElementById('checkout-form').reset();
    navigateTo('landing');
});

// --- 11. PANEL DE ADMINISTRACIÓN (CRUD & INVENTARIO) ---
function switchAdminTab(tab) {
    document.getElementById('btn-admin-dash').classList.toggle('active', tab === 'dash');
    document.getElementById('btn-admin-crud').classList.toggle('active', tab === 'crud');
    document.getElementById('btn-admin-sales').classList.toggle('active', tab === 'sales');
    
    document.getElementById('admin-tab-dash').classList.toggle('hidden', tab !== 'dash');
    document.getElementById('admin-tab-crud').classList.toggle('hidden', tab !== 'crud');
    document.getElementById('admin-tab-sales').classList.toggle('hidden', tab !== 'sales');
}

function renderAdminPanel() {
    // 1. Calcular Métricas
    const totalRev = state.orders.reduce((acc, o) => acc + o.total, 0);
    document.getElementById('metric-revenue').innerText = `$${totalRev.toFixed(2)}`;
    document.getElementById('metric-registered').innerText = state.users.length;
    // Usuarios activos simulados (cualquier sesión abierta actual)
    document.getElementById('metric-active').innerText = state.currentUser ? 1 : 0;

    // Calcular los 3 más vendidos
    const productCounts = {};
    state.orders.forEach(o => {
        o.items.forEach(item => {
            productCounts[item.product.title] = (productCounts[item.product.title] || 0) + item.qty;
        });
    });
    const sortedTop = Object.keys(productCounts).sort((a,b) => productCounts[b] - productCounts[a]).slice(0, 3);
    const topList = document.getElementById('metric-top-products');
    topList.innerHTML = sortedTop.length === 0 ? '<li>Ningún producto vendido aún.</li>' : '';
    sortedTop.forEach(title => {
        topList.innerHTML += `<li>${title} (${productCounts[title]} unidades)</li>`;
    });

    // 2. Renderizar Inventario (CRUD)
    renderAdminInventoryTable();

    // 3. Renderizar Lista de Ventas
    renderAdminSalesTable();
}

function renderAdminInventoryTable() {
    const tbody = document.getElementById('admin-inventory-table');
    tbody.innerHTML = '';
    state.products.forEach(p => {
        tbody.innerHTML += `
            <tr>
                <td>${p.id}</td>
                <td><img src="${p.image}" style="width:40px; height:40px; object-fit:contain; background:white;"></td>
                <td>${p.title}</td>
                <td>${p.category}</td>
                <td>$${p.price.toFixed(2)}</td>
                <td>
                    <button onclick="editProduct(${p.id})">Editar</button>
                    <button onclick="deleteProduct(${p.id})" style="background-color:red; color:white;">Eliminar</button>
                </td>
            </tr>
        `;
    });
}

function renderAdminSalesTable() {
    const tbody = document.getElementById('admin-sales-table');
    tbody.innerHTML = '';
    state.orders.forEach(o => {
        tbody.innerHTML += `
            <tr>
                <td>${o.id}</td>
                <td>${o.clientName}</td>
                <td>$${o.total.toFixed(2)}</td>
                <td><strong>${o.status}</strong></td>
                <td>
                    <select onchange="changeOrderStatus('${o.id}', this.value)">
                        <option value="Pendiente" ${o.status === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                        <option value="Enviado" ${o.status === 'Enviado' ? 'selected' : ''}>Enviado</option>
                        <option value="Entregado" ${o.status === 'Entregado' ? 'selected' : ''}>Entregado</option>
                    </select>
                </td>
            </tr>
        `;
    });
}

// Operaciones CRUD
document.getElementById('crud-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('crud-id').value;
    const title = document.getElementById('crud-title').value;
    const category = document.getElementById('crud-category').value;
    const price = parseFloat(document.getElementById('crud-price').value);
    const image = document.getElementById('crud-image').value;
    const description = document.getElementById('crud-description').value;

    if (id) {
        // Caso Update
        const idx = state.products.findIndex(p => p.id == id);
        if (idx !== -1) {
            state.products[idx] = { ...state.products[idx], title, category, price, image, description };
            alert("Producto actualizado localmente.");
        }
    } else {
        // Caso Create
        const newProd = {
            id: state.products.length > 0 ? Math.max(...state.products.map(p=>p.id)) + 1 : 1,
            title, category, price, image, description, rating: 5
        };
        state.products.push(newProd);
        alert("Nuevo producto registrado en el catálogo local.");
    }

    saveToLocalStorage('products', state.products);
    resetCrudForm();
    renderAdminInventoryTable();
    populateCategoryFilter();
});

function editProduct(id) {
    const p = state.products.find(prod => prod.id === id);
    if (!p) return;
    document.getElementById('crud-id').value = p.id;
    document.getElementById('crud-title').value = p.title;
    document.getElementById('crud-category').value = p.category;
    document.getElementById('crud-price').value = p.price;
    document.getElementById('crud-image').value = p.image;
    document.getElementById('crud-description').value = p.description;
    document.getElementById('crud-submit-btn').innerText = "Actualizar Producto";
}

function deleteProduct(id) {
    if (confirm("¿Estás seguro de eliminar este producto del catálogo local?")) {
        state.products = state.products.filter(p => p.id !== id);
        saveToLocalStorage('products', state.products);
        renderAdminInventoryTable();
        populateCategoryFilter();
    }
}

function resetCrudForm() {
    document.getElementById('crud-form').reset();
    document.getElementById('crud-id').value = '';
    document.getElementById('crud-submit-btn').innerText = "Crear Producto";
}

function changeOrderStatus(orderId, newStatus) {
    const idx = state.orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
        state.orders[idx].status = newStatus;
        saveToLocalStorage('orders', state.orders);
        alert(`Estado de la órden ${orderId} modificado a: ${newStatus}`);
    }
}

// --- 12. CAPACIDAD ONLINE / OFFLINE Y SINCRONIZACIÓN EN COLA ---
function initNetworkListeners() {
    updateOnlineStatusUI();
    window.addEventListener('online', () => {
        updateOnlineStatusUI();
        syncOfflineOrders();
    });
    window.addEventListener('offline', updateOnlineStatusUI);
}

function updateOnlineStatusUI() {
    const indicator = document.getElementById('connection-status');
    const txt = document.getElementById('status-text');
    if (navigator.onLine) {
        indicator.className = "status-indicator online";
        txt.innerText = "Online";
    } else {
        indicator.className = "status-indicator offline";
        txt.innerText = "Offline";
    }
}

function syncOfflineOrders() {
    if (state.offlineQueue.length === 0) return;

    alert(`🔄 Detectada conexión a internet. Sincronizando de manera automatizada (${state.offlineQueue.length}) órdenes pendientes de la cola de espera...`);
    
    // Unir colas a las órdenes oficiales
    state.orders = [...state.orders, ...state.offlineQueue];
    saveToLocalStorage('orders', state.orders);

    // Limpiar cola
    state.offlineQueue = [];
    saveToLocalStorage('offlineQueue', state.offlineQueue);
    
    alert("¡Sincronización automatizada completada con éxito!");
    if (!document.getElementById('view-admin').classList.contains('hidden')) {
        renderAdminPanel();
    }
}

// Registro del Service Worker para funcionamiento Offline
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(() => console.log("Service Worker registrado con éxito."))
            .catch(err => console.error("Fallo al registrar Service Worker:", err));
    }
}