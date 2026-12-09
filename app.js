let currentUser = null;
let authMode = 'login'; // 'login' | 'register'
let selectedRole = 'user'; // 'user' | 'admin'
let books = [];
let orders = [];
let myOrders = [];
let activeAdminTab = 'inventory';
let cart = JSON.parse(localStorage.getItem('diu_cart') || '[]');
let particleAnimId = null;
let particles = [];

document.addEventListener('DOMContentLoaded', async () => {
  await checkSession();
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3200);
}

// ---------------- AUTH PARTICLES ----------------

function initAuthParticles() {
  const canvas = document.getElementById('authParticles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    const parent = canvas.parentElement;
    canvas.width = parent ? parent.clientWidth : window.innerWidth;
    canvas.height = parent ? parent.clientHeight : window.innerHeight;
  }

  resize();
  window.removeEventListener('resize', resize);
  window.addEventListener('resize', resize);

  const count = Math.min(65, Math.floor((canvas.width * canvas.height) / 18000));
  particles = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.7,
    vy: (Math.random() - 0.5) * 0.7,
    r: Math.random() * 2 + 1.2
  }));

  if (particleAnimId) cancelAnimationFrame(particleAnimId);

  function draw() {
    if (document.getElementById('authView').classList.contains('hidden')) {
      particleAnimId = null;
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 229, 255, 0.65)';
      ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(0, 229, 255, ${0.18 * (1 - dist / 120)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    particleAnimId = requestAnimationFrame(draw);
  }

  draw();
}

// ---------------- AUTHENTICATION ----------------

function toggleAuthMode(mode) {
  authMode = mode;
  document.getElementById('tabLogin').classList.toggle('active', mode === 'login');
  document.getElementById('tabRegister').classList.toggle('active', mode === 'register');
  document.getElementById('nameGroup').classList.toggle('hidden', mode === 'login');
  document.getElementById('authName').required = (mode === 'register');
  updateAdminKeyVisibility();
}

function selectRole(role) {
  selectedRole = role;
  document.getElementById('roleUserPill').classList.toggle('active', role === 'user');
  document.getElementById('roleAdminPill').classList.toggle('active', role === 'admin');
  updateAdminKeyVisibility();
}

function updateAdminKeyVisibility() {
  const showKey = (authMode === 'register' && selectedRole === 'admin');
  document.getElementById('adminKeyGroup').classList.toggle('hidden', !showKey);
}

async function checkSession() {
  try {
    const res = await fetch('api/auth.php?action=session');
    const data = await res.json();
    if (data.success && data.user) {
      currentUser = data.user;
      enterSystem();
    } else {
      showAuthScreen();
    }
  } catch (err) {
    showToast('Error connecting to XAMPP server. Ensure Apache & MySQL are running.');
  }
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const payload = {
    full_name: document.getElementById('authName').value.trim(),
    email: document.getElementById('authEmail').value.trim(),
    password: document.getElementById('authPassword').value,
    role: selectedRole,
    admin_code: document.getElementById('authAdminCode').value.trim()
  };

  const res = await fetch(`api/auth.php?action=${authMode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (data.success) {
    currentUser = data.user;
    showToast(data.message);
    enterSystem();
  } else {
    showToast(data.message || 'Authentication failed.');
  }
}

async function logout() {
  await fetch('api/auth.php?action=logout');
  currentUser = null;
  showAuthScreen();
  showToast('Logged out.');
}

function showAuthScreen() {
  document.getElementById('authView').classList.remove('hidden');
  document.getElementById('storeView').classList.add('hidden');
  document.getElementById('ordersView').classList.add('hidden');
  document.getElementById('adminView').classList.add('hidden');
  document.getElementById('navActions').innerHTML = '';
  initAuthParticles();
}

async function enterSystem() {
  document.getElementById('authView').classList.add('hidden');
  renderNavbar();
  await loadBooks();
  switchView('store');
}

// ---------------- NAVIGATION & VIEWS ----------------

function renderNavbar() {
  const nav = document.getElementById('navActions');
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  let html = `
    <span style="font-size:0.85rem; color:var(--text-muted);">
      ${currentUser.full_name} (<strong style="color:var(--cyan); text-transform:uppercase;">${currentUser.role}</strong>)
    </span>
    <button class="btn-outline active-nav" id="navStoreBtn" onclick="switchView('store')">Book Store</button>
    <button class="btn-outline" id="navOrdersBtn" onclick="switchView('orders')">Track Order</button>
  `;

  if (currentUser.role === 'admin') {
    html += `<button class="btn-outline" id="navAdminBtn" onclick="switchView('admin')">Admin Dashboard</button>`;
  }

  html += `
    <button class="btn-primary" onclick="toggleCart(true)">Cart (${cartCount})</button>
    <button class="btn-danger" onclick="logout()">Logout</button>
  `;
  nav.innerHTML = html;
}

async function switchView(view) {
  document.getElementById('storeView').classList.toggle('hidden', view !== 'store');
  document.getElementById('ordersView').classList.toggle('hidden', view !== 'orders');
  document.getElementById('adminView').classList.toggle('hidden', view !== 'admin');

  document.getElementById('navStoreBtn')?.classList.toggle('active-nav', view === 'store');
  document.getElementById('navOrdersBtn')?.classList.toggle('active-nav', view === 'orders');
  document.getElementById('navAdminBtn')?.classList.toggle('active-nav', view === 'admin');

  if (view === 'orders') {
    await loadMyOrders();
  }

  if (view === 'admin' && currentUser.role === 'admin') {
    await loadAdminStats();
    renderAdminTable();
    if (activeAdminTab === 'orders') {
      await loadAdminOrders();
    }
  }
}

// ---------------- STATUS BADGES & USER TRACK ORDER ----------------

function getStatusBadgeHtml(status) {
  const value = status || 'Pending';
  let cls = 'status-pending';
  if (value === 'Ready for Pickup') cls = 'status-ready';
  if (value === 'Completed') cls = 'status-completed';
  return `<span class="status-badge ${cls}">${value}</span>`;
}

async function loadMyOrders() {
  const code = document.getElementById('trackCodeInput')?.value.trim() || '';
  const query = code ? `?code=${encodeURIComponent(code)}` : '';
  const res = await fetch(`api/my_orders.php${query}`);
  const data = await res.json();

  if (data.success) {
    myOrders = data.orders;
    renderMyOrdersTable();
  } else {
    showToast(data.message || 'Could not load your orders.');
  }
}

function resetOrderTracker() {
  const input = document.getElementById('trackCodeInput');
  if (input) input.value = '';
  loadMyOrders();
}

function renderMyOrdersTable() {
  const tbody = document.getElementById('myOrdersTable');

  if (!myOrders.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; color:var(--text-muted); padding:2rem;">
          No matching orders found for your account.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = myOrders.map(order => {
    const itemsHtml = order.items.length
      ? order.items.map(item => `
          <div class="order-item-chip">
            <span class="badge-course">${item.course_code}</span>
            <strong>${item.book_title}</strong> × ${item.quantity}
            <span style="color:var(--cyan);"> (৳${parseFloat(item.line_total).toFixed(2)})</span>
          </div>
        `).join('')
      : `<span style="color:var(--text-muted);">No items</span>`;

    const formattedDate = new Date(order.created_at.replace(' ', 'T')).toLocaleString();

    return `
      <tr>
        <td><strong style="color:var(--cyan);">${order.order_code}</strong></td>
        <td>
          <div>ID: <strong>${order.student_id}</strong></div>
          <small style="color:var(--text-muted);">${order.phone}</small>
        </td>
        <td>${order.pickup_location}</td>
        <td><div class="order-items-list">${itemsHtml}</div></td>
        <td style="color:var(--cyan); font-weight:700;">৳${parseFloat(order.total_amount).toFixed(2)}</td>
        <td>${getStatusBadgeHtml(order.status)}</td>
        <td><small style="color:var(--text-muted);">${formattedDate}</small></td>
      </tr>
    `;
  }).join('');
}

// ---------------- BOOKS & STOREFRONT ----------------

async function loadBooks() {
  const res = await fetch('api/books.php');
  const data = await res.json();
  if (data.success) {
    books = data.books;
    renderBooks();
    if (currentUser?.role === 'admin') renderAdminTable();
  }
}

function renderBooks() {
  const query = document.getElementById('searchInput').value.toLowerCase();
  const cat   = document.getElementById('categoryFilter').value;
  const grid  = document.getElementById('booksGrid');

  const filtered = books.filter(b => {
    const matchesCat = (cat === 'ALL' || b.category === cat);
    const matchesText = b.title.toLowerCase().includes(query) ||
                        b.author.toLowerCase().includes(query) ||
                        b.course_code.toLowerCase().includes(query);
    return matchesCat && matchesText;
  });

  if (!filtered.length) {
    grid.innerHTML = `<p style="color:var(--text-muted);">No books found matching your filter.</p>`;
    return;
  }

  grid.innerHTML = filtered.map(book => `
    <div class="book-card">
      <div>
        <div class="book-meta">
          <span class="badge-course">${book.course_code}</span>
          <span style="color:${book.stock > 0 ? 'var(--success)' : 'var(--danger)'};">
            ${book.stock > 0 ? `${book.stock} in stock` : 'Out of Stock'}
          </span>
        </div>
        <h3 class="book-title">${book.title}</h3>
        <p class="book-author">By ${book.author} • ${book.category}</p>
      </div>
      <div class="book-footer">
        <span class="price-tag">৳${parseFloat(book.price).toFixed(2)}</span>
        <button class="btn-primary" ${book.stock <= 0 ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''}
          onclick="addToCart(${book.id})">
          + Add to Cart
        </button>
      </div>
    </div>
  `).join('');
}

// ---------------- CART & CHECKOUT ----------------

function addToCart(bookId) {
  const book = books.find(b => Number(b.id) === Number(bookId));
  if (!book || book.stock <= 0) return;

  const existing = cart.find(item => Number(item.id) === Number(bookId));
  if (existing) {
    if (existing.qty >= book.stock) {
      showToast('Maximum available stock reached in cart.');
      return;
    }
    existing.qty++;
  } else {
    cart.push({ id: Number(book.id), title: book.title, price: parseFloat(book.price), qty: 1 });
  }

  saveCart();
  showToast(`Added "${book.title}" to cart.`);
}

function updateCartQty(bookId, delta) {
  const idx = cart.findIndex(item => item.id === bookId);
  if (idx === -1) return;

  const book = books.find(b => Number(b.id) === bookId);
  const newQty = cart[idx].qty + delta;

  if (newQty <= 0) {
    cart.splice(idx, 1);
  } else if (book && newQty <= book.stock) {
    cart[idx].qty = newQty;
  } else {
    showToast('Exceeds available stock.');
  }
  saveCart();
}

function saveCart() {
  localStorage.setItem('diu_cart', JSON.stringify(cart));
  renderNavbar();
  renderCartItems();
}

function toggleCart(open) {
  document.getElementById('cartDrawer').classList.toggle('open', open);
  if (open) renderCartItems();
}

function renderCartItems() {
  const container = document.getElementById('cartItemsContainer');
  const totalEl = document.getElementById('cartTotal');

  if (!cart.length) {
    container.innerHTML = `<p style="color:var(--text-muted); text-align:center; margin-top:2rem;">Your cart is empty.</p>`;
    totalEl.textContent = '৳0.00';
    return;
  }

  let total = 0;
  container.innerHTML = cart.map(item => {
    total += item.price * item.qty;
    return `
      <div class="cart-item">
        <div>
          <strong style="font-size:0.9rem;">${item.title}</strong>
          <div style="font-size:0.8rem; color:var(--cyan);">৳${item.price.toFixed(2)} × ${item.qty}</div>
        </div>
        <div style="display:flex; gap:0.4rem; align-items:center;">
          <button class="btn-outline" style="padding:0.2rem 0.55rem;" onclick="updateCartQty(${item.id}, -1)">-</button>
          <span>${item.qty}</span>
          <button class="btn-outline" style="padding:0.2rem 0.55rem;" onclick="updateCartQty(${item.id}, 1)">+</button>
        </div>
      </div>
    `;
  }).join('');

  totalEl.textContent = `৳${total.toFixed(2)}`;
}

function openCheckoutModal() {
  if (!cart.length) {
    showToast('Add at least one book before checking out.');
    return;
  }
  toggleCart(false);
  document.getElementById('checkoutModal').classList.remove('hidden');
}

async function submitCheckout(e) {
  e.preventDefault();
  const payload = {
    items: cart,
    student_id: document.getElementById('checkoutStudentId').value.trim(),
    phone: document.getElementById('checkoutPhone').value.trim(),
    pickup_location: document.getElementById('checkoutPickup').value
  };

  const res = await fetch('api/checkout.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (data.success) {
    cart = [];
    saveCart();
    closeModal('checkoutModal');
    await loadBooks();
    if (!document.getElementById('ordersView').classList.contains('hidden')) {
      await loadMyOrders();
    }
    if (currentUser?.role === 'admin') {
      await loadAdminStats();
      if (activeAdminTab === 'orders') await loadAdminOrders();
    }
    showToast(`Order ${data.order_code} confirmed! Total: ৳${parseFloat(data.total_amount).toFixed(2)}`);
  } else {
    showToast(data.message || 'Checkout failed.');
  }
}

// ---------------- ADMIN DASHBOARD & CRUD ----------------

function switchAdminTab(tab) {
  activeAdminTab = tab;
  document.getElementById('adminTabInventory').classList.toggle('active', tab === 'inventory');
  document.getElementById('adminTabOrders').classList.toggle('active', tab === 'orders');
  document.getElementById('adminInventoryPanel').classList.toggle('hidden', tab !== 'inventory');
  document.getElementById('adminOrdersPanel').classList.toggle('hidden', tab !== 'orders');

  if (tab === 'orders') {
    loadAdminOrders();
  }
}

async function loadAdminStats() {
  const res = await fetch('api/stats.php');
  const data = await res.json();
  if (data.success) {
    document.getElementById('statUsers').textContent = data.user_count;
    document.getElementById('statTotalAccounts').textContent = `${data.total_accounts} total accounts (incl. admins)`;
    document.getElementById('statStock').textContent = data.total_stock;
    document.getElementById('statTitles').textContent = `${data.total_titles} distinct book titles`;
    document.getElementById('statBestSeller').textContent = data.best_seller.title;
    document.getElementById('statBestSold').textContent = `${data.best_seller.sold} copies sold`;
    renderTopSellers(data.top_sellers || []);
  }
}

function renderTopSellers(topSellers) {
  const container = document.getElementById('topSellersList');
  if (!container) return;

  if (!topSellers.length) {
    container.innerHTML = `<p style="color:var(--text-muted); font-size:0.85rem;">No sales data yet.</p>`;
    return;
  }

  container.innerHTML = topSellers.map((book, idx) => `
    <div class="top-seller-item">
      <div>
        <div><span class="top-seller-rank">#${idx + 1}</span><strong>${book.title}</strong></div>
        <small style="color:var(--text-muted);">${book.course_code} • Stock: ${book.stock}</small>
      </div>
      <span class="badge-course">${book.sold} sold</span>
    </div>
  `).join('');
}

function renderAdminTable() {
  const tbody = document.getElementById('adminBooksTable');
  tbody.innerHTML = books.map(b => `
    <tr>
      <td>#${b.id}</td>
      <td><span class="badge-course">${b.course_code}</span></td>
      <td>
        <strong>${b.title}</strong><br/>
        <small style="color:var(--text-muted);">${b.author}</small>
      </td>
      <td>${b.category}</td>
      <td style="color:var(--cyan); font-weight:600;">৳${parseFloat(b.price).toFixed(2)}</td>
      <td>${b.stock}</td>
      <td>${b.sold}</td>
      <td style="display:flex; gap:0.5rem;">
        <button class="btn-outline" onclick="openBookModal(${b.id})">Edit</button>
        <button class="btn-danger" onclick="deleteBook(${b.id})">Delete</button>
      </td>
    </tr>
  `).join('');
}

async function loadAdminOrders() {
  const res = await fetch('api/orders.php');
  const data = await res.json();
  if (data.success) {
    orders = data.orders;
    const summary = data.summary || { total_books_sold: 0, total_earned: 0 };
    document.getElementById('ordersTotalBooksSold').textContent = summary.total_books_sold;
    document.getElementById('ordersTotalEarned').textContent = `৳${parseFloat(summary.total_earned).toFixed(2)}`;
    renderAdminOrdersTable();
  } else {
    showToast(data.message || 'Failed to load orders.');
  }
}

async function updateOrderStatus(orderId, newStatus) {
  const res = await fetch('api/orders.php', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: Number(orderId), status: newStatus })
  });
  const data = await res.json();

  if (data.success) {
    const target = orders.find(o => Number(o.id) === Number(orderId));
    if (target) target.status = newStatus;
    renderAdminOrdersTable();
    showToast(data.message);
  } else {
    showToast(data.message || 'Failed to update status.');
    await loadAdminOrders();
  }
}

function renderAdminOrdersTable() {
  const tbody = document.getElementById('adminOrdersTable');

  if (!orders.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; color:var(--text-muted); padding:2rem;">
          No student orders placed yet.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = orders.map(order => {
    const itemsHtml = order.items.length
      ? order.items.map(item => `
          <div class="order-item-chip">
            <span class="badge-course">${item.course_code}</span>
            <strong>${item.book_title}</strong> — <strong>Qty: ${item.quantity}</strong>
            <span style="color:var(--cyan);"> (৳${parseFloat(item.line_total).toFixed(2)})</span>
          </div>
        `).join('')
      : `<span style="color:var(--text-muted);">No items recorded</span>`;

    const currentStatus = order.status || 'Pending';
    const formattedDate = new Date(order.created_at.replace(' ', 'T')).toLocaleString();

    return `
      <tr>
        <td><strong style="color:var(--cyan);">${order.order_code}</strong></td>
        <td>
          <strong>${order.customer_name}</strong><br/>
          <small style="color:var(--text-muted);">${order.customer_email}</small><br/>
          <small style="color:var(--cyan);">Student ID: ${order.student_id}</small>
        </td>
        <td>
          <div>${order.phone}</div>
          <small style="color:var(--text-muted);">${order.pickup_location}</small>
        </td>
        <td>
          <div class="order-items-list">${itemsHtml}</div>
        </td>
        <td style="color:var(--cyan); font-weight:700;">৳${parseFloat(order.total_amount).toFixed(2)}</td>
        <td>
          <div>${getStatusBadgeHtml(currentStatus)}</div>
          <select class="status-select" onchange="updateOrderStatus(${order.id}, this.value)">
            <option value="Pending" ${currentStatus === 'Pending' ? 'selected' : ''}>Pending</option>
            <option value="Ready for Pickup" ${currentStatus === 'Ready for Pickup' ? 'selected' : ''}>Ready for Pickup</option>
            <option value="Completed" ${currentStatus === 'Completed' ? 'selected' : ''}>Completed</option>
          </select>
        </td>
        <td><small style="color:var(--text-muted);">${formattedDate}</small></td>
      </tr>
    `;
  }).join('');
}

function openBookModal(bookId = null) {
  document.getElementById('bookModal').classList.remove('hidden');
  if (bookId) {
    const b = books.find(item => Number(item.id) === Number(bookId));
    document.getElementById('bookModalTitle').textContent = 'Edit Book Details';
    document.getElementById('editBookId').value = b.id;
    document.getElementById('bookTitle').value = b.title;
    document.getElementById('bookAuthor').value = b.author;
    document.getElementById('bookCourse').value = b.course_code;
    document.getElementById('bookCategory').value = b.category;
    document.getElementById('bookPrice').value = b.price;
    document.getElementById('bookStock').value = b.stock;
  } else {
    document.getElementById('bookModalTitle').textContent = 'Add New Book';
    document.getElementById('editBookId').value = '';
    document.getElementById('bookTitle').value = '';
    document.getElementById('bookAuthor').value = '';
    document.getElementById('bookCourse').value = '';
    document.getElementById('bookPrice').value = '';
    document.getElementById('bookStock').value = '';
  }
}

async function saveBookForm(e) {
  e.preventDefault();
  const id = document.getElementById('editBookId').value;
  const payload = {
    id: id ? Number(id) : null,
    title: document.getElementById('bookTitle').value.trim(),
    author: document.getElementById('bookAuthor').value.trim(),
    course_code: document.getElementById('bookCourse').value.trim(),
    category: document.getElementById('bookCategory').value,
    price: parseFloat(document.getElementById('bookPrice').value),
    stock: parseInt(document.getElementById('bookStock').value, 10)
  };

  const method = id ? 'PUT' : 'POST';
  const res = await fetch('api/books.php', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (data.success) {
    closeModal('bookModal');
    await loadBooks();
    await loadAdminStats();
    showToast(data.message);
  } else {
    showToast(data.message || 'Failed to save book.');
  }
}

async function deleteBook(bookId) {
  if (!confirm('Are you sure you want to delete this book from the database?')) return;

  const res = await fetch(`api/books.php?id=${bookId}`, { method: 'DELETE' });
  const data = await res.json();

  if (data.success) {
    await loadBooks();
    await loadAdminStats();
    showToast(data.message);
  } else {
    showToast(data.message || 'Delete failed.');
  }
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.add('hidden');
}