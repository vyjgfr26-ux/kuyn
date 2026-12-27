/* ==========================================================================
   دار الأركيلة — لوحة التحكم (Supabase Auth + Database + Storage)
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.STORE_CONFIG || {};
  var SB_URL = String(CFG.SUPABASE_URL || '').replace(/\/+$/, '');
  var SB_KEY = String(CFG.SUPABASE_ANON_KEY || '');
  var ADMIN_EMAIL = 'admin@dararkila.store';

  if (!window.supabase || !SB_URL || !SB_KEY) {
    document.getElementById('loginView').innerHTML =
      '<div class="login-card"><h1>تعذّر التحميل</h1><p class="login-sub">لم يتم العثور على إعدادات قاعدة البيانات.</p></div>';
    return;
  }

  var sb = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'dar_arkila_admin_auth' }
  });

  var DATA = { products: [], settings: {}, categories: [], coupons: [], content: {} };
  var ORDERS = [];
  var TAB = 'products';
  var MODAL_MODE = null;

  var ICONS = ['home', 'grid', 'cart', 'bag', 'bag2', 'user', 'search', 'trash', 'plus', 'minus', 'heart', 'star',
    'clock', 'truck', 'calendar', 'check', 'shield', 'ticket', 'receipt', 'edit', 'pin', 'card', 'gear', 'refresh',
    'bolt', 'box', 'flame', 'hookah', 'leaf', 'coal', 'bottle', 'heat', 'bowl', 'hose', 'tools', 'brush', 'duffel',
    'coins', 'gift', 'filter', 'tag', 'sort', 'info', 'crown', 'checkCircle'];
  var COLORS = [
    { v: 'tile-purple', l: 'بنفسجي' }, { v: 'tile-orange', l: 'برتقالي' }, { v: 'tile-green', l: 'أخضر' },
    { v: 'tile-blue', l: 'أزرق' }, { v: 'tile-violet', l: 'بنفسجي فاتح' }, { v: 'tile-magenta', l: 'وردي' },
    { v: 'tile-red', l: 'أحمر' }
  ];
  var EXTRA_CATS = [
    { id: 'all', full: 'كل المنتجات' }, { id: 'offers', full: 'عروض خاصة' },
    { id: 'supplies', full: 'المستلزمات' }, { id: 'quick', full: 'قوائم سريعة' }
  ];
  var ORDER_STATUS = [
    { v: 'placed', l: 'جديد — تم استلام الطلب' }, { v: 'preparing', l: 'قيد التجهيز' },
    { v: 'on_way', l: 'في الطريق' }, { v: 'delivered', l: 'تم التوصيل' }, { v: 'cancelled', l: 'ملغي' }
  ];
  var DEFAULT_SETTINGS = {
    store_name: 'دار الأركيلة', currency: 'د.ع', delivery_fee: '5000', free_delivery_min: '100000',
    delivery_zones: 'بغداد وجميع المحافظات', delivery_eta: '24 إلى 48 ساعة داخل بغداد و2 إلى 4 أيام للمحافظات',
    working_hours: 'يومياً من 11:00 صباحاً حتى 12:00 منتصف الليل',
    return_policy: 'الاستبدال متاح خلال 48 ساعة للمنتجات غير المستخدمة فقط وبحالتها الأصلية، والزجاجيات تفحص عند الاستلام.',
    age_requirement_note: 'البيع مخصص للبالغين (18+) فقط وفق الأنظمة المحلية.',
    whatsapp_phone_display: '+9647700000000', instagram_handle: 'your_store_handle',
    enable_optional_flavors_category: 'FALSE', points_goal: '500', points_per_1000: '1'
  };

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtMoney(n) { return Number(n || 0).toLocaleString('en-US'); }
  function val(id) { var e = el(id); return e ? String(e.value || '').trim() : ''; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var toastTimer = null;
  function toast(msg, isErr) {
    var t = el('toast');
    t.textContent = msg;
    t.classList.toggle('err', !!isErr);
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------- path helpers (DATA.xxx.yyy) ---------- */
  function getPath(path) {
    var parts = String(path).split('.'), cur = DATA;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }
  function setPath(path, value) {
    var parts = String(path).split('.'), cur = DATA;
    for (var i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null) cur[parts[i]] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  /* ---------- auth ---------- */
  function showLogin() {
    el('loginView').classList.remove('hidden');
    el('appView').classList.add('hidden');
  }
  function showApp() {
    el('loginView').classList.add('hidden');
    el('appView').classList.remove('hidden');
    el('userEmail').textContent = ADMIN_EMAIL;
    loadAll();
  }

  async function init() {
    bindEvents();
    try {
      var res = await sb.auth.getSession();
      var session = res && res.data && res.data.session;
      if (session && session.user && session.user.email === ADMIN_EMAIL) showApp();
      else {
        if (session) await sb.auth.signOut();
        showLogin();
      }
    } catch (e) { showLogin(); }
  }

  async function doLogin(e) {
    e.preventDefault();
    var btn = el('loginBtn'), errEl = el('loginError');
    errEl.classList.remove('show');
    var email = val('loginEmail').toLowerCase();
    var pass = val('loginPassword');
    if (!email || !pass) { errEl.textContent = 'أدخل البريد وكلمة المرور.'; errEl.classList.add('show'); return; }
    btn.disabled = true; btn.textContent = 'جارٍ الدخول...';
    try {
      var res = await sb.auth.signInWithPassword({ email: email, password: pass });
      if (res.error) throw res.error;
      if (!res.data.user || res.data.user.email !== ADMIN_EMAIL) {
        await sb.auth.signOut();
        throw new Error('هذا الحساب غير مصرح له بالدخول إلى لوحة التحكم.');
      }
      el('loginPassword').value = '';
      showApp();
    } catch (err) {
      errEl.textContent = 'فشل الدخول: ' + (err && err.message ? err.message : 'تحقق من البيانات');
      errEl.classList.add('show');
    } finally {
      btn.disabled = false; btn.textContent = 'دخول إلى اللوحة';
    }
  }

  async function doLogout() {
    await sb.auth.signOut();
    location.reload();
  }

  /* ---------- load / save ---------- */
  async function loadAll() {
    el('panel').innerHTML = '<div class="loading">جارٍ تحميل بيانات المتجر...</div>';
    el('tabs').innerHTML = '';
    setSaveBar(null);
    try {
      var res = await sb.from('store_config').select('key,value');
      if (res.error) throw res.error;
      var map = {};
      (res.data || []).forEach(function (r) { map[r.key] = r.value; });
      DATA.products = Array.isArray(map.products) ? map.products : [];
      DATA.settings = (map.settings && typeof map.settings === 'object' && !Array.isArray(map.settings)) ? map.settings : {};
      DATA.categories = Array.isArray(map.categories) ? map.categories : [];
      DATA.coupons = Array.isArray(map.coupons) ? map.coupons : [];
      DATA.content = (map.content && typeof map.content === 'object' && !Array.isArray(map.content)) ? map.content : {};
      Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
        if (DATA.settings[k] === undefined || DATA.settings[k] === null) DATA.settings[k] = DEFAULT_SETTINGS[k];
      });
      ensureContent();
      renderTabs();
      renderTab();
    } catch (err) {
      el('panel').innerHTML = '<div class="empty-box">تعذّر تحميل البيانات: ' + esc(err && err.message ? err.message : '') + '</div>';
    }
  }

  function ensureContent() {
    var c = DATA.content;
    if (!Array.isArray(c.home_hero)) c.home_hero = [];
    if (!Array.isArray(c.home_tiles)) c.home_tiles = [];
    if (!Array.isArray(c.product_banners)) c.product_banners = [];
    if (!Array.isArray(c.product_tiles)) c.product_tiles = [];
    if (!c.home_promo || typeof c.home_promo !== 'object') c.home_promo = { title: '', sub: '', image: '', cat: 'offers', cta: 'تسوق الآن' };
    if (!c.products_promo || typeof c.products_promo !== 'object') c.products_promo = { title: '', sub: '', image: '', cat: 'charcoal', cta: 'تسوق الآن' };
    ['home_latest_title', 'products_title', 'products_sub', 'hookahs_section_title', 'supplies_section_title',
      'cart_image', 'profile_image', 'loyalty_image', 'loyalty_title', 'loyalty_sub'].forEach(function (k) {
      if (c[k] === undefined || c[k] === null) c[k] = '';
    });
  }

  async function saveKey(key, value, okMsg) {
    var res = await sb.from('store_config').upsert({ key: key, value: value }, { onConflict: 'key' });
    if (res.error) {
      toast('فشل الحفظ: ' + (res.error.message || 'خطأ'), true);
      return false;
    }
    toast(okMsg || 'تم حفظ التغييرات بنجاح');
    return true;
  }

  async function uploadImage(file, folder) {
    if (!file) return null;
    if (!/^image\//.test(file.type)) throw new Error('الملف ليس صورة');
    if (file.size > 5 * 1024 * 1024) throw new Error('حجم الصورة يجب أن يكون أقل من 5 ميجابايت');
    var ext = (String(file.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    if (ext === 'jpeg') ext = 'jpg';
    var path = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    var up = await sb.storage.from('store-images').upload(path, file, {
      cacheControl: '31536000', upsert: false, contentType: file.type
    });
    if (up.error) throw up.error;
    var pub = sb.storage.from('store-images').getPublicUrl(path);
    return pub.data.publicUrl;
  }

  /* ---------- tabs & save bar ---------- */
  var TABS = [
    { id: 'products', label: 'المنتجات' },
    { id: 'home', label: 'الصفحة الرئيسية' },
    { id: 'productsPage', label: 'صفحة المنتجات' },
    { id: 'categories', label: 'الأقسام' },
    { id: 'coupons', label: 'الكوبونات' },
    { id: 'orders', label: 'الطلبات' },
    { id: 'settings', label: 'الإعدادات' }
  ];

  function renderTabs() {
    el('tabs').innerHTML = TABS.map(function (t) {
      return '<button type="button" class="tab-btn ' + (TAB === t.id ? 'active' : '') + '" data-tab="' + t.id + '">' + esc(t.label) + '</button>';
    }).join('');
  }

  function setSaveBar(label) {
    var bar = el('saveBar');
    if (!label) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    bar.classList.remove('hidden');
    bar.innerHTML = '<button class="btn primary" type="button" data-act="save-current">' + esc(label) + '</button>';
  }

  function switchTab(id) {
    TAB = id;
    renderTabs();
    if (id === 'orders') {
      el('panel').innerHTML = '<div class="loading">جارٍ تحميل الطلبات...</div>';
      setSaveBar(null);
      loadOrders().then(renderOrdersTab);
    } else {
      renderTab();
    }
    window.scrollTo(0, 0);
  }

  function renderTab() {
    var p = el('panel');
    if (TAB === 'products') { setSaveBar(null); renderProductsTab(); }
    else if (TAB === 'home') { setSaveBar('حفظ تغييرات الصفحة الرئيسية'); renderHomeTab(); }
    else if (TAB === 'productsPage') { setSaveBar('حفظ تغييرات صفحة المنتجات'); renderProductsPageTab(); }
    else if (TAB === 'categories') { setSaveBar('حفظ الأقسام'); renderCategoriesTab(); }
    else if (TAB === 'coupons') { setSaveBar('حفظ الكوبونات'); renderCouponsTab(); }
    else if (TAB === 'settings') { setSaveBar('حفظ الإعدادات'); renderSettingsTab(); }
    else if (TAB === 'orders') { setSaveBar(null); renderOrdersTab(); }
    else p.innerHTML = '';
  }

  /* ---------- form field helpers ---------- */
  function fld(label, path, opts) {
    opts = opts || {};
    var v = getPath(path);
    if (v === undefined || v === null) v = '';
    var ph = esc(opts.ph || '');
    if (opts.type === 'textarea') {
      return '<label class="fld"><span>' + esc(label) + '</span><textarea data-path="' + path + '" placeholder="' + ph + '">' + esc(v) + '</textarea></label>';
    }
    if (opts.type === 'select') {
      var optsHtml = (opts.options || []).map(function (o) {
        return '<option value="' + esc(o.v) + '"' + (String(o.v) === String(v) ? ' selected' : '') + '>' + esc(o.l) + '</option>';
      }).join('');
      if (opts.options && !opts.options.some(function (o) { return String(o.v) === String(v); }) && v !== '') {
        optsHtml = '<option value="' + esc(v) + '" selected>' + esc(v) + '</option>' + optsHtml;
      }
      return '<label class="fld"><span>' + esc(label) + '</span><select data-path="' + path + '">' + optsHtml + '</select></label>';
    }
    return '<label class="fld"><span>' + esc(label) + '</span><input type="' + (opts.type || 'text') + '" data-path="' + path + '" value="' + esc(v) + '" placeholder="' + ph + '"' + (opts.dir ? ' dir="' + opts.dir + '"' : '') + ' /></label>';
  }

  function imgFld(label, path) {
    var v = getPath(path) || '';
    return '<div class="fld img-fld"><span>' + esc(label) + '</span>' +
      '<div class="img-edit">' +
        '<div class="img-prev" data-preview="' + path + '" style="background-image:url(\'' + esc(v) + '\')"></div>' +
        '<div class="img-ctrl">' +
          '<input type="text" dir="ltr" data-path="' + path + '" value="' + esc(v) + '" placeholder="رابط الصورة أو ارفع صورة" />' +
          '<label class="upload-btn">اختيار صورة من الجهاز<input type="file" accept="image/*" data-upload="' + path + '" hidden /></label>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function catOptions(includeExtra) {
    var out = [];
    if (includeExtra) {
      EXTRA_CATS.forEach(function (c) { out.push({ v: c.id, l: c.full }); });
    }
    DATA.categories.forEach(function (c) {
      out.push({ v: c.id, l: c.full || c.label || c.id });
    });
    return out;
  }
  function iconOptions() { return ICONS.map(function (i) { return { v: i, l: i }; }); }
  function colorOptions() { return COLORS.map(function (c) { return { v: c.v, l: c.l }; }); }

  function updatePreview(path) {
    var v = getPath(path) || '';
    var nodes = document.querySelectorAll('[data-preview="' + path + '"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].style.backgroundImage = "url('" + String(v).replace(/'/g, '%27') + "')";
  }
  function syncPathInputs(path, value) {
    var nodes = document.querySelectorAll('[data-path="' + path + '"]');
    for (var i = 0; i < nodes.length; i++) {
      if (document.activeElement === nodes[i]) continue;
      nodes[i].value = value == null ? '' : value;
    }
  }

  /* ---------- PRODUCTS TAB ---------- */
  function renderProductsTab() {
    var html = '<div class="toolbar"><button class="btn primary" type="button" data-act="add-product">+ إضافة منتج جديد</button>' +
      '<span class="count">' + DATA.products.length + ' منتج</span></div>';
    if (!DATA.products.length) {
      html += '<div class="empty-box">لا توجد منتجات بعد — اضغط «إضافة منتج جديد» للبدء.</div>';
    } else {
      html += '<div class="cards">' + DATA.products.map(function (p, i) {
        var price = (p.discount_price != null && Number(p.discount_price) > 0) ? p.discount_price : p.price;
        var hidden = p.is_active === false || String(p.is_active).toUpperCase() === 'FALSE';
        return '<div class="card">' +
          '<div class="thumb" style="background-image:url(\'' + esc(p.image_url || '') + '\')"></div>' +
          '<div class="grow"><b>' + esc(p.name || 'بدون اسم') + '</b>' +
            '<small>' + esc(p.sku || '') + (p.brand ? ' · ' + esc(p.brand) : '') + '</small>' +
            '<small class="price">' + fmtMoney(price) + ' د.ع · المخزون: ' + (Number(p.stock) || 0) + (hidden ? ' · <span style="color:#ff8a8a">مخفي</span>' : '') + '</small>' +
          '</div>' +
          '<div class="row-actions">' +
            '<button type="button" data-act="edit-product" data-i="' + i + '">تعديل</button>' +
            '<button type="button" data-act="toggle-product" data-i="' + i + '">' + (hidden ? 'إظهار' : 'إخفاء') + '</button>' +
            '<button type="button" class="danger" data-act="del-product" data-i="' + i + '">حذف</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    }
    el('panel').innerHTML = html;
  }

  function openProductModal(idx) {
    var isNew = (idx === 'new' || idx == null);
    var p = isNew ? {
      sku: '', name: '', category: (DATA.categories[0] && DATA.categories[0].id) || 'hookahs', brand: '',
      description: '', material: '', size_or_specs: '', compatibility: '', price: '', discount_price: '',
      stock: 10, image_url: '', is_active: true
    } : Object.assign({}, DATA.products[idx]);
    MODAL_MODE = isNew ? 'new-product' : 'edit-product';
    var cats = catOptions(false);
    if (p.category && !cats.some(function (c) { return c.v === p.category; })) {
      cats.unshift({ v: p.category, l: p.category });
    }
    var catOpts = cats.map(function (c) {
      return '<option value="' + esc(c.v) + '"' + (c.v === p.category ? ' selected' : '') + '>' + esc(c.l) + '</option>';
    }).join('');
    el('modalContent').innerHTML =
      '<div class="modal-head"><h3>' + (isNew ? 'إضافة منتج جديد' : 'تعديل المنتج') + '</h3>' +
        '<button class="modal-close" type="button" data-act="close-modal" aria-label="إغلاق">×</button></div>' +
      '<form id="productForm" novalidate>' +
        '<label class="fld"><span>اسم المنتج *</span><input id="pfName" type="text" value="' + esc(p.name) + '" placeholder="مثال: أركيلة كلاسيك" /></label>' +
        '<div class="fld-row">' +
          '<label class="fld"><span>رمز المنتج SKU</span><input id="pfSku" type="text" dir="ltr" value="' + esc(p.sku) + '" placeholder="يُولّد تلقائياً" /></label>' +
          '<label class="fld"><span>القسم</span><select id="pfCategory">' + catOpts + '</select></label>' +
        '</div>' +
        '<div class="fld-row">' +
          '<label class="fld"><span>العلامة التجارية</span><input id="pfBrand" type="text" value="' + esc(p.brand || '') + '" /></label>' +
          '<label class="fld"><span>المخزون</span><input id="pfStock" type="number" min="0" inputmode="numeric" value="' + esc(p.stock != null ? p.stock : 0) + '" /></label>' +
        '</div>' +
        '<div class="fld-row">' +
          '<label class="fld"><span>السعر *</span><input id="pfPrice" type="number" min="0" inputmode="decimal" value="' + esc(p.price != null ? p.price : '') + '" /></label>' +
          '<label class="fld"><span>سعر الخصم (اختياري)</span><input id="pfDiscount" type="number" min="0" inputmode="decimal" value="' + esc(p.discount_price != null ? p.discount_price : '') + '" /></label>' +
        '</div>' +
        imgModalField(p.image_url || '') +
        '<label class="fld"><span>الوصف</span><textarea id="pfDescription">' + esc(p.description || '') + '</textarea></label>' +
        '<div class="fld-row">' +
          '<label class="fld"><span>الخامة</span><input id="pfMaterial" type="text" value="' + esc(p.material || '') + '" /></label>' +
          '<label class="fld"><span>المقاس / المواصفات</span><input id="pfSizeSpecs" type="text" value="' + esc(p.size_or_specs || '') + '" /></label>' +
        '</div>' +
        '<label class="fld"><span>التوافق</span><input id="pfCompatibility" type="text" value="' + esc(p.compatibility || '') + '" /></label>' +
        '<label class="check-row"><input id="pfActive" type="checkbox"' + (p.is_active === false || String(p.is_active).toUpperCase() === 'FALSE' ? '' : ' checked') + ' /><span>المنتج ظاهر في المتجر</span></label>' +
        '<div class="form-error" id="pfError"></div>' +
        '<div class="modal-actions">' +
          '<button class="btn primary" type="submit" id="pfSaveBtn">حفظ المنتج</button>' +
          '<button class="btn ghost" type="button" data-act="close-modal">إلغاء</button>' +
        '</div>' +
      '</form>';
    el('modal').classList.add('open');
    el('productForm').addEventListener('submit', function (e) { submitProduct(e, isNew ? 'new' : idx); });
    el('pfImageFile').addEventListener('change', async function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var lbl = e.target.closest('.upload-btn');
      if (lbl) lbl.classList.add('busy');
      try {
        var url = await uploadImage(file, 'products');
        el('pfImageUrl').value = url;
        el('pfPreview').style.backgroundImage = "url('" + url.replace(/'/g, '%27') + "')";
        toast('تم رفع صورة المنتج');
      } catch (err) {
        toast('فشل رفع الصورة: ' + (err && err.message ? err.message : ''), true);
      } finally {
        if (lbl) lbl.classList.remove('busy');
        e.target.value = '';
      }
    });
    el('pfImageUrl').addEventListener('input', function () {
      el('pfPreview').style.backgroundImage = "url('" + String(this.value || '').replace(/'/g, '%27') + "')";
    });
  }

  function imgModalField(url) {
    return '<div class="fld img-fld"><span>صورة المنتج</span>' +
      '<div class="img-edit">' +
        '<div class="img-prev" id="pfPreview" style="background-image:url(\'' + esc(url) + '\')"></div>' +
        '<div class="img-ctrl">' +
          '<input id="pfImageUrl" type="text" dir="ltr" value="' + esc(url) + '" placeholder="رابط الصورة أو ارفع صورة" />' +
          '<label class="upload-btn">اختيار صورة من الجهاز<input type="file" accept="image/*" id="pfImageFile" hidden /></label>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  async function submitProduct(e, idx) {
    e.preventDefault();
    var errEl = el('pfError');
    errEl.classList.remove('show');
    var name = val('pfName');
    var priceRaw = val('pfPrice');
    if (name.length < 2) { errEl.textContent = 'يرجى إدخال اسم المنتج.'; errEl.classList.add('show'); return; }
    if (priceRaw === '' || isNaN(Number(priceRaw)) || Number(priceRaw) < 0) { errEl.textContent = 'يرجى إدخال سعر صحيح.'; errEl.classList.add('show'); return; }
    var sku = val('pfSku').toUpperCase().replace(/\s+/g, '-') || ('PRD-' + Date.now().toString(36).toUpperCase());
    var product = {
      sku: sku,
      name: name,
      category: val('pfCategory'),
      brand: val('pfBrand'),
      description: val('pfDescription'),
      material: val('pfMaterial'),
      size_or_specs: val('pfSizeSpecs'),
      compatibility: val('pfCompatibility'),
      price: Number(priceRaw) || 0,
      discount_price: val('pfDiscount') === '' ? null : (Number(val('pfDiscount')) || null),
      stock: Math.max(0, Math.floor(Number(val('pfStock')) || 0)),
      image_url: val('pfImageUrl'),
      is_active: el('pfActive').checked
    };
    var dup = DATA.products.some(function (p, i) { return p.sku === sku && String(i) !== String(idx); });
    if (dup) { errEl.textContent = 'رمز SKU مستخدم لمنتج آخر — اختر رمزاً مختلفاً.'; errEl.classList.add('show'); return; }
    var next = clone(DATA.products);
    if (idx === 'new') next.push(product); else next[Number(idx)] = product;
    var btn = el('pfSaveBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ...'; }
    var ok = await saveKey('products', next, 'تم حفظ المنتج');
    if (btn) { btn.disabled = false; btn.textContent = 'حفظ المنتج'; }
    if (ok) { DATA.products = next; closeModal(); renderTab(); }
  }

  async function toggleProduct(i) {
    var next = clone(DATA.products);
    var hidden = next[i].is_active === false || String(next[i].is_active).toUpperCase() === 'FALSE';
    next[i].is_active = hidden;
    // ensure boolean stored consistently
    if (!hidden) next[i].is_active = false; else next[i].is_active = true;
    var ok = await saveKey('products', next, hidden ? 'تم إظهار المنتج' : 'تم إخفاء المنتج');
    if (ok) { DATA.products = next; renderTab(); }
  }

  async function deleteProduct(i) {
    var p = DATA.products[i];
    if (!p) return;
    if (!window.confirm('حذف المنتج «' + (p.name || p.sku) + '» نهائياً؟')) return;
    var next = clone(DATA.products);
    next.splice(i, 1);
    var ok = await saveKey('products', next, 'تم حذف المنتج');
    if (ok) { DATA.products = next; renderTab(); }
  }

  /* ---------- CONTENT: HOME TAB ---------- */
  function renderHomeTab() {
    var c = DATA.content;
    var heroHtml = c.home_hero.map(function (h, i) {
      var skuOpts = DATA.products.map(function (p) {
        return { v: p.sku, l: (p.name || p.sku) + ' (' + p.sku + ')' };
      });
      return '<div class="edit-card">' +
        '<div class="ec-head"><span>الشريحة ' + (i + 1) + '</span>' +
          '<button class="btn small danger-ghost" type="button" data-act="del-hero" data-i="' + i + '">حذف</button></div>' +
        fld('المنتج المرتبط', 'content.home_hero.' + i + '.sku', { type: 'select', options: skuOpts }) +
        fld('الشارة (Badge)', 'content.home_hero.' + i + '.badge', { ph: 'مثال: عرض خاص' }) +
        fld('العنوان', 'content.home_hero.' + i + '.title') +
        fld('النص الفرعي', 'content.home_hero.' + i + '.sub') +
        imgFld('صورة الخلفية', 'content.home_hero.' + i + '.bg') +
      '</div>';
    }).join('') || '<div class="empty-box">لا توجد شرائح — أضف شريحة جديدة.</div>';

    var tilesHtml = c.home_tiles.map(function (t, i) {
      return '<div class="edit-card">' +
        '<div class="ec-head"><span>الزر ' + (i + 1) + '</span>' +
          '<button class="btn small danger-ghost" type="button" data-act="del-home-tile" data-i="' + i + '">حذف</button></div>' +
        fld('النص', 'content.home_tiles.' + i + '.label') +
        fld('القسم المرتبط', 'content.home_tiles.' + i + '.cat', { type: 'select', options: catOptions(true) }) +
        '<div class="fld-row">' +
          fld('اللون', 'content.home_tiles.' + i + '.cls', { type: 'select', options: colorOptions() }) +
          fld('الأيقونة', 'content.home_tiles.' + i + '.icon', { type: 'select', options: iconOptions() }) +
        '</div>' +
      '</div>';
    }).join('') || '<div class="empty-box">لا توجد أزرار — أضف زراً.</div>';

    el('panel').innerHTML =
      '<div class="sec-box">' +
        '<div class="sec-head"><h3>بانر الرئيسية (الشرائح)</h3>' +
          '<button class="btn small primary" type="button" data-act="add-hero">+ شريحة</button></div>' +
        '<p class="hint">تظهر هذه الشرائح أعلى الصفحة الرئيسية وتتبدل تلقائياً.</p>' +
        heroHtml +
      '</div>' +
      '<div class="sec-box">' +
        '<div class="sec-head"><h3>أزرار الأقسام (4 أزرار)</h3>' +
          '<button class="btn small primary" type="button" data-act="add-home-tile">+ زر</button></div>' +
        tilesHtml +
      '</div>' +
      '<div class="sec-box">' +
        '<h3>بانر العرض الترويجي</h3>' +
        '<p class="hint">البانر الظاهر أسفل قسم «أحدث المنتجات».</p>' +
        fld('عنوان العرض', 'content.home_promo.title') +
        fld('النص الفرعي', 'content.home_promo.sub') +
        fld('نص الزر', 'content.home_promo.cta', { ph: 'تسوق الآن' }) +
        fld('القسم الذي يفتحه الزر', 'content.home_promo.cat', { type: 'select', options: catOptions(true) }) +
        imgFld('صورة البانر', 'content.home_promo.image') +
      '</div>' +
      '<div class="sec-box">' +
        '<h3>عناوين الأقسام</h3>' +
        fld('عنوان قسم «أحدث المنتجات»', 'content.home_latest_title') +
      '</div>';
  }

  /* ---------- CONTENT: PRODUCTS PAGE TAB ---------- */
  function renderProductsPageTab() {
    var c = DATA.content;
    var bannersHtml = c.product_banners.map(function (b, i) {
      return '<div class="edit-card">' +
        '<div class="ec-head"><span>البانر ' + (i + 1) + '</span>' +
          '<button class="btn small danger-ghost" type="button" data-act="del-prod-banner" data-i="' + i + '">حذف</button></div>' +
        fld('الشارة', 'content.product_banners.' + i + '.badge') +
        fld('العنوان', 'content.product_banners.' + i + '.title') +
        fld('النص الفرعي', 'content.product_banners.' + i + '.sub') +
        fld('القسم الذي يفتحه الزر', 'content.product_banners.' + i + '.cat', { type: 'select', options: catOptions(true) }) +
        imgFld('صورة الخلفية', 'content.product_banners.' + i + '.bg') +
      '</div>';
    }).join('') || '<div class="empty-box">لا توجد بانرات — أضف بانراً.</div>';

    var tilesHtml = c.product_tiles.map(function (t, i) {
      return '<div class="edit-card">' +
        '<div class="ec-head"><span>الزر ' + (i + 1) + '</span>' +
          '<button class="btn small danger-ghost" type="button" data-act="del-prod-tile" data-i="' + i + '">حذف</button></div>' +
        fld('النص', 'content.product_tiles.' + i + '.label') +
        fld('القسم المرتبط', 'content.product_tiles.' + i + '.cat', { type: 'select', options: catOptions(true) }) +
        '<div class="fld-row">' +
          fld('اللون', 'content.product_tiles.' + i + '.cls', { type: 'select', options: colorOptions() }) +
          fld('الأيقونة', 'content.product_tiles.' + i + '.icon', { type: 'select', options: iconOptions() }) +
        '</div>' +
      '</div>';
    }).join('') || '<div class="empty-box">لا توجد أزرار — أضف زراً.</div>';

    el('panel').innerHTML =
      '<div class="sec-box">' +
        '<h3>عنوان صفحة المنتجات</h3>' +
        fld('العنوان الرئيسي', 'content.products_title') +
        fld('النص الفرعي', 'content.products_sub') +
      '</div>' +
      '<div class="sec-box">' +
        '<div class="sec-head"><h3>بانرات صفحة المنتجات</h3>' +
          '<button class="btn small primary" type="button" data-act="add-prod-banner">+ بانر</button></div>' +
        bannersHtml +
      '</div>' +
      '<div class="sec-box">' +
        '<div class="sec-head"><h3>أزرار الأقسام في صفحة المنتجات</h3>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button class="btn small ghost" type="button" data-act="add-all-cat-tiles">+ بقية الأقسام</button>' +
            '<button class="btn small primary" type="button" data-act="add-prod-tile">+ زر</button>' +
          '</div></div>' +
        '<p class="hint">هذه هي الأزرار الملونة أعلى صفحة المنتجات (الأراكيل، المعسل، الفحم، النكهات...). أسماء الأقسام وأيقوناتها تُعدّل من تبويب «الأقسام»، وهنا يمكنك تغيير اللون أو الترتيب أو إضافة بقية الأقسام كأزرار.</p>' +
        tilesHtml +
      '</div>' +
      '<div class="sec-box">' +
        '<h3>بانر منتصف صفحة المنتجات</h3>' +
        fld('العنوان', 'content.products_promo.title') +
        fld('النص الفرعي', 'content.products_promo.sub') +
        fld('نص الزر', 'content.products_promo.cta') +
        fld('القسم الذي يفتحه الزر', 'content.products_promo.cat', { type: 'select', options: catOptions(true) }) +
        imgFld('صورة البانر', 'content.products_promo.image') +
      '</div>' +
      '<div class="sec-box">' +
        '<h3>عناوين أقسام المنتجات</h3>' +
        fld('عنوان قسم الأراكيل المميزة', 'content.hookahs_section_title') +
        fld('عنوان قسم المستلزمات المختارة', 'content.supplies_section_title') +
      '</div>';
  }

  /* ---------- CATEGORIES TAB ---------- */
  function renderCategoriesTab() {
    var html = '<div class="toolbar"><button class="btn primary" type="button" data-act="add-category">+ إضافة قسم</button>' +
      '<span class="count">' + DATA.categories.length + ' قسم</span></div>' +
      '<p class="hint" style="margin-bottom:12px">الأقسام هنا تظهر في نموذج إضافة المنتجات والتصفية وأزرار صفحة المنتجات. عدّل اسم القسم أو أيقونته أو صورته، وأي قسم جديد تضيفه يظهر زرّه في صفحة المنتجات تلقائياً بعد الحفظ.</p>';
    html += DATA.categories.map(function (c, i) {
      return '<div class="edit-card">' +
        '<div class="ec-head"><span>القسم ' + (i + 1) + '</span>' +
          '<button class="btn small danger-ghost" type="button" data-act="del-category" data-i="' + i + '">حذف</button></div>' +
        '<div class="fld-row">' +
          fld('المعرّف (بالإنجليزية بدون مسافات)', 'categories.' + i + '.id', { dir: 'ltr', ph: 'hookahs' }) +
          fld('الاسم المختصر', 'categories.' + i + '.label', { ph: 'الأراكيل' }) +
        '</div>' +
        fld('الاسم الكامل', 'categories.' + i + '.full', { ph: 'أراكيل كاملة' }) +
        fld('الأيقونة', 'categories.' + i + '.icon', { type: 'select', options: iconOptions() }) +
        imgFld('صورة القسم (اختياري)', 'categories.' + i + '.image') +
      '</div>';
    }).join('');
    if (!DATA.categories.length) html += '<div class="empty-box">لا توجد أقسام بعد.</div>';
    el('panel').innerHTML = html;
  }

  /* ---------- COUPONS TAB ---------- */
  function renderCouponsTab() {
    var html = '<div class="toolbar"><button class="btn primary" type="button" data-act="add-coupon">+ إضافة كوبون</button>' +
      '<span class="count">' + DATA.coupons.length + ' كوبون</span></div>';
    html += DATA.coupons.map(function (c, i) {
      return '<div class="sec-box">' +
        '<div class="ec-head"><span>الكوبون ' + (i + 1) + '</span>' +
          '<button class="btn small danger-ghost" type="button" data-act="del-coupon" data-i="' + i + '">حذف</button></div>' +
        '<div class="fld-row">' +
          fld('رمز الكوبون', 'coupons.' + i + '.code', { dir: 'ltr', ph: 'ARKILA10' }) +
          fld('نسبة الخصم %', 'coupons.' + i + '.percent', { type: 'number' }) +
        '</div>' +
        '<label class="check-row"><input type="checkbox" data-path="coupons.' + i + '.active"' + (c.active === false ? '' : ' checked') + ' /><span>الكوبون مفعّل</span></label>' +
      '</div>';
    }).join('');
    if (!DATA.coupons.length) html += '<div class="empty-box">لا توجد كوبونات — أضف كوبوناً.</div>';
    el('panel').innerHTML = html;
  }

  /* ---------- SETTINGS TAB ---------- */
  function renderSettingsTab() {
    var s = DATA.settings;
    function sfield(label, key, opts) { return fld(label, 'settings.' + key, opts || {}); }
    el('panel').innerHTML =
      '<div class="sec-box">' +
        '<h3>معلومات المتجر</h3>' +
        '<div class="fld-row">' +
          sfield('اسم المتجر', 'store_name') +
          sfield('العملة', 'currency', { ph: 'د.ع' }) +
        '</div>' +
        '<div class="fld-row">' +
          sfield('رسوم التوصيل', 'delivery_fee', { type: 'number' }) +
          sfield('حد التوصيل المجاني', 'free_delivery_min', { type: 'number' }) +
        '</div>' +
        sfield('مناطق التوصيل', 'delivery_zones') +
        sfield('مدة التوصيل', 'delivery_eta') +
        sfield('أوقات العمل', 'working_hours') +
        '<div class="fld-row">' +
          sfield('رقم واتساب للعرض', 'whatsapp_phone_display', { dir: 'ltr', ph: '+9647XXXXXXXXX' }) +
          sfield('حساب إنستغرام', 'instagram_handle', { dir: 'ltr', ph: 'store_handle' }) +
        '</div>' +
        sfield('سياسة الاستبدال', 'return_policy', { type: 'textarea' }) +
        sfield('ملاحظة العمر', 'age_requirement_note', { type: 'textarea' }) +
      '</div>' +
      '<div class="sec-box">' +
        '<h3>نقاط الولاء</h3>' +
        '<div class="fld-row">' +
          sfield('هدف نقاط الولاء', 'points_goal', { type: 'number' }) +
          sfield('نقاط لكل 1000 د.ع', 'points_per_1000', { type: 'number' }) +
        '</div>' +
        sfield('تفعيل قسم النكهات (اختياري)', 'enable_optional_flavors_category', { type: 'select', options: [{ v: 'FALSE', l: 'معطّل' }, { v: 'TRUE', l: 'مفعّل' }] }) +
      '</div>' +
      '<div class="sec-box">' +
        '<h3>تطبيق الإدارة للأندرويد</h3>' +
        '<p class="hint">ثبّت لوحة التحكم كتطبيق مستقل على جوالك.</p>' +
        '<a class="btn ghost block" href="downloads/dar-arkila-admin.apk" download style="text-decoration:none">تحميل تطبيق الإدارة (APK)</a>' +
      '</div>' +
      '<div class="sec-box pwd-box">' +
        '<h3>الحساب وكلمة المرور</h3>' +
        '<p class="hint">البريد: <b dir="ltr">' + ADMIN_EMAIL + '</b></p>' +
        '<form id="pwdForm" novalidate>' +
          '<label class="fld"><span>كلمة المرور الجديدة</span><input id="pwdNew" type="password" dir="ltr" autocomplete="new-password" placeholder="8 أحرف على الأقل" /></label>' +
          '<label class="fld"><span>تأكيد كلمة المرور</span><input id="pwdConfirm" type="password" dir="ltr" autocomplete="new-password" /></label>' +
          '<div class="form-error" id="pwdError"></div>' +
          '<button class="btn ghost" type="submit" id="pwdBtn">تغيير كلمة المرور</button>' +
        '</form>' +
      '</div>';
    var pwdForm = el('pwdForm');
    if (pwdForm) pwdForm.addEventListener('submit', changePassword);
  }

  async function changePassword(e) {
    e.preventDefault();
    var err = el('pwdError'); err.classList.remove('show');
    var p1 = val('pwdNew'), p2 = val('pwdConfirm');
    if (p1.length < 8) { err.textContent = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'; err.classList.add('show'); return; }
    if (p1 !== p2) { err.textContent = 'كلمتا المرور غير متطابقتين.'; err.classList.add('show'); return; }
    var btn = el('pwdBtn'); btn.disabled = true; btn.textContent = 'جارٍ التغيير...';
    try {
      var res = await sb.auth.updateUser({ password: p1 });
      if (res.error) throw res.error;
      el('pwdNew').value = ''; el('pwdConfirm').value = '';
      toast('تم تغيير كلمة المرور بنجاح');
    } catch (err2) {
      err.textContent = 'تعذّر تغيير كلمة المرور: ' + (err2 && err2.message ? err2.message : '');
      err.classList.add('show');
    } finally {
      btn.disabled = false; btn.textContent = 'تغيير كلمة المرور';
    }
  }

  /* ---------- ORDERS TAB ---------- */
  async function loadOrders() {
    try {
      var res = await sb.from('store_orders').select('*').order('created_at', { ascending: false }).limit(200);
      if (res.error) throw res.error;
      ORDERS = res.data || [];
    } catch (err) {
      ORDERS = [];
      toast('تعذّر تحميل الطلبات: ' + (err && err.message ? err.message : ''), true);
    }
  }

  function renderOrdersTab() {
    var html = '<div class="toolbar"><button class="btn ghost small" type="button" data-act="refresh-orders">تحديث الطلبات</button>' +
      '<span class="count">' + ORDERS.length + ' طلب</span></div>';
    if (!ORDERS.length) {
      html += '<div class="empty-box">لا توجد طلبات بعد — ستظهر هنا فور إرسال العملاء لطلباتهم من المتجر.</div>';
    } else {
      html += ORDERS.map(function (o) {
        var items = Array.isArray(o.items) ? o.items : [];
        var itemsHtml = items.map(function (it) {
          return '<div><span>' + esc(it.qty) + ' × ' + esc(it.name || it.sku || '') + '</span><b>' + fmtMoney(Number(it.unit_price || 0) * Number(it.qty || 1)) + '</b></div>';
        }).join('');
        var opts = ORDER_STATUS.map(function (s) {
          return '<option value="' + s.v + '"' + (s.v === o.status ? ' selected' : '') + '>' + esc(s.l) + '</option>';
        }).join('');
        var dt = '';
        try { dt = new Date(o.created_at).toLocaleString('ar-IQ'); } catch (e) { dt = String(o.created_at || ''); }
        return '<div class="order-card">' +
          '<div class="order-top"><b>طلب #' + esc(o.order_number) + '</b><span class="order-date">' + esc(dt) + '</span></div>' +
          '<div class="order-meta">' + esc(o.customer_name) + ' · <span dir="ltr">' + esc(o.phone) + '</span><br>' +
            esc([o.city, o.address].filter(Boolean).join(' — ')) + (o.notes ? '<br>ملاحظات: ' + esc(o.notes) : '') + '</div>' +
          '<div class="order-items">' + (itemsHtml || '<div><span>لا عناصر</span><b></b></div>') +
            (o.coupon ? '<div><span>الكوبون</span><b>' + esc(o.coupon) + '</b></div>' : '') +
            (Number(o.discount) > 0 ? '<div><span>الخصم</span><b>- ' + fmtMoney(o.discount) + '</b></div>' : '') +
            '<div><span>التوصيل</span><b>' + (Number(o.delivery_fee) === 0 ? 'مجاناً' : fmtMoney(o.delivery_fee)) + '</b></div>' +
          '</div>' +
          '<div class="order-bottom">' +
            '<b>الإجمالي: ' + fmtMoney(o.total_amount) + ' ' + esc(o.currency || 'د.ع') + '</b>' +
            '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
              '<select class="order-status" data-order-id="' + esc(o.id) + '">' + opts + '</select>' +
              '<button class="row-actions" type="button" data-act="del-order" data-id="' + esc(o.id) + '" style="border:1px solid rgba(239,68,68,.35);background:rgba(239,68,68,.1);color:#ff8a8a;padding:7px 10px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer">حذف</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    el('panel').innerHTML = html;
  }

  async function updateOrderStatus(id, status) {
    var res = await sb.from('store_orders').update({ status: status }).eq('id', id);
    if (res.error) { toast('فشل تحديث الحالة: ' + res.error.message, true); return; }
    ORDERS.forEach(function (o) { if (String(o.id) === String(id)) o.status = status; });
    toast('تم تحديث حالة الطلب');
  }

  async function deleteOrder(id) {
    if (!window.confirm('حذف هذا الطلب نهائياً؟')) return;
    var res = await sb.from('store_orders').delete().eq('id', id);
    if (res.error) { toast('فشل حذف الطلب: ' + res.error.message, true); return; }
    ORDERS = ORDERS.filter(function (o) { return String(o.id) !== String(id); });
    toast('تم حذف الطلب');
    renderOrdersTab();
  }

  /* ---------- save current tab ---------- */
  async function saveCurrent() {
    var btn = document.querySelector('[data-act="save-current"]');
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ...'; }
    var ok = false;
    if (TAB === 'home' || TAB === 'productsPage') ok = await saveKey('content', DATA.content, 'تم حفظ محتوى الصفحة');
    else if (TAB === 'categories') {
      var catById = {};
      DATA.categories.forEach(function (c) { if (c && c.id) catById[String(c.id)] = c; });
      DATA.content.product_tiles = (DATA.content.product_tiles || []).filter(function (t) {
        if (!t || !t.cat) return false;
        return t.cat === 'all' || t.cat === 'offers' || t.cat === 'supplies' || t.cat === 'quick' || !!catById[t.cat];
      });
      DATA.content.product_tiles.forEach(function (t) {
        var c = catById[t.cat];
        if (c) { if (c.label) t.label = c.label; if (c.icon) t.icon = c.icon; }
      });
      ok = await saveKey('categories', DATA.categories, 'تم حفظ الأقسام');
      if (ok) ok = await saveKey('content', DATA.content, 'تم حفظ الأقسام');
    }
    else if (TAB === 'coupons') ok = await saveKey('coupons', DATA.coupons, 'تم حفظ الكوبونات');
    else if (TAB === 'settings') ok = await saveKey('settings', DATA.settings, 'تم حفظ الإعدادات');
    if (btn && document.body.contains(btn)) {
      btn.disabled = false;
      var labels = { home: 'حفظ تغييرات الصفحة الرئيسية', productsPage: 'حفظ تغييرات صفحة المنتجات', categories: 'حفظ الأقسام', coupons: 'حفظ الكوبونات', settings: 'حفظ الإعدادات' };
      btn.textContent = labels[TAB] || 'حفظ';
    }
    return ok;
  }

  function closeModal() {
    el('modal').classList.remove('open');
    el('modalContent').innerHTML = '';
    MODAL_MODE = null;
  }

  /* ---------- events ---------- */
  function bindEvents() {
    el('loginForm').addEventListener('submit', doLogin);

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.path) {
        setPath(t.dataset.path, t.type === 'checkbox' ? t.checked : t.value);
        updatePreview(t.dataset.path);
      }
    });

    document.addEventListener('change', async function (e) {
      var t = e.target;
      if (!t || !t.dataset) return;

      if (t.dataset.orderId) {
        await updateOrderStatus(t.dataset.orderId, t.value);
        return;
      }
      if (t.dataset.path) {
        setPath(t.dataset.path, t.type === 'checkbox' ? t.checked : t.value);
        updatePreview(t.dataset.path);
      }
      if (t.dataset.upload) {
        var file = t.files && t.files[0];
        if (!file) return;
        var path = t.dataset.upload;
        var lbl = t.closest('.upload-btn');
        if (lbl) lbl.classList.add('busy');
        try {
          var url = await uploadImage(file, 'site');
          setPath(path, url);
          updatePreview(path);
          syncPathInputs(path, url);
          toast('تم رفع الصورة بنجاح');
        } catch (err) {
          toast('فشل رفع الصورة: ' + (err && err.message ? err.message : ''), true);
        } finally {
          if (lbl) lbl.classList.remove('busy');
          t.value = '';
        }
      }
    });

    document.addEventListener('click', async function (e) {
      if (e.target === el('modal')) { closeModal(); return; }
      var t = e.target && e.target.closest ? e.target.closest('[data-act],[data-tab]') : null;
      if (!t) return;
      if (t.dataset.tab) { switchTab(t.dataset.tab); return; }
      var act = t.dataset.act;
      var i = parseInt(t.dataset.i, 10);

      switch (act) {
        case 'logout': await doLogout(); break;
        case 'save-current': await saveCurrent(); break;
        case 'close-modal': closeModal(); break;

        case 'add-product': openProductModal('new'); break;
        case 'edit-product': openProductModal(i); break;
        case 'toggle-product': await toggleProduct(i); break;
        case 'del-product': await deleteProduct(i); break;

        case 'add-hero':
          DATA.content.home_hero.push({ sku: (DATA.products[0] && DATA.products[0].sku) || '', badge: 'عرض خاص', title: '', sub: '', bg: 'assets/hero-home.jpg' });
          renderTab(); break;
        case 'del-hero':
          if (!window.confirm('حذف هذه الشريحة؟')) break;
          DATA.content.home_hero.splice(i, 1); renderTab(); break;

        case 'add-home-tile':
          DATA.content.home_tiles.push({ label: 'قسم جديد', cat: 'all', cls: 'tile-purple', icon: 'box' });
          renderTab(); break;
        case 'del-home-tile':
          if (!window.confirm('حذف هذا الزر؟')) break;
          DATA.content.home_tiles.splice(i, 1); renderTab(); break;

        case 'add-prod-banner':
          DATA.content.product_banners.push({ badge: '', title: '', sub: '', cat: 'hookahs', bg: 'assets/banner-hookahs.jpg' });
          renderTab(); break;
        case 'del-prod-banner':
          if (!window.confirm('حذف هذا البانر؟')) break;
          DATA.content.product_banners.splice(i, 1); renderTab(); break;

        case 'add-prod-tile': {
          var palette = COLORS.map(function (c) { return c.v; });
          DATA.content.product_tiles = DATA.content.product_tiles || [];
          DATA.content.product_tiles.push({ label: 'قسم جديد', cat: 'all', cls: palette[DATA.content.product_tiles.length % palette.length], icon: 'box' });
          renderTab(); break;
        }
        case 'add-all-cat-tiles': {
          var pal2 = COLORS.map(function (c) { return c.v; });
          DATA.content.product_tiles = DATA.content.product_tiles || [];
          var added = 0;
          DATA.categories.forEach(function (c) {
            if (!c || !c.id) return;
            if (DATA.content.product_tiles.some(function (t) { return t.cat === c.id; })) return;
            DATA.content.product_tiles.push({ label: c.label || c.full || c.id, cat: c.id, cls: pal2[DATA.content.product_tiles.length % pal2.length], icon: c.icon || 'box' });
            added++;
          });
          renderTab();
          if (!added) toast('كل الأقسام مضافة كأزرار بالفعل');
          break;
        }
        case 'del-prod-tile':
          if (!window.confirm('حذف هذا الزر؟')) break;
          DATA.content.product_tiles.splice(i, 1); renderTab(); break;

        case 'add-category': {
          var newCatId = 'cat' + Date.now().toString(36);
          DATA.categories.push({ id: newCatId, label: 'قسم جديد', full: 'قسم جديد', icon: 'box', image: '' });
          DATA.content.product_tiles = DATA.content.product_tiles || [];
          var pal3 = COLORS.map(function (c) { return c.v; });
          if (!DATA.content.product_tiles.some(function (t) { return t.cat === newCatId; })) {
            DATA.content.product_tiles.push({ label: 'قسم جديد', cat: newCatId, cls: pal3[DATA.content.product_tiles.length % pal3.length], icon: 'box' });
          }
          renderTab(); break;
        }
        case 'del-category': {
          if (!window.confirm('حذف هذا القسم؟ سيُحذف زرّه من صفحة المنتجات أيضاً، وتبقى المنتجات المرتبطة به بدون تصنيف.')) break;
          var delCatId = DATA.categories[i] && DATA.categories[i].id;
          DATA.categories.splice(i, 1);
          DATA.content.product_tiles = (DATA.content.product_tiles || []).filter(function (t) { return t.cat !== delCatId; });
          renderTab(); break;
        }

        case 'add-coupon':
          DATA.coupons.push({ code: 'NEW' + (10 + DATA.coupons.length), percent: 10, active: true });
          renderTab(); break;
        case 'del-coupon':
          if (!window.confirm('حذف هذا الكوبون؟')) break;
          DATA.coupons.splice(i, 1); renderTab(); break;

        case 'refresh-orders':
          el('panel').innerHTML = '<div class="loading">جارٍ تحميل الطلبات...</div>';
          await loadOrders(); renderOrdersTab(); break;
        case 'del-order':
          await deleteOrder(t.dataset.id); break;
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
