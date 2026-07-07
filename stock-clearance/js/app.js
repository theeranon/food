// Stock-clearance ordering prototype — vanilla JS SPA, all data mocked in data.js.
// Routing is hash-based; render() re-draws the whole #app on every state change.

const state = {
  customer: null, // { id, name, phone, tier }
  cart: [], // { key, kind: 'single'|'combo'|'package', mainId, pairId, packageId, qty }
  orders: [],
  gateError: '',
  gateName: '',
  gateKey: '',
  selectedCategory: 'all',
  pendingPair: null, // productId selected as pair on the detail screen
  pendingQty: 1,
};

let cartKeySeq = 1;

function esc(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}

function money(n) {
  return Number(n).toLocaleString('th-TH');
}

function findPackage(id) {
  return PACKAGES.find((p) => p.id === id);
}

function packageItems(pkg) {
  return pkg.items.map(findProduct);
}

function visiblePackages() {
  return PACKAGES.filter((pkg) => {
    if (pkg.audience === 'all') return true;
    if (!state.customer) return false;
    return pkg.audience.includes(state.customer.id);
  });
}

// ---- cart math ----

function lineUnitPrice(line) {
  if (line.kind === 'package') return findPackage(line.packageId).pricePackage;
  if (line.kind === 'combo') {
    const main = findProduct(line.mainId);
    const pair = findProduct(line.pairId);
    return main.priceClearance + pair.priceClearance - CONFIG.pairBonus;
  }
  return findProduct(line.mainId).priceClearance;
}

function lineNormalPrice(line) {
  if (line.kind === 'package') return packageItems(findPackage(line.packageId)).reduce((s, p) => s + p.priceNormal, 0);
  if (line.kind === 'combo') return findProduct(line.mainId).priceNormal + findProduct(line.pairId).priceNormal;
  return findProduct(line.mainId).priceNormal;
}

function lineLabel(line) {
  if (line.kind === 'package') return findPackage(line.packageId).name;
  if (line.kind === 'combo') return `${findProduct(line.mainId).name} + ${findProduct(line.pairId).name}`;
  return findProduct(line.mainId).name;
}

function lineIcon(line) {
  if (line.kind === 'package') return packageItems(findPackage(line.packageId))[0].icon;
  return findProduct(line.mainId).icon;
}

function cartCount() {
  return state.cart.reduce((s, l) => s + l.qty, 0);
}

function cartSubtotal() {
  return state.cart.reduce((s, l) => s + lineUnitPrice(l) * l.qty, 0);
}

function cartSavings() {
  return state.cart.reduce((s, l) => s + (lineNormalPrice(l) - lineUnitPrice(l)) * l.qty, 0);
}

function addCartLine(partial) {
  state.cart.push({ key: 'ck' + cartKeySeq++, qty: 1, ...partial });
}

function removeCartLine(key) {
  state.cart = state.cart.filter((l) => l.key !== key);
}

function setQty(key, qty) {
  const line = state.cart.find((l) => l.key === key);
  if (!line) return;
  line.qty = Math.max(1, qty);
}

// ---- routing ----

function currentRoute() {
  return location.hash.replace(/^#/, '') || '/gate';
}

function navigate(route) {
  location.hash = route;
}

window.addEventListener('hashchange', render);

function requireGate() {
  if (!state.customer && currentRoute() !== '/gate') {
    navigate('/gate');
    return true;
  }
  return false;
}

// ---- render ----

function render() {
  if (requireGate()) return;
  const route = currentRoute();
  const app = document.getElementById('app');

  if (route === '/gate') { app.innerHTML = gateView(); bindGate(); return; }

  const parts = route.split('/').filter(Boolean);
  let body = '';
  if (parts[0] === 'item' && parts[1]) body = itemDetailView(parts[1]);
  else if (route === '/packages') body = packagesView();
  else if (route === '/cart') body = cartView();
  else if (route === '/checkout') body = checkoutView();
  else if (route.startsWith('/confirmation')) body = confirmationView(parts[1]);
  else if (route === '/dashboard') body = dashboardView();
  else body = homeView();

  app.innerHTML = header() + `<div class="content">${body}</div>` + tabbar(route);
  bindCommon();

  if (parts[0] === 'item' && parts[1]) bindItemDetail(parts[1]);
  if (route === '/packages') bindPackages();
  if (route === '/cart') bindCart();
  if (route === '/checkout') bindCheckout();
  if (route === '/dashboard') bindDashboard();
  if (route === '/' || route === '/home' || route === '') bindHome();
}

// ---- header / nav chrome ----

function header() {
  const custLabel = state.customer ? `${esc(state.customer.name)} · ${esc(state.customer.tier)}` : '';
  return `
    <div class="topbar">
      <div>
        <div class="brand">🧊 ${esc(CONFIG.storeName)}</div>
        <div class="sub">${custLabel}</div>
      </div>
      <button class="cart-btn" data-nav="/cart">🛒${cartCount() ? `<span class="badge">${cartCount()}</span>` : ''}</button>
    </div>`;
}

function tabbar(route) {
  const isHome = route === '/' || route === '/home' || route === '' || route.startsWith('/item');
  const tabs = [
    { r: '/home', icon: '🏬', label: 'สินค้า' },
    { r: '/packages', icon: '🎁', label: 'ชุดโปรโมชั่น' },
    { r: '/cart', icon: '🛒', label: 'ตะกร้า' },
    { r: '/dashboard', icon: '📊', label: 'แดชบอร์ด' },
  ];
  return `<div class="tabbar">${tabs.map((t) => {
    const active = (t.r === '/home' && isHome) || route === t.r;
    return `<button class="${active ? 'active' : ''}" data-nav="${t.r}"><span class="ic">${t.icon}</span>${t.label}</button>`;
  }).join('')}</div>`;
}

function bindCommon() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.getAttribute('data-nav')));
  });
}

// ---- gate ----

function gateView() {
  const modeNote = CONFIG.accessMode === 'invite_only'
    ? 'ระบบนี้เปิดให้เฉพาะลูกค้าที่ได้รับสิทธิ์เท่านั้น กรอกเบอร์โทรหรือรหัสเชิญที่ร้านส่งให้'
    : 'ระบบเปิดให้ทุกคนสั่งซื้อได้ กรอกชื่อและเบอร์โทรเพื่อเริ่มสั่งซื้อ';
  return `
    <div class="gate-wrap">
      <div class="logo">🧊</div>
      <h1>${esc(CONFIG.storeName)}</h1>
      <p class="tagline">${esc(CONFIG.storeTagline)}</p>
      ${state.gateError ? `<div class="error-box">${esc(state.gateError)}</div>` : ''}
      <div class="gate-form">
        <div class="field"><label>ชื่อ-นามสกุล</label><input id="gateName" value="${esc(state.gateName)}" placeholder="เช่น สมชาย ใจดี"></div>
        <div class="field"><label>${CONFIG.accessMode === 'invite_only' ? 'เบอร์โทรศัพท์ หรือ รหัสเชิญ (Invite Code)' : 'เบอร์โทรศัพท์'}</label><input id="gateKey" value="${esc(state.gateKey)}" placeholder="${CONFIG.accessMode === 'invite_only' ? 'เช่น 0812345678 หรือ VIP001' : 'เช่น 0812345678'}"></div>
        <button class="btn block-lg" id="gateSubmit">เข้าสู่ระบบ</button>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin-top:14px;">
        ${esc(modeNote)}
      </p>
      <div class="demo-toggle">
        โหมดสาธิต (ไว้ทดสอบทั้งสองสถานการณ์เท่านั้น ไม่ใช่ของจริง)<br>
        ตอนนี้: <strong>${CONFIG.accessMode === 'invite_only' ? 'เฉพาะลูกค้าที่ได้รับสิทธิ์' : 'เปิดสาธารณะ'}</strong>
        <br><button id="toggleMode">สลับโหมด</button>
      </div>
    </div>`;
}

function bindGate() {
  document.getElementById('toggleMode').addEventListener('click', () => {
    CONFIG.accessMode = CONFIG.accessMode === 'invite_only' ? 'public' : 'invite_only';
    state.gateError = '';
    render();
  });
  document.getElementById('gateSubmit').addEventListener('click', () => {
    const name = document.getElementById('gateName').value.trim();
    const key = document.getElementById('gateKey').value.trim();
    state.gateName = name;
    state.gateKey = key;
    if (!name || !key) { state.gateError = 'กรุณากรอกข้อมูลให้ครบ'; render(); return; }

    if (CONFIG.accessMode === 'public') {
      state.customer = { id: 'guest-' + key, name, phone: key, tier: 'ลูกค้าทั่วไป' };
      state.gateError = '';
      navigate('/home');
      return;
    }

    const match = WHITELIST_CUSTOMERS.find(
      (c) => c.phone === key || c.inviteCode.toLowerCase() === key.toLowerCase()
    );
    if (!match) {
      state.gateError = 'ขออภัย ไม่พบสิทธิ์การเข้าใช้งานของคุณ ระบบนี้เปิดให้เฉพาะลูกค้าที่ได้รับอนุญาตจากร้าน หากคิดว่าควรได้สิทธิ์ กรุณาติดต่อร้านค้าโดยตรง';
      render();
      return;
    }
    state.customer = match;
    state.gateError = '';
    navigate('/home');
  });
}

// ---- home / browse ----

function homeView() {
  const cats = [{ id: 'all', name: 'ทั้งหมด', icon: '🧺' }, ...CATEGORIES];
  const items = PRODUCTS.filter((p) => state.selectedCategory === 'all' || p.category === state.selectedCategory);
  return `
    <div class="goal-banner">📦 ล้างสต๊อกสินค้าอาหารทะเล-อาหารแปรรูปแช่แข็ง ราคาพิเศษกว่าปกติสูงสุด 40% ก่อนหมดล็อต</div>
    <div class="cat-row">
      ${cats.map((c) => `<button class="cat-chip ${state.selectedCategory === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}
    </div>
    <div class="grid">
      ${items.map(productCard).join('') || '<div class="empty-state">ยังไม่มีสินค้าในหมวดนี้</div>'}
    </div>`;
}

function productCard(p) {
  const low = p.stock <= 10;
  return `
    <div class="card">
      <div class="icon">${p.icon}</div>
      <p class="p-name">${esc(p.name)}</p>
      <p class="p-size">${esc(p.size)} / ${esc(p.unit)}</p>
      <div class="price-row">
        <span class="price-clearance">฿${money(p.priceClearance)}</span>
        <span class="price-normal">฿${money(p.priceNormal)}</span>
      </div>
      <span class="stock-badge ${low ? 'low' : ''}">${low ? 'ใกล้หมด' : 'คงเหลือ'} ${p.stock} ${esc(p.unit)}</span>
      <button class="btn" data-nav="/item/${p.id}">เลือกซื้อ</button>
    </div>`;
}

function bindHome() {
  document.querySelectorAll('[data-cat]').forEach((el) => {
    el.addEventListener('click', () => { state.selectedCategory = el.getAttribute('data-cat'); render(); });
  });
}

// ---- item detail / pairing builder ----

function itemDetailView(id) {
  const p = findProduct(id);
  if (!p) return '<div class="empty-state">ไม่พบสินค้านี้</div>';
  const pairs = p.pairWith.map(findProduct);
  const qty = state.pendingQty;
  const pairSelected = state.pendingPair ? findProduct(state.pendingPair) : null;

  const unitPrice = pairSelected ? p.priceClearance + pairSelected.priceClearance - CONFIG.pairBonus : p.priceClearance;
  const normalPrice = pairSelected ? p.priceNormal + pairSelected.priceNormal : p.priceNormal;

  return `
    <div class="back-row"><button class="back-btn" data-nav="/home">‹ กลับ</button></div>
    <div class="detail-hero">
      <div class="icon">${p.icon}</div>
      <div class="detail-title">${esc(p.name)}</div>
      <div class="detail-meta">${esc(p.size)} · คงเหลือ ${p.stock} ${esc(p.unit)}</div>
    </div>

    ${pairs.length ? `
      <div class="section-title">แนะนำจับคู่กับ (จับคู่แล้วลดเพิ่ม ฿${CONFIG.pairBonus})</div>
      <div class="pair-list">
        <div class="pair-item ${!state.pendingPair ? 'selected' : ''}" data-pair="">
          <div class="icon">🚫</div>
          <div class="info"><div class="name">ไม่จับคู่ ซื้อเดี่ยว</div></div>
        </div>
        ${pairs.map((pp) => `
          <div class="pair-item ${state.pendingPair === pp.id ? 'selected' : ''}" data-pair="${pp.id}">
            <div class="icon">${pp.icon}</div>
            <div class="info">
              <div class="name">${esc(pp.name)} (${esc(pp.size)})</div>
              <div class="save">+฿${money(pp.priceClearance)} · ประหยัดเพิ่ม ฿${CONFIG.pairBonus}</div>
            </div>
          </div>`).join('')}
      </div>` : ''}

    <div class="qty-row">
      <span style="font-weight:600;font-size:13.5px;">จำนวน</span>
      <div class="qty-stepper">
        <button data-qty="-1">−</button>
        <span>${qty}</span>
        <button data-qty="1">+</button>
      </div>
    </div>

    <div class="summary-box">
      <div class="summary-row"><span>ราคาปกติ</span><span class="price-normal">฿${money(normalPrice * qty)}</span></div>
      <div class="summary-row total"><span>ราคาเคลียร์สต๊อก</span><span>฿${money(unitPrice * qty)}</span></div>
      <div class="summary-row"><span></span><span class="save-tag">ประหยัด ฿${money((normalPrice - unitPrice) * qty)}</span></div>
    </div>

    <button class="btn block-lg" id="addToCart" style="margin-top:16px;">เพิ่มลงตะกร้า</button>
  `;
}

function bindItemDetail(id) {
  document.querySelectorAll('[data-pair]').forEach((el) => {
    el.addEventListener('click', () => {
      state.pendingPair = el.getAttribute('data-pair') || null;
      render();
    });
  });
  document.querySelectorAll('[data-qty]').forEach((el) => {
    el.addEventListener('click', () => {
      state.pendingQty = Math.max(1, state.pendingQty + Number(el.getAttribute('data-qty')));
      render();
    });
  });
  document.getElementById('addToCart').addEventListener('click', () => {
    if (state.pendingPair) {
      addCartLine({ kind: 'combo', mainId: id, pairId: state.pendingPair, qty: state.pendingQty });
    } else {
      addCartLine({ kind: 'single', mainId: id, qty: state.pendingQty });
    }
    state.pendingPair = null;
    state.pendingQty = 1;
    navigate('/cart');
  });
}

// ---- packages ----

function packagesView() {
  const pkgs = visiblePackages();
  return `
    <h2 class="page-title">ชุดโปรโมชั่น</h2>
    ${pkgs.map((pkg) => {
      const items = packageItems(pkg);
      const normal = items.reduce((s, p) => s + p.priceNormal, 0);
      const isPersonal = Array.isArray(pkg.audience);
      return `
        <div class="pkg-card">
          <span class="pkg-badge ${isPersonal ? 'personal' : 'all'}">${isPersonal ? 'สิทธิพิเศษเฉพาะคุณ' : 'โปรทั่วไป'}</span>
          <div class="pkg-name">${esc(pkg.name)}</div>
          <div class="pkg-items">${items.map((i) => `${i.icon} ${esc(i.name)}`).join(' + ')}</div>
          <div class="price-row">
            <span class="price-clearance">฿${money(pkg.pricePackage)}</span>
            <span class="price-normal">฿${money(normal)}</span>
          </div>
          <button class="btn" data-pkgadd="${pkg.id}">เพิ่มลงตะกร้า</button>
        </div>`;
    }).join('') || '<div class="empty-state">ยังไม่มีโปรโมชั่นสำหรับคุณตอนนี้</div>'}
  `;
}

function bindPackages() {
  document.querySelectorAll('[data-pkgadd]').forEach((el) => {
    el.addEventListener('click', () => {
      addCartLine({ kind: 'package', packageId: el.getAttribute('data-pkgadd'), qty: 1 });
      navigate('/cart');
    });
  });
}

// ---- cart ----

function cartView() {
  if (!state.cart.length) {
    return `<h2 class="page-title">ตะกร้าของคุณ</h2><div class="empty-state">ยังไม่มีสินค้าในตะกร้า<br><br><button class="btn secondary" data-nav="/home">ไปเลือกซื้อสินค้า</button></div>`;
  }
  return `
    <h2 class="page-title">ตะกร้าของคุณ</h2>
    ${state.cart.map((l) => `
      <div class="cart-line">
        <div class="icon">${lineIcon(l)}</div>
        <div class="info">
          <div class="name">${esc(lineLabel(l))}</div>
          ${l.kind === 'combo' ? `<div class="combo-tag">จับคู่โปร ลดเพิ่ม ฿${CONFIG.pairBonus}</div>` : ''}
          <div class="qty-stepper" style="margin-top:6px;">
            <button data-qtyline="${l.key}" data-d="-1">−</button>
            <span>${l.qty}</span>
            <button data-qtyline="${l.key}" data-d="1">+</button>
            <span style="margin-left:auto;font-weight:700;">฿${money(lineUnitPrice(l) * l.qty)}</span>
          </div>
          <button class="remove" data-remove="${l.key}">ลบ</button>
        </div>
      </div>`).join('')}
    <div class="summary-box">
      <div class="summary-row"><span>ยอดสั่งซื้อ</span><span>฿${money(cartSubtotal())}</span></div>
      <div class="summary-row"><span>ประหยัดรวม</span><span class="save-tag">฿${money(cartSavings())}</span></div>
      <div class="summary-row total"><span>รวม (ยังไม่รวมค่าส่ง)</span><span>฿${money(cartSubtotal())}</span></div>
    </div>
    <button class="btn block-lg" style="margin-top:16px;" data-nav="/checkout">ไปหน้าชำระเงิน</button>
  `;
}

function bindCart() {
  document.querySelectorAll('[data-qtyline]').forEach((el) => {
    el.addEventListener('click', () => {
      const key = el.getAttribute('data-qtyline');
      const line = state.cart.find((l) => l.key === key);
      const next = line.qty + Number(el.getAttribute('data-d'));
      if (next <= 0) removeCartLine(key); else setQty(key, next);
      render();
    });
  });
  document.querySelectorAll('[data-remove]').forEach((el) => {
    el.addEventListener('click', () => { removeCartLine(el.getAttribute('data-remove')); render(); });
  });
}

// ---- checkout ----

function checkoutView() {
  if (!state.cart.length) { navigate('/cart'); return ''; }
  const subtotal = cartSubtotal();
  return `
    <div class="back-row"><button class="back-btn" data-nav="/cart">‹ กลับ</button></div>
    <h2 class="page-title">ที่อยู่จัดส่ง</h2>
    <div class="field"><label>ชื่อผู้รับ</label><input id="coName" value="${esc(state.customer.name)}"></div>
    <div class="field"><label>เบอร์โทรศัพท์</label><input id="coPhone" value="${esc(state.customer.phone)}"></div>
    <div class="field"><label>ที่อยู่จัดส่ง</label><textarea id="coAddress" rows="3" placeholder="บ้านเลขที่ / ถนน / แขวง-ตำบล / เขต-อำเภอ / จังหวัด"></textarea></div>

    <h2 class="page-title">เลือกรอบจัดส่ง</h2>
    ${DELIVERY_SLOTS.map((s) => {
      const eligible = subtotal >= s.minOrder;
      const selected = state.selectedSlot === s.id;
      return `
        <div class="slot-item ${selected ? 'selected' : ''} ${eligible ? '' : 'disabled'}" data-slot="${eligible ? s.id : ''}">
          <div>
            <div class="slot-label">${esc(s.label)}</div>
            <div class="slot-meta">${s.minOrder ? `ยอดสั่งซื้อขั้นต่ำ ฿${money(s.minOrder)}` : 'ไม่มีขั้นต่ำ'}${s.extraFee ? ` · ค่าส่งด่วน ฿${money(s.extraFee)}` : ' · ฟรีค่าส่ง'}</div>
          </div>
          <div>${eligible ? '' : '🔒'}</div>
        </div>`;
    }).join('')}

    <h2 class="page-title">ชำระเงิน</h2>
    <div class="qr-box">
      <div class="qr-glyph">▦</div>
      <div class="qr-caption">สแกน QR พร้อมเพย์เพื่อชำระเงิน — ระบบไม่มีการเก็บข้อมูลบัตรของลูกค้า</div>
    </div>
    <label class="confirm-check"><input type="checkbox" id="paidCheck"> ฉันชำระเงินเรียบร้อยแล้ว (จำลองสำหรับต้นแบบนี้)</label>

    <div class="summary-box">
      <div class="summary-row"><span>ยอดสินค้า</span><span>฿${money(subtotal)}</span></div>
      <div class="summary-row"><span>ค่าส่ง</span><span id="feeLine">เลือกรอบจัดส่ง</span></div>
      <div class="summary-row total"><span>ยอดชำระทั้งหมด</span><span id="totalLine">฿${money(subtotal)}</span></div>
    </div>

    <button class="btn block-lg" id="placeOrder" style="margin-top:16px;">ยืนยันคำสั่งซื้อ</button>
  `;
}

function bindCheckout() {
  document.querySelectorAll('[data-slot]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-slot');
      if (!id) return;
      state.selectedSlot = id;
      // Update selection + totals in place rather than calling render(), which would
      // rebuild the whole view and wipe whatever the customer already typed into the
      // address field (and the payment checkbox).
      document.querySelectorAll('[data-slot]').forEach((s) => s.classList.remove('selected'));
      el.classList.add('selected');
      const slot = DELIVERY_SLOTS.find((s) => s.id === id);
      document.getElementById('feeLine').textContent = slot.extraFee ? `฿${money(slot.extraFee)}` : 'ฟรี';
      document.getElementById('totalLine').textContent = `฿${money(cartSubtotal() + (slot.extraFee || 0))}`;
    });
  });
  const placeBtn = document.getElementById('placeOrder');
  placeBtn.addEventListener('click', () => {
    const address = document.getElementById('coAddress').value.trim();
    const paid = document.getElementById('paidCheck').checked;
    if (!state.selectedSlot) { alert('กรุณาเลือกรอบจัดส่ง'); return; }
    if (!address) { alert('กรุณากรอกที่อยู่จัดส่ง'); return; }
    if (!paid) { alert('กรุณายืนยันว่าชำระเงินแล้ว'); return; }

    const slot = DELIVERY_SLOTS.find((s) => s.id === state.selectedSlot);
    const subtotal = cartSubtotal();
    const order = {
      id: 'SC' + Math.floor(1000 + Math.random() * 9000),
      customer: state.customer,
      lines: state.cart.map((l) => ({ label: lineLabel(l), qty: l.qty, price: lineUnitPrice(l) })),
      subtotal,
      deliveryFee: slot.extraFee || 0,
      total: subtotal + (slot.extraFee || 0),
      slotLabel: slot.label,
      address,
    };
    state.orders.push(order);
    state.cart = [];
    state.selectedSlot = null;
    navigate('/confirmation/' + order.id);
  });
}

// ---- confirmation ----

function confirmationView(orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return '<div class="empty-state">ไม่พบคำสั่งซื้อนี้</div>';
  return `
    <div class="detail-hero">
      <div class="icon">✅</div>
      <div class="detail-title">สั่งซื้อสำเร็จ!</div>
      <div class="detail-meta">หมายเลขคำสั่งซื้อ #${esc(order.id)}</div>
    </div>
    <div class="summary-box">
      ${order.lines.map((l) => `<div class="summary-row"><span>${esc(l.label)} x${l.qty}</span><span>฿${money(l.price * l.qty)}</span></div>`).join('')}
      <div class="summary-row"><span>ค่าส่ง</span><span>${order.deliveryFee ? '฿' + money(order.deliveryFee) : 'ฟรี'}</span></div>
      <div class="summary-row total"><span>ยอดชำระทั้งหมด</span><span>฿${money(order.total)}</span></div>
    </div>
    <p style="font-size:13px;margin-top:14px;">รอบจัดส่ง: <strong>${esc(order.slotLabel)}</strong><br>ส่งไปที่: ${esc(order.address)}</p>
    <button class="btn block-lg" style="margin-top:16px;" data-nav="/home">สั่งซื้อเพิ่ม</button>
  `;
}

// ---- owner dashboard (read-only mock) ----

function dashboardView() {
  const revenue = state.orders.reduce((s, o) => s + o.total, 0);
  const pct = Math.min(100, Math.round((revenue / CONFIG.revenueGoal) * 100));
  return `
    <h2 class="page-title">แดชบอร์ดเจ้าของร้าน</h2>
    <div class="dash-goal">
      <div style="font-size:13px;color:var(--muted);">เป้าหมายยอดขายเคลียร์สต๊อก</div>
      <div style="font-weight:800;font-size:18px;">฿${money(revenue)} / ฿${money(CONFIG.revenueGoal)}</div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div style="font-size:11.5px;color:var(--muted);margin-top:4px;">${pct}% ของเป้าหมาย · จากคำสั่งซื้อทั้งหมด ${state.orders.length} ออเดอร์ในเซสชันนี้</div>
    </div>
    <table class="dash-table">
      <thead><tr><th>สินค้า</th><th>คงเหลือ</th><th>ราคาปกติ</th><th>ราคาเคลียร์</th></tr></thead>
      <tbody>
        ${PRODUCTS.map((p) => `<tr><td>${p.icon} ${esc(p.name)}</td><td>${p.stock} ${esc(p.unit)}</td><td>฿${money(p.priceNormal)}</td><td>฿${money(p.priceClearance)}</td></tr>`).join('')}
      </tbody>
    </table>
  `;
}

function bindDashboard() {}

// ---- boot ----

render();
