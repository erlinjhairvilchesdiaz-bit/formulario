/*
app.js - Lógica del formulario + IndexedDB
Optimizado para móvil, con diseño modular y promesas limpias
*/

const CATALOG = {
"Helado": {
subcategories: ["Tropical", "Sundae", "Arma tu Sundae", "Premium"],
flavors: ["Vainilla", "Chocolate", "Fresa", "Menta", "Maracuyá", "Dulce de Leche"]
},
"Cremolada": {
subcategories: ["Pequeña", "Mediana", "Grande"],
flavors: ["Fresa", "Maracuyá", "Limón", "Naranja"]
},
"Ensalada": {
subcategories: ["Mixta", "César", "De Frutas", "Verde"],
flavors: []
},
"Frapé": {
subcategories: ["Clásico", "Especial"],
flavors: ["Vainilla", "Chocolate", "Caramelo"]
},
"Waffle": {
subcategories: ["Simple", "Doble", "Con helado"],
flavors: ["Sin sabor (masa)", "Vainilla", "Chocolate"]
}
};

const SALSAS = ["Fresa", "Menta", "Chocolate", "Maracuyá"];
const TOPPINGS = ["Maní", "Chips de chocolate", "Coco rallado", "Galleta triturada", "Sprinkles"];

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const navRegister = $('#nav-register');
const navOrders = $('#nav-orders');
const viewRegister = $('#register-view');
const viewOrders = $('#orders-view');

const mesaEl = $('#mesa');
const categoriaEl = $('#categoria');
const subcategoriaEl = $('#subcategoria');
const saboresWrapper = $('#sabores');
const flavorSection = $('#flavor-section');
const salsasWrapper = $('#salsas');
const toppingsWrapper = $('#toppings');
const cantidadEl = $('#cantidad');
const precioEl = $('#precio');
const notaEl = $('#nota');
const btnRegister = $('#btn-register');
const btnClear = $('#btn-clear');
const orderForm = $('#order-form');
const summaryContent = $('#summary-content');

const ordersList = $('#orders-list');
const btnClearAll = $('#btn-clear-all');
const btnRefresh = $('#btn-refresh');

/* IndexedDB */
const DB_NAME = 'HeladeriaDB';
const DB_STORE = 'orders';
const DB_VER = 1;

const idb = {
db: null,
open() {
return new Promise((resolve, reject) => {
if (this.db) return resolve(this.db);
const req = indexedDB.open(DB_NAME, DB_VER);
req.onupgradeneeded = (e) => {
const db = e.target.result;
if (!db.objectStoreNames.contains(DB_STORE)) {
db.createObjectStore(DB_STORE, { keyPath: 'id' });
}
};
req.onsuccess = (e) => {
this.db = e.target.result;
resolve(this.db);
};
req.onerror = (e) => reject(e);
});
},
add(order) {
return this.open().then(db => new Promise((resolve, reject) => {
const tx = db.transaction(DB_STORE, 'readwrite');
const store = tx.objectStore(DB_STORE);
const req = store.add(order);
req.onsuccess = () => resolve(order);
req.onerror = (ev) => reject(ev);
}));
},
getAll() {
return this.open().then(db => new Promise((resolve, reject) => {
const tx = db.transaction(DB_STORE, 'readonly');
const store = tx.objectStore(DB_STORE);
const req = store.getAll();
req.onsuccess = () => resolve(req.result || []);
req.onerror = (ev) => reject(ev);
}));
},
delete(id) {
return this.open().then(db => new Promise((resolve, reject) => {
const tx = db.transaction(DB_STORE, 'readwrite');
const store = tx.objectStore(DB_STORE);
const req = store.delete(id);
req.onsuccess = () => resolve(true);
req.onerror = (ev) => reject(ev);
}));
},
clear() {
return this.open().then(db => new Promise((resolve, reject) => {
const tx = db.transaction(DB_STORE, 'readwrite');
const store = tx.objectStore(DB_STORE);
const req = store.clear();
req.onsuccess = () => resolve(true);
req.onerror = (ev) => reject(ev);
}));
},
update(id, patch) {
return this.open().then(db => new Promise((resolve, reject) => {
const tx = db.transaction(DB_STORE, 'readwrite');
const store = tx.objectStore(DB_STORE);
const getReq = store.get(id);
getReq.onsuccess = () => {
const record = getReq.result;
if (!record) return reject('No encontrado');
Object.assign(record, patch);
const putReq = store.put(record);
putReq.onsuccess = () => resolve(record);
putReq.onerror = (e) => reject(e);
};
getReq.onerror = (e) => reject(e);
}));
}
};

/* --- UI Inicialización --- */
function populateMesas() {
mesaEl.innerHTML = '<option value="">-- Selecciona mesa --</option>';
for (let i = 1; i <= 20; i++) {
const opt = document.createElement('option');
opt.value = `Mesa ${i}`;
opt.textContent = `Mesa ${i}`;
mesaEl.appendChild(opt);
}
const optMost = document.createElement('option');
optMost.value = 'Mostrador';
optMost.textContent = 'Mostrador';
mesaEl.appendChild(optMost);
}

function populateCategorias() {
categoriaEl.innerHTML = '<option value="">-- Selecciona categoría --</option>';
Object.keys(CATALOG).forEach(cat => {
const opt = document.createElement('option');
opt.value = cat;
opt.textContent = cat;
categoriaEl.appendChild(opt);
});
}

function createChip(container, items, type = 'checkbox', name = '', callback) {
container.innerHTML = '';
items.forEach((item, i) => {
const id = `${name}-${i}`;
const label = document.createElement('label');
label.className = 'option-chip';
label.tabIndex = 0;
const input = document.createElement('input');
input.type = type;
input.value = item;
input.name = name;
input.id = id;
label.appendChild(input);
const span = document.createElement('span');
span.textContent = item;
label.appendChild(span);
container.appendChild(label);
label.addEventListener('click', () => {
if (type === 'radio') {
$$(`[name="${name}"]`).forEach(r => r.checked = false);
}
input.checked = !input.checked;
if (callback) callback();
});
});
}

function populateSalsas() { createChip(salsasWrapper, SALSAS, 'checkbox', 'salsa', renderSummary); }
function populateToppings() { createChip(toppingsWrapper, TOPPINGS, 'checkbox', 'topping', renderSummary); }

function onCategoriaChange() {
const cat = categoriaEl.value;
subcategoriaEl.innerHTML = '<option value="">-- Selecciona tipo --</option>';
if (!cat) {
flavorSection.classList.add('hidden');
renderSummary();
return;
}
const subcats = CATALOG[cat].subcategories || [];
subcats.forEach(s => {
const opt = document.createElement('option');
opt.value = s;
opt.textContent = s;
subcategoriaEl.appendChild(opt);
});
const flavors = CATALOG[cat].flavors || [];
if (flavors.length > 0) {
createChip(saboresWrapper, flavors, 'radio', 'sabor', renderSummary);
flavorSection.classList.remove('hidden');
} else {
saboresWrapper.innerHTML = '';
flavorSection.classList.add('hidden');
}
renderSummary();
}

function gatherForm() {
const mesa = mesaEl.value;
const categoria = categoriaEl.value;
const subcategoria = subcategoriaEl.value;
const cantidad = Number(cantidadEl.value) || 1;
const precio = Number(precioEl.value) || 0;
const nota = notaEl.value.trim();
const saborEl = document.querySelector('input[name="sabor"]:checked');
const sabor = saborEl ? saborEl.value : null;
const salsas = Array.from(salsasWrapper.querySelectorAll('input:checked')).map(x => x.value);
const toppings = Array.from(toppingsWrapper.querySelectorAll('input:checked')).map(x => x.value);
return { mesa, categoria, subcategoria, sabor, salsas, toppings, cantidad, precio, nota };
}

function renderSummary() {
const f = gatherForm();
if (!f.categoria || !f.subcategoria || !f.mesa) {
summaryContent.innerHTML = 'Completa Mesa, Categoría y Tipo para ver el resumen.';
return;
}
const lines = [];
lines.push(`<div><strong>${f.mesa}</strong> · ${f.categoria} — ${f.subcategoria} (${f.cantidad} x S/ ${f.precio.toFixed(2)})</div>`);
if (f.sabor) lines.push(`<div>Sabor: ${f.sabor}</div>`);
if (f.salsas.length) lines.push(`<div>Salsas: ${f.salsas.join(', ')}</div>`);
if (f.toppings.length) lines.push(`<div>Toppings: ${f.toppings.join(', ')}</div>`);
if (f.nota) lines.push(`<div>Nota: ${escapeHtml(f.nota)}</div>`);
const subtotal = (f.precio * f.cantidad).toFixed(2);
lines.push(`<div style="margin-top:6px;font-weight:700">Subtotal: S/ ${subtotal}</div>`);
summaryContent.innerHTML = lines.join('');
}

async function registerOrder(ev) {
ev.preventDefault();
const f = gatherForm();
if (!f.mesa || !f.categoria || !f.subcategoria) {
alert('Completa Mesa, Categoría y Tipo antes de registrar.');
return;
}
const flavors = (CATALOG[f.categoria].flavors || []);
if (flavors.length && !f.sabor) {
alert('Selecciona un sabor.');
return;
}

const order = {
id: 'ord-' + Date.now(),
...f,
status: 'pendiente',
createdAt: Date.now()
};

try {
await idb.add(order);
toast('Pedido registrado');
clearForm();
await renderOrders();
} catch (err) {
console.error(err);
alert('Error al guardar el pedido. Revisa la consola.');
}
}

async function renderOrders() {
ordersList.innerHTML = '';
const data = await idb.getAll();
if (!data.length) {
ordersList.innerHTML = `<div class="muted" style="padding:12px">No hay pedidos. Registra uno desde la pestaña Registrar.</div>`;
return;
}
data.sort((a, b) => a.createdAt - b.createdAt);
data.forEach(order => {
const el = document.createElement('div');
el.className = 'order-card';
el.innerHTML = `       <div class="order-meta">         <div><strong>${order.mesa}</strong> · ${order.categoria} / ${order.subcategoria}</div>         <div class="badge">${order.status === 'pendiente' ? 'Pendiente' : 'Preparado'}</div>       </div>       <div style="font-weight:600">${order.sabor ? order.sabor + ' · ' : ''}S/ ${(order.precio).toFixed(2)} x ${order.cantidad} = S/ ${(order.precio * order.cantidad).toFixed(2)}</div>       <div style="font-size:14px;color:var(--soft);margin-top:6px">
        ${order.salsas?.length ? '<div>Salsas: ' + order.salsas.join(', ') + '</div>' : ''}
        ${order.toppings?.length ? '<div>Toppings: ' + order.toppings.join(', ') + '</div>' : ''}
        ${order.nota ? '<div>Nota: ' + escapeHtml(order.nota) + '</div>' : ''}       </div>       <div class="actions">         <button class="btn small toggle-status">${order.status === 'pendiente' ? 'Marcar preparado' : 'Marcar pendiente'}</button>         <button class="btn ghost small delete-order">Eliminar</button>       </div>
    `;
const btnDone = el.querySelector('.toggle-status');
const btnDelete = el.querySelector('.delete-order');


btnDone.addEventListener('click', async () => {
  const newStatus = order.status === 'pendiente' ? 'preparado' : 'pendiente';
  await idb.update(order.id, { status: newStatus });
  toast('Estado actualizado');
  renderOrders();
});

btnDelete.addEventListener('click', async () => {
  if (!confirm('Eliminar este pedido?')) return;
  await idb.delete(order.id);
  toast('Pedido eliminado');
  renderOrders();
});

ordersList.appendChild(el);


});
}

function clearForm() {
orderForm.reset();
$$('.option-chip').forEach(c => c.classList.remove('checked'));
flavorSection.classList.add('hidden');
summaryContent.innerHTML = 'Completa los campos para ver el resumen.';
}

function toast(msg = '') {
const t = document.createElement('div');
t.textContent = msg;
Object.assign(t.style, {
position: 'fixed',
left: '50%',
bottom: '18px',
transform: 'translateX(-50%)',
background: 'rgba(30,30,30,0.9)',
color: '#fff',
padding: '10px 16px',
borderRadius: '999px',
boxShadow: '0 8px 30px rgba(20,20,20,0.2)',
zIndex: 9999
});
document.body.appendChild(t);
setTimeout(() => {
t.style.transition = 'opacity 240ms';
t.style.opacity = '0';
setTimeout(() => t.remove(), 260);
}, 1000);
}

function escapeHtml(str = '') {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return str.replace(/[&<>"']/g, (m) => map[m]);
}

function showView(name) {
if (name === 'register') {
viewRegister.classList.add('active');
viewOrders.classList.remove('active');
navRegister.classList.add('active');
navOrders.classList.remove('active');
} else {
viewRegister.classList.remove('active');
viewOrders.classList.add('active');
navRegister.classList.remove('active');
navOrders.classList.add('active');
renderOrders();
}
}

function bindEvents() {
categoriaEl.addEventListener('change', onCategoriaChange);
subcategoriaEl.addEventListener('change', renderSummary);
cantidadEl.addEventListener('input', renderSummary);
precioEl.addEventListener('input', renderSummary);
notaEl.addEventListener('input', renderSummary);
orderForm.addEventListener('submit', registerOrder);
btnClear.addEventListener('click', clearForm);
navRegister.addEventListener('click', () => showView('register'));
navOrders.addEventListener('click', () => showView('orders'));
btnClearAll.addEventListener('click', async () => {
if (!confirm('Eliminar todos los pedidos?')) return;
await idb.clear();
toast('Todos los pedidos eliminados');
renderOrders();
});
btnRefresh.addEventListener('click', () => renderOrders());
}

async function start() {
populateMesas();
populateCategorias();
populateSalsas();
populateToppings();
bindEvents();
await idb.open();
renderSummary();
renderOrders();
}

start();


