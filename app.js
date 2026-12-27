/* ==========================================================================
   دار الأركيلة — تطبيق المتجر (Vanilla JS)
   - وضع المعاينة (Demo): بيانات Products.csv و Settings.csv المحلية + طلبات تجريبية
   - الوضع الحي (Live): GET {base}/webhook/products + GET {base}/webhook/settings
                        POST {base}/webhook/website-order
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /*  ثوابت عامة                                                        */
  /* ------------------------------------------------------------------ */
  var CFG = window.STORE_CONFIG || {};
  var LS_KEY = 'dar_arkila_store_v1';
  var LS_N8N = 'dar_arkila_n8n_base';
  var installPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installPrompt = e;
  });
  var FREE_DELIVERY_MIN = 100000; // توصيل مجاني للطلبات فوق هذا المبلغ
  var POINTS_PER_1000 = 1;        // نقطة ولاء لكل 1000 د.ع
  var POINTS_GOAL = 500;          // هدف نقاط الولاء لاستبدال المكافأة
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var CATS = {
    hookahs:     { label: 'الأراكيل',       full: 'أراكيل كاملة',       icon: 'hookah' },
    bowls:       { label: 'الرؤوس',         full: 'رؤوس وأفواه',        icon: 'bowl' },
    hoses:       { label: 'البرابيش',       full: 'بربيش وخراطيم',      icon: 'hose' },
    charcoal:    { label: 'الفحم',          full: 'فحم',                icon: 'coal' },
    molasses:    { label: 'المعسل',         full: 'معسل الشيشة',        icon: 'leaf' },
    flavors:     { label: 'النكهات',        full: 'نكهات المعسل',       icon: 'bottle' },
    hmd_foil:    { label: 'منظمات الحرارة', full: 'منظمات حرارة وفويل', icon: 'heat' },
    bases_glass: { label: 'الزجاجات',       full: 'زجاجات بديلة',       icon: 'bottle' },
    accessories: { label: 'الإكسسوارات',    full: 'إكسسوارات',          icon: 'tools' },
    cleaning:    { label: 'التنظيف',        full: 'تنظيف',              icon: 'brush' },
    bags:        { label: 'الشنط',          full: 'شنط وحمل',           icon: 'bag' }
  };

  var SORT_LABELS = {
    popular: 'الأكثر مبيعاً',
    cheap: 'السعر: الأقل أولاً',
    expensive: 'السعر: الأعلى أولاً',
    name: 'الاسم (أ - ي)'
  };

  var STATUS = {
    placed:    { label: 'تم استلام الطلب',  sub: 'سيتم تجهيز طلبك خلال دقائق', step: 0, active: true },
    preparing: { label: 'جاري تجهيز الطلب', sub: 'سيتم التحديث خلال دقائق',     step: 1, active: true },
    on_way:    { label: 'الطلب في الطريق',  sub: 'المندوب في طريقه إليك الآن',  step: 2, active: true },
    delivered: { label: 'تم التوصيل',       sub: '',                           step: 3, active: false },
    cancelled: { label: 'تم إلغاء الطلب',   sub: '',                           step: -1, active: false }
  };
  var STEP_LABELS = ['تم الطلب', 'جاري التجهيز', 'في الطريق', 'تم التوصيل'];

  var DEMO_SETTINGS = {
    store_name: 'دار الأركيلة',
    currency: 'د.ع',
    delivery_fee: '5000',
    delivery_zones: 'بغداد وجميع المحافظات',
    delivery_eta: '24 إلى 48 ساعة داخل بغداد و2 إلى 4 أيام للمحافظات',
    working_hours: 'يومياً من 11:00 صباحاً حتى 12:00 منتصف الليل',
    return_policy: 'الاستبدال متاح خلال 48 ساعة للمنتجات غير المستخدمة فقط وبحالتها الأصلية، والزجاجيات تفحص عند الاستلام.',
    age_requirement_note: 'البيع مخصص للبالغين (18+) فقط وفق الأنظمة المحلية.',
    whatsapp_phone_display: '+9647700000000',
    instagram_handle: 'your_store_handle',
    enable_optional_flavors_category: 'FALSE',
    free_delivery_min: '100000',
    points_goal: '500',
    points_per_1000: '1'
  };

  var DEFAULT_IMGS = {
    'HK-001': 'assets/p-hookah-1.jpg',
    'HK-002': 'assets/p-hookah-2.jpg',
    'BW-001': 'assets/p-bowl-1.jpg',
    'BW-002': 'assets/p-bowl-2.jpg',
    'HS-001': 'assets/p-hose.jpg',
    'CH-001': 'assets/p-charcoal.jpg',
    'HM-001': 'assets/p-hmd.jpg',
    'GL-001': 'assets/p-base.jpg',
    'AC-001': 'assets/p-accessories.jpg',
    'CL-001': 'assets/p-cleaning.jpg',
    'BG-001': 'assets/p-bag.jpg'
  };
  var CAT_IMG = {
    hookahs: 'assets/p-hookah-1.jpg', bowls: 'assets/p-bowl-1.jpg', hoses: 'assets/p-hose.jpg',
    charcoal: 'assets/p-charcoal.jpg', molasses: 'assets/promo-upsell.jpg', flavors: 'assets/banner-summer.jpg',
    hmd_foil: 'assets/p-hmd.jpg', bases_glass: 'assets/p-base.jpg',
    accessories: 'assets/p-accessories.jpg', cleaning: 'assets/p-cleaning.jpg', bags: 'assets/p-bag.jpg'
  };

  var CONTENT = {
    home_latest_title: 'أحدث المنتجات',
    home_promo: { title: 'تشكيلة نكهات الصيف', sub: 'تجربة منعشة في كل نفس', image: 'assets/banner-summer.jpg', cat: 'offers', cta: 'تسوق الآن' },
    products_title: 'المنتجات',
    products_sub: 'كل ما تحتاجه لعالم الأراكيل في مكان واحد',
    products_promo: { title: 'فحم عالي الجودة', sub: 'اشتعال أطول ونكهة أنقى', image: 'assets/banner-coals.jpg', cat: 'charcoal', cta: 'تسوق الآن' },
    hookahs_section_title: 'أراكيل مميزة',
    supplies_section_title: 'مستلزمات مختارة',
    cart_image: 'assets/account-hookah.jpg',
    profile_image: 'assets/account-hookah.jpg',
    loyalty_image: 'assets/loyalty-coins.jpg',
    loyalty_title: 'نقاط الولاء',
    loyalty_sub: 'اجمع النقاط واحصل على مكافآت رائعة'
  };

  var DEMO_PRODUCTS = [
    {
      sku: 'HK-001', name: 'أركيلة موشن ستانلس ستيل كلاسيك', category: 'hookahs', brand: 'RoyalSteel',
      description: 'أركيلة متكاملة من ستانلس ستيل 304 مقاوم للصدأ مع نظام تبخير ناعم ومخرج هواء مخفي، تشمل الزجاجة والصحن والبربيش.',
      material: 'ستانلس ستيل 304 + زجاج كريستال', size_or_specs: 'ارتفاع 54 سم | وصلة رأس قياسية | صمام نفخ 360°',
      compatibility: 'متوافقة مع جميع الرؤوس القياسية وزجاجات عنق 45 مم',
      price: 115000, discount_price: 98000, stock: 12, image_url: 'assets/p-hookah-1.jpg'
    },
    {
      sku: 'HK-002', name: 'أركيلة كمباكت للسفر مع شنطة مبطنة', category: 'hookahs', brand: 'NomadSmoke',
      description: 'أركيلة صغيرة عملية للسفر والرحلات، سهلة الفك والتركيب بالكامل مع صوت سحب هادئ وشنطة مقاومة للصدمات.',
      material: 'ألمنيوم مؤكسد + أكريليك مقوى', size_or_specs: 'ارتفاع 32 سم | وزن 1.1 كجم | مع كاتم صوت',
      compatibility: 'تتوافق مع الرؤوس القياسية ومنظمات الحرارة HMD',
      price: 65000, discount_price: null, stock: 18, image_url: 'assets/p-hookah-2.jpg'
    },
    {
      sku: 'BW-001', name: 'رأس فخار فانل إسباني أصلي', category: 'bowls', brand: 'ClayCraft',
      description: 'رأس فانل (Phunnel) يحافظ على السوائل ويمنع انسداد المجرى مع توزيع حراري متوازن لجلسة أطول.',
      material: 'فخار أبيض مزجج', size_or_specs: 'سعة 15-18 جم | قطر الحافة 74 مم | ارتفاع 10.5 سم',
      compatibility: 'مناسب لمنظمات الحرارة (HMD/كلاود) قطر 75 مم والفويل',
      price: 18000, discount_price: 15000, stock: 30, image_url: 'assets/p-bowl-1.jpg'
    },
    {
      sku: 'BW-002', name: 'رأس سيليكون بفتحات جانبية ضد الكسر', category: 'bowls', brand: 'FlexBowl',
      description: 'رأس سيليكون غذائي مقاوم للحرارة العالية وغير قابل للكسر، مثالي للاستخدام اليومي والسفر.',
      material: 'سيليكون غذائي مقاوم للحرارة', size_or_specs: 'سعة 16-20 جم | قطر 78 مم | مع جلدة مدمجة',
      compatibility: 'يتوافق مع معظم منظمات الحرارة القياسية ويركب مباشرة بدون جلدة',
      price: 12000, discount_price: null, stock: 25, image_url: 'assets/p-bowl-2.jpg'
    },
    {
      sku: 'HS-001', name: 'بربيش سيليكون سوفت تاتش مع مبسم ألمنيوم', category: 'hoses', brand: 'SmoothDraw',
      description: 'بربيش سيليكون ناعم غير قابل للالتواء ولا يحتفظ بالروائح، قابل للغسل بالكامل مع مبسم ألمنيوم فاخر.',
      material: 'سيليكون غذائي + ألمنيوم مؤكسد', size_or_specs: 'طول الخرطوم 150 سم | مبسم 32 سم | مضاد للانبعاج',
      compatibility: 'متوافق مع مخارج البربيش القياسية 14.5-18 مم',
      price: 16000, discount_price: 13500, stock: 40, image_url: 'assets/p-hose.jpg'
    },
    {
      sku: 'CH-001', name: 'فحم جوز الهند الطبيعي مكعبات 1 كجم', category: 'charcoal', brand: 'CocoPure',
      description: 'فحم طبيعي 100% من قشور جوز الهند بدون رائحة أو شرارة، رماد أقل من 2% وحرارة ثابتة لمدة 75 دقيقة.',
      material: 'قشور جوز الهند الطبيعية', size_or_specs: 'مكعبات 26×26×26 مم | العبوة 1 كجم (64 قطعة)',
      compatibility: 'مناسب للفويل ومنظمات الحرارة HMD',
      price: 9000, discount_price: null, stock: 55, image_url: 'assets/p-charcoal.jpg'
    },
    {
      sku: 'HM-001', name: 'منظم حرارة HMD ألمنيوم فاخر (كلاود)', category: 'hmd_foil', brand: 'AeroHeat',
      description: 'منظم حرارة بفتحات تهوية قابلة للتدوير للتحكم الدقيق بالحرارة وتقليل الحرق مع استهلاك فحم أقل.',
      material: 'ألمنيوم طيران مصبوب', size_or_specs: 'قطر القاعدة 75 مم | يتسع حتى 3 مكعبات فحم',
      compatibility: 'يتوافق مع رؤوس الفانل والكلاسيك بقطر حافة 72-78 مم',
      price: 19000, discount_price: 16500, stock: 22, image_url: 'assets/p-hmd.jpg'
    },
    {
      sku: 'GL-001', name: 'زجاجة قاعدة بديلة كريستال شفافة مضلعة', category: 'bases_glass', brand: 'RoyalSteel',
      description: 'زجاجة بديلة سميكة وثابتة بقاع عريض يمنع الانقلاب، بتصميم مضلع أنيق يسهل تنظيفه.',
      material: 'زجاج كريستال سميك 6 مم', size_or_specs: 'ارتفاع 26 سم | قطر العنق الداخلي 45 مم | قاعدة 20 سم',
      compatibility: 'متوافقة مع الأراكيل المتوسطة والكبيرة بفتحة عنق 45 مم بنظام الجلدة (Grommet)',
      price: 28000, discount_price: null, stock: 0, image_url: 'assets/p-base.jpg'
    },
    {
      sku: 'AC-001', name: 'ملقط فحم ستانلس ستيل احترافي مع مثقاب فويل', category: 'accessories', brand: 'CraftTools',
      description: 'ملقط فحم طويل متين مع طرف مسنّن لثبات الإمساك ومثقاب فويل مدمج في المقبض.',
      material: 'ستانلس ستيل مصقول', size_or_specs: 'طول 22 سم | سماكة 2.5 مم',
      compatibility: 'مناسب لجميع أنواع الفحم المكعب والمسطح',
      price: 7500, discount_price: null, stock: 48, image_url: 'assets/p-accessories.jpg'
    },
    {
      sku: 'CL-001', name: 'طقم فرش تنظيف أركيلة وزجاجة (قطعتان)', category: 'cleaning', brand: 'PurePipe',
      description: 'فرشاة طويلة مرنة لتنظيف عمود الأركيلة وفرشاة عريضة مخصصة لقاع الزجاجة لإزالة الرواسب بسهولة.',
      material: 'ألياف نايلون ناعمة + مقبض سلكي مغلف', size_or_specs: 'طول فرشاة العمود 60 سم | فرشاة الزجاجة 40 سم',
      compatibility: 'متوافق مع معظم الأعمدة والزجاجات بقطر عنق 35 مم فأكثر',
      price: 8500, discount_price: null, stock: 35, image_url: 'assets/p-cleaning.jpg'
    },
    {
      sku: 'BG-001', name: 'شنطة حمل أركيلة مبطنة مقاومة للماء', category: 'bags', brand: 'NomadSmoke',
      description: 'شنطة أنيقة مقسمة من الداخل بجيوب لحفظ العمود والزجاجة والرأس والبربيش والفحم بأمان أثناء التنقل.',
      material: 'قماش أكسفورد مقاوم للماء + بطانة فوم', size_or_specs: 'أبعاد 38×26×22 سم | حزام كتف قابل للتعديل',
      compatibility: 'تناسب الأراكيل الصغيرة والمتوسطة حتى ارتفاع فك 34 سم',
      price: 32000, discount_price: 27500, stock: 14, image_url: 'assets/p-bag.jpg'
    }
  ];

  /* ------------------------------------------------------------------ */
  /*  الأيقونات (SVG مضمّنة)                                            */
  /* ------------------------------------------------------------------ */
  var ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="17.5" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1l1.6-6.8H6.2"/>',
    bag: '<path d="M5 8.5h14l-1 11.5H6L5 8.5Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
    bag2: '<path d="M5.5 8h13l1 11.2a1.3 1.3 0 0 1-1.3 1.3H5.8a1.3 1.3 0 0 1-1.3-1.3L5.5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.9-3.7 3.8-5.8 7.5-5.8s6.6 2.1 7.5 5.8"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l.9 12.2A1.5 1.5 0 0 0 8.9 20.6h6.2a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/><path d="M10 11v5.5M14 11v5.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    heart: '<path d="M12 20.3s-7.8-4.6-7.8-10.2A4.6 4.6 0 0 1 12 7.1a4.6 4.6 0 0 1 7.8 3c0 5.6-7.8 10.2-7.8 10.2Z"/>',
    star: '<path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    truck: '<path d="M15 17V5.5a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1V16a1 1 0 0 0 1 1h2"/><path d="M15 9h3.5l3 4v4a1 1 0 0 1-1 1h-1.2"/><circle cx="7.5" cy="17.5" r="2.3"/><circle cx="17.5" cy="17.5" r="2.3"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2.2 2.2L15.3 10"/>',
    ticket: '<path d="M3.5 9.5V8a1.5 1.5 0 0 1 1.5-1.5h14A1.5 1.5 0 0 1 20.5 8v1.5a2.5 2.5 0 0 0 0 5V16a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16v-1.5a2.5 2.5 0 0 0 0-5Z"/><path d="M14 7.5v1.8M14 11.1v1.8M14 14.7v1.8"/>',
    receipt: '<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V4.5a1 1 0 0 1 1-1Z"/><path d="M9 8.5h6M9 12.5h6"/>',
    edit: '<path d="M4 20h4L19.2 8.8a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    pin: '<path d="M12 21s7-5.8 7-11.2A7 7 0 0 0 5 9.8C5 15.2 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.6"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.8"/><path d="M2.5 9.5h19M6.5 15h4"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 3.5L20 15"/><path d="M20 20v-5h-5"/>',
    bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8Z"/>',
    box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z"/><path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9"/>',
    flame: '<path d="M12 3c.6 2.8 2.4 4.4 4 6.2 1.7 1.9 2.3 3.4 2.3 5.2a6.3 6.3 0 1 1-12.6 0c0-1.5.6-2.8 1.6-4 .3 1.2 1 1.9 1.9 2.1-.2-3.4 1-6.3 2.8-9.5Z"/>',
    hookah: '<path d="M12 21v-3.8"/><path d="M9.2 21h5.6"/><path d="M12 17.2c-2.3 0-3.9-1.6-3.9-3.6 0-1.9 1.6-3.3 3.9-3.3s3.9 1.4 3.9 3.3c0 2-1.6 3.6-3.9 3.6Z"/><path d="M12 10.3V5.8"/><path d="M9.8 5.8h4.4l-.7-2.3h-3l-.7 2.3Z"/><path d="M7.8 3.5h8.4"/><path d="M15.9 14.2c2.2-.5 4 .7 4 2.7 0 1.4-.9 2.3-2.1 2.3"/>',
    leaf: '<path d="M20 4C11 4 5 8.5 5 15.5c0 1.6.5 3 1.3 4C9 13 13 10.2 18 9c-4.3 2.6-7.2 6-8.8 10.5"/>',
    coal: '<path d="M12 3c.6 2.8 2.4 4.4 4 6.2 1.7 1.9 2.3 3.4 2.3 5.2a6.3 6.3 0 1 1-12.6 0c0-1.5.6-2.8 1.6-4 .3 1.2 1 1.9 1.9 2.1-.2-3.4 1-6.3 2.8-9.5Z"/><path d="M12 17.5c-1.2 0-2.1-.9-2.1-2 0-1 .6-1.7 1.5-2.3.1.8.5 1.4 1 1.9.3.3.5.6.5 1 0 .8-.4 1.4-.9 1.4Z"/>',
    bottle: '<path d="M10 2.8h4"/><path d="M10.5 2.8v3l-2 3v10.9a1.5 1.5 0 0 0 1.5 1.5h4a1.5 1.5 0 0 0 1.5-1.5V8.8l-2-3v-3"/>',
    heat: '<rect x="4" y="9.5" width="16" height="8.5" rx="2.5"/><path d="M8 9.5V6.8M12 9.5V6M16 9.5V6.8"/><path d="M8 13.8h8"/>',
    bowl: '<path d="M4 9h16c0 4.2-2.4 7-6 7h-4c-3.6 0-6-2.8-6-7Z"/><path d="M9 16v2.5M15 16v2.5M7 19.5h10"/>',
    hose: '<path d="M5.5 4v7a5 5 0 0 0 5 5H12"/><path d="M12 16h4.5a2 2 0 0 1 0 4h-1.5"/><rect x="3.8" y="2.5" width="3.4" height="3.2" rx="1"/>',
    tools: '<path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L3.5 17.5l3 3 5.8-5.8a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.1-.5-.5-2.1 2-2.3Z"/>',
    brush: '<path d="M16 3.5 20.5 8 10 18.5l-4.5-4.5L16 3.5Z"/><path d="M5.5 14 3 19l2 2 5-2.5"/>',
    duffel: '<rect x="3.5" y="7" width="17" height="12" rx="3.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3.5 12.5h17"/>',
    coins: '<ellipse cx="12" cy="6.5" rx="7" ry="3"/><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/><path d="M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><rect x="5" y="12" width="14" height="8.5" rx="1"/><path d="M12 8v12.5M12 8c-1.5-3.5-5.5-3.5-5.5-1S10.5 8 12 8Zm0 0c1.5-3.5 5.5-3.5 5.5-1S13.5 8 12 8Z"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    filter: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0l-8.3-8.3Z"/><circle cx="8" cy="8" r="1.4"/>',
    sort: '<path d="M8 4v16M8 20l-3.5-3.5M8 20l3.5-3.5M16 20V4M16 4l-3.5 3.5M16 4l3.5 3.5"/>',
    whatsapp: '<path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Zm5.4 13.4c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.6-.1l2 .9c.2.1.4.2.5.3 0 .2 0 .8-.2 1.4Z"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/>',
    crown: '<path d="M3.5 8.5 8 12l4-6.5 4 6.5 4.5-3.5-1.7 9.5H5.2L3.5 8.5Z"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16.2 9.5"/>'
  };
  var FILLED_ICONS = { star: true, whatsapp: true };

  function ic(name, cls) {
    var inner = ICON_PATHS[name] || '';
    var attrs = FILLED_ICONS[name]
      ? 'fill="currentColor" stroke="none"'
      : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" ' + attrs + ' aria-hidden="true">' + inner + '</svg>';
  }

  /* ------------------------------------------------------------------ */
  /*  أدوات مساعدة                                                      */
  /* ------------------------------------------------------------------ */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tileImage(t) {
    var own = (t && t.image) ? String(t.image).trim() : '';
    if (own) return own;
    if (t && t.cat && CAT_IMG && CAT_IMG[t.cat]) return String(CAT_IMG[t.cat]).trim();
    return '';
  }
  function tileClass(t, extra) {
    return 'tile ' + (t.cls || 'tile-purple') + (tileImage(t) ? ' has-image' : '') + (extra ? ' ' + extra : '');
  }
  function tileStyle(t) {
    var img = tileImage(t);
    return img ? ' style="background-image:url(\'' + esc(img.replace(/'/g, '%27')) + '\')"' : '';
  }
  function $(id) { return document.getElementById(id); }
  function val(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
  function fmtNum(n) { return Number(n || 0).toLocaleString('en-US'); }
  function currency() { return (state.settings && state.settings.currency) || 'د.ع'; }
  function money(n) { return fmtNum(n) + ' <small>' + esc(currency()) + '</small>'; }
  function plainMoney(n) { return fmtNum(n) + ' ' + currency(); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function formatLongDate(iso) {
    var d = (iso instanceof Date) ? iso : new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getDate() + ' ' + MONTHS_AR[d.getMonth()] + ' ' + d.getFullYear();
  }
  function formatTime(d) {
    if (typeof d === 'string' || typeof d === 'number') d = new Date(d);
    if (isNaN(d.getTime())) return '';
    var h = d.getHours(), m = pad2(d.getMinutes());
    var suffix = h >= 12 ? 'م' : 'ص';
    h = h % 12 || 12;
    return h + ':' + m + ' ' + suffix;
  }
  function headerDate(d) { return d.getDate() + ' ' + MONTHS_AR[d.getMonth()] + ' ' + d.getFullYear(); }
  function digitsOnly(s) { return String(s || '').replace(/[^\d]/g, ''); }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  function readLS(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeLS(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }
  function removeLS(key) {
    try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ */
  /*  حالة التطبيق                                                      */
  /* ------------------------------------------------------------------ */
  var state = {
    screen: 'home',
    sheet: null,
    loaded: false,
    isLive: false,
    base: '',
    products: [],
    settings: Object.assign({}, DEMO_SETTINGS),
    cart: [],          // [{ sku, qty }]
    favorites: [],     // [sku]
    orders: [],
    account: { name: '', email: '', phone: '', city: 'بغداد', address: '', points: 0, goal: POINTS_GOAL, totalOrders: 0 },
    addresses: [],     // [{ id, label, details, city, isDefault }]
    payments: [],      // [{ id, brand, last4, exp, holder }]
    coupon: null,      // { code, percent }
    filter: { category: 'all', brand: 'all', sort: 'popular', q: '', inStockOnly: false },
    ordersTab: 'current',
    heroIdx: 0,
    pbIdx: 0,
    pd: null,          // { sku, qty }
    tmpCat: 'all',
    submitting: false
  };

  var navEl, mainEl, headerEl, sheetRoot, toastEl, toastTimer = null, heroTimer = null;

  function cacheDom() {
    navEl = $('bottomNav');
    mainEl = $('main');
    headerEl = $('topHeader');
    sheetRoot = $('sheetRoot');
    toastEl = $('toast');
  }

  /* ------------------------------------------------------------------ */
  /*  تطبيع البيانات                                                    */
  /* ------------------------------------------------------------------ */
  function normalizeProduct(raw) {
    var p = raw || {};
    var stock = (p.stock === '' || p.stock == null) ? 0 : Number(p.stock);
    return {
      sku: String(p.sku || '').trim(),
      name: String(p.name || '').trim() || 'منتج',
      category: String(p.category || '').trim(),
      brand: String(p.brand || '').trim(),
      description: String(p.description || '').trim(),
      material: String(p.material || '').trim(),
      size_or_specs: String(p.size_or_specs || '').trim(),
      compatibility: String(p.compatibility || '').trim(),
      price: Number(p.price) || 0,
      discount_price: (p.discount_price === '' || p.discount_price == null) ? null : (Number(p.discount_price) || null),
      stock: (isNaN(stock) || stock < 0) ? 0 : stock,
      image_url: String(p.image_url || '').trim(),
      is_active: (p.is_active == null) ? true : p.is_active
    };
  }

  function normalizeList(list) {
    return (Array.isArray(list) ? list : []).map(normalizeProduct).filter(function (p) {
      return p.sku && String(p.is_active).toUpperCase() !== 'FALSE';
    });
  }

  function buildSettings(raw) {
    var out = Object.assign({}, DEMO_SETTINGS);
    if (raw && typeof raw === 'object') {
      Object.keys(DEMO_SETTINGS).forEach(function (k) {
        if (raw[k] != null && raw[k] !== '') out[k] = String(raw[k]).trim();
      });
      out.delivery_fee = String(Number(out.delivery_fee) || 0);
    }
    return out;
  }

  function priceNow(p) {
    var d = Number(p.discount_price), pr = Number(p.price) || 0;
    return (d > 0 && d < pr) ? d : pr;
  }
  function oldPriceOf(p) {
    var d = Number(p.discount_price), pr = Number(p.price) || 0;
    return (d > 0 && d < pr) ? pr : null;
  }
  function imageOf(p) {
    return p.image_url || DEFAULT_IMGS[p.sku] || CAT_IMG[p.category] || 'assets/p-bag.jpg';
  }
  function getProduct(sku) {
    for (var i = 0; i < state.products.length; i++) if (state.products[i].sku === sku) return state.products[i];
    return null;
  }
  function catLabel(id) {
    if (CATS[id]) return CATS[id].full;
    if (id === 'offers') return 'عروض خاصة';
    if (id === 'supplies') return 'المستلزمات';
    return 'كل المنتجات';
  }
  function ratingOf(p) {
    var h = 0, s = String(p.sku || '') + String(p.name || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return { r: (4.4 + (h % 6) / 10).toFixed(1), c: 38 + (h % 130) };
  }
  function tierOf(points) {
    var pts = Number(points) || 0;
    if (pts >= 300) return 'ذهبي';
    if (pts >= 150) return 'فضي';
    return 'برونزي';
  }

  /* ------------------------------------------------------------------ */
  /*  الحفظ المحلي                                                      */
  /* ------------------------------------------------------------------ */
  function snapshot() {
    return {
      cart: state.cart,
      favorites: state.favorites,
      orders: state.orders,
      account: state.account,
      addresses: state.addresses,
      payments: state.payments,
      coupon: state.coupon
    };
  }
  function saveState() {
    try { writeLS(LS_KEY, JSON.stringify(snapshot())); } catch (e) { /* ignore */ }
  }
  function loadSaved() {
    var raw = readLS(LS_KEY);
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      return (o && typeof o === 'object') ? o : null;
    } catch (e) { return null; }
  }
  function hydrate(saved) {
    if (!saved) return;
    state.cart = Array.isArray(saved.cart) ? saved.cart.filter(function (c) { return c && c.sku && Number(c.qty) > 0; }).map(function (c) { return { sku: String(c.sku), qty: Math.max(1, Math.floor(Number(c.qty) || 1)) }; }) : [];
    state.favorites = Array.isArray(saved.favorites) ? saved.favorites.map(String) : [];
    state.orders = Array.isArray(saved.orders) ? saved.orders.filter(function (o) { return o && o.order_number != null; }) : [];
    state.addresses = Array.isArray(saved.addresses) ? saved.addresses : [];
    state.payments = Array.isArray(saved.payments) ? saved.payments : [];
    state.coupon = (saved.coupon && saved.coupon.code) ? saved.coupon : null;
    if (saved.account && typeof saved.account === 'object') {
      state.account = Object.assign({
        name: '', email: '', phone: '', city: 'بغداد', address: '', points: 0, goal: POINTS_GOAL, totalOrders: 0
      }, saved.account);
    }
  }

  function makeSeedOrder(num, ts, status, list) {
    var items = list.map(function (pair) {
      var p = DEMO_PRODUCTS.filter(function (x) { return x.sku === pair[0]; })[0];
      var np = normalizeProduct(p);
      return { sku: np.sku, name: np.name, brand: np.brand, qty: pair[1], unit_price: priceNow(np), image: imageOf(np) };
    });
    var subtotal = items.reduce(function (s, it) { return s + it.unit_price * it.qty; }, 0);
    var delivery = subtotal >= FREE_DELIVERY_MIN ? 0 : 5000;
    return {
      order_number: num,
      created_at: new Date(ts).toISOString(),
      status: status,
      items: items,
      subtotal: subtotal,
      delivery_fee: delivery,
      discount: 0,
      total_amount: subtotal + delivery,
      currency: 'د.ع',
      customer_name: 'أحمد عبدالله',
      phone: '07701234567',
      city: 'بغداد',
      address: 'حي البساتين، شارع الأمير، بغداد',
      notes: '',
      coupon: '',
      demo: true
    };
  }

  function demoOrders() {
    var now = Date.now();
    return [
      makeSeedOrder('45872', now - 18 * 60000, 'preparing', [['HK-001', 1]]),
      makeSeedOrder('45711', now - 4 * 86400000, 'delivered', [['HM-001', 1], ['CH-001', 2]]),
      makeSeedOrder('45208', now - 11 * 86400000, 'delivered', [['BW-002', 1], ['HS-001', 1]])
    ];
  }

  function applySeed(isLive) {
    if (isLive) {
      state.orders = [];
      state.addresses = [];
      state.payments = [];
      state.account = { name: 'زائر', email: '', phone: '', city: 'بغداد', address: '', points: 0, goal: POINTS_GOAL, totalOrders: 0 };
      state.cart = [];
      state.favorites = [];
      state.coupon = null;
    } else {
      state.orders = demoOrders();
      state.addresses = [{ id: 'addr-home', label: 'المنزل', details: 'حي البساتين، شارع الأمير، بغداد', city: 'بغداد', isDefault: true }];
      state.payments = [{ id: 'pay-visa', brand: 'visa', last4: '4242', exp: '12/2027', holder: '' }];
      state.account = {
        name: 'أحمد عبدالله', email: 'ahmed.abdullah@gmail.com', phone: '07701234567', city: 'بغداد',
        address: 'حي البساتين، شارع الأمير، بغداد', points: 320, goal: POINTS_GOAL, totalOrders: 12
      };
      state.cart = [];
      state.favorites = [];
      state.coupon = null;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  الاتصال بـ n8n                                                    */
  /* ------------------------------------------------------------------ */
  function getBase() {
    var override = readLS(LS_N8N);
    if (override != null) return String(override).trim().replace(/\/+$/, '');
    return String(CFG.N8N_BASE_URL || '').trim().replace(/\/+$/, '');
  }

  async function requestJson(url, options, timeoutMs) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = null;
    var opts = Object.assign({}, options || {});
    if (ctrl) {
      opts.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 9000);
    }
    try {
      var res = await fetch(url, opts);
      var txt = await res.text();
      var data = null;
      try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
      return { ok: res.ok, status: res.status, data: data };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function supabaseBase() { return String(CFG.SUPABASE_URL || '').replace(/\/+$/, ''); }
  function supabaseKey() { return String(CFG.SUPABASE_ANON_KEY || ''); }

  async function fetchStoreConfig() {
    var url = supabaseBase(), key = supabaseKey();
    if (!url || !key) return null;
    try {
      var r = await requestJson(url + '/rest/v1/store_config?select=key,value', {
        headers: { 'apikey': key, 'Authorization': 'Bearer ' + key, 'Accept': 'application/json' }
      }, 9000);
      if (!r.ok || !Array.isArray(r.data)) return null;
      var map = {};
      r.data.forEach(function (row) { if (row && row.key) map[row.key] = row.value; });
      return map;
    } catch (e) { return null; }
  }

  function applyStoreConfig(map) {
    if (!map) return false;
    if (map.settings && typeof map.settings === 'object' && !Array.isArray(map.settings)) {
      state.settings = buildSettings(map.settings);
      FREE_DELIVERY_MIN = Math.max(0, Number(state.settings.free_delivery_min) || 0);
      POINTS_GOAL = Math.max(1, Number(state.settings.points_goal) || 500);
      POINTS_PER_1000 = Math.max(0, Number(state.settings.points_per_1000) || 1);
      if (state.account) state.account.goal = POINTS_GOAL;
    }
    if (Array.isArray(map.categories) && map.categories.length) {
      var cats = {}, cimg = {};
      map.categories.forEach(function (c) {
        if (!c || !c.id) return;
        var id = String(c.id).trim();
        if (!id) return;
        cats[id] = {
          label: String(c.label || c.full || id).trim(),
          full: String(c.full || c.label || id).trim(),
          icon: String(c.icon || 'box').trim()
        };
        if (c.image) cimg[id] = String(c.image).trim();
      });
      if (Object.keys(cats).length) { CATS = cats; CAT_IMG = cimg; }
    }
    if (Array.isArray(map.products)) state.products = normalizeList(map.products);
    if (Array.isArray(map.coupons)) {
      var cps = {};
      map.coupons.forEach(function (c) {
        if (!c || !c.code || c.active === false) return;
        var code = String(c.code).trim().toUpperCase();
        var pct = Math.max(0, Math.min(100, Number(c.percent) || 0));
        if (code && pct > 0) cps[code] = pct;
      });
      COUPONS = cps;
    }
    if (map.content && typeof map.content === 'object' && !Array.isArray(map.content)) {
      var c = map.content;
      if (Array.isArray(c.home_hero)) HOME_HERO_DEFS = c.home_hero;
      if (Array.isArray(c.home_tiles)) HOME_TILES = c.home_tiles;
      if (Array.isArray(c.product_banners)) PBANNER_DEFS = c.product_banners;
      if (Array.isArray(c.product_tiles)) PRODUCT_TILES = c.product_tiles;
      ['home_latest_title', 'products_title', 'products_sub', 'hookahs_section_title', 'supplies_section_title',
        'cart_image', 'profile_image', 'loyalty_image', 'loyalty_title', 'loyalty_sub'].forEach(function (k) {
        if (typeof c[k] === 'string' && c[k].trim()) CONTENT[k] = c[k].trim();
      });
      ['home_promo', 'products_promo'].forEach(function (k) {
        if (c[k] && typeof c[k] === 'object') {
          CONTENT[k] = Object.assign({}, CONTENT[k], {
            title: c[k].title != null ? String(c[k].title) : CONTENT[k].title,
            sub: c[k].sub != null ? String(c[k].sub) : CONTENT[k].sub,
            image: c[k].image ? String(c[k].image) : CONTENT[k].image,
            cat: c[k].cat ? String(c[k].cat) : CONTENT[k].cat,
            cta: c[k].cta ? String(c[k].cta) : CONTENT[k].cta
          });
        }
      });
    }
    return true;
  }

  async function loadData(opts) {
    opts = opts || {};
    var base = getBase();
    state.base = base;

    var cfgMap = await fetchStoreConfig();
    if (cfgMap && (Array.isArray(cfgMap.products) || (cfgMap.settings && typeof cfgMap.settings === 'object'))) {
      applyStoreConfig(cfgMap);
      state.isLive = true;
      state.loaded = true;
      if (opts.notify) toast('تم تحديث بيانات المتجر');
      return;
    }

    if (!base) {
      state.isLive = false;
      state.settings = buildSettings(DEMO_SETTINGS);
      applyStoreConfig({ settings: DEMO_SETTINGS });
      state.products = normalizeList(DEMO_PRODUCTS);
      state.loaded = true;
      return;
    }
    try {
      var results = await Promise.all([
        requestJson(base + '/webhook/products', { headers: { 'Accept': 'application/json' } }, 9000),
        requestJson(base + '/webhook/settings', { headers: { 'Accept': 'application/json' } }, 9000)
      ]);
      var pR = results[0], sR = results[1];
      if (!pR.ok || !sR.ok || !pR.data || !sR.data) throw new Error('HTTP ' + (pR.ok ? sR.status : pR.status));
      var pList = Array.isArray(pR.data.products) ? pR.data.products : (Array.isArray(pR.data) ? pR.data : []);
      var products = normalizeList(pList);
      if (!products.length) throw new Error('empty products');
      var rawS = (sR.data.settings && typeof sR.data.settings === 'object') ? sR.data.settings : sR.data;
      state.products = products;
      state.settings = buildSettings(rawS);
      state.isLive = true;
      if (opts.notify) toast('تم الاتصال الحي مع n8n وGoogle Sheets');
    } catch (err) {
      state.isLive = false;
      state.settings = buildSettings(DEMO_SETTINGS);
      applyStoreConfig({ settings: DEMO_SETTINGS });
      state.products = normalizeList(DEMO_PRODUCTS);
      if (opts.notify) toast('تعذّر الاتصال بـ n8n — تم التبديل لوضع المعاينة');
    }
    state.loaded = true;
  }

  /* ------------------------------------------------------------------ */
  /*  السلة والحسابات                                                   */
  /* ------------------------------------------------------------------ */
  function cleanCart() {
    state.cart = state.cart.filter(function (c) {
      var p = getProduct(c.sku);
      if (!p || p.stock <= 0) return false;
      c.qty = Math.min(Math.max(1, Math.floor(Number(c.qty) || 1)), p.stock);
      return true;
    });
  }
  function cartItems() {
    var out = [];
    state.cart.forEach(function (c) {
      var p = getProduct(c.sku);
      if (p) out.push({ p: p, qty: c.qty });
    });
    return out;
  }
  function cartCount() {
    return state.cart.reduce(function (s, c) { return s + (Number(c.qty) || 0); }, 0);
  }
  function calcTotals() {
    var items = cartItems();
    var subtotal = items.reduce(function (s, it) { return s + priceNow(it.p) * it.qty; }, 0);
    var fee = Number(state.settings.delivery_fee) || 0;
    var freeDelivery = subtotal > 0 && FREE_DELIVERY_MIN > 0 && subtotal >= FREE_DELIVERY_MIN;
    var delivery = subtotal > 0 ? (freeDelivery ? 0 : fee) : 0;
    var discount = state.coupon ? Math.round(subtotal * (Number(state.coupon.percent) || 0) / 100) : 0;
    var total = Math.max(0, subtotal + delivery - discount);
    return { subtotal: subtotal, delivery: delivery, discount: discount, total: total, count: items.length };
  }

  function addToCart(sku, qty, opts) {
    opts = opts || {};
    var p = getProduct(sku);
    if (!p) return false;
    if (p.stock <= 0) { toast('هذا المنتج غير متوفر حالياً'); return false; }
    qty = Math.max(1, Math.floor(Number(qty) || 1));
    var item = state.cart.filter(function (c) { return c.sku === sku; })[0];
    var current = item ? item.qty : 0;
    var next = Math.min(p.stock, current + qty);
    if (next === current) { toast('الكمية المتاحة وصلت للحد الأقصى (' + p.stock + ')'); return false; }
    if (item) item.qty = next; else state.cart.push({ sku: sku, qty: next });
    saveState();
    renderNav();
    if (opts.toast !== false) toast(next < current + qty ? ('الكمية المتاحة ' + p.stock + ' فقط') : 'تمت الإضافة إلى السلة');
    if (state.screen === 'cart') renderCart();
    if (state.screen === 'home') renderHome();
    return true;
  }

  function toggleFav(sku) {
    var i = state.favorites.indexOf(sku);
    if (i === -1) { state.favorites.push(sku); toast('أُضيف إلى المفضلة'); }
    else { state.favorites.splice(i, 1); }
    saveState();
    if (state.screen === 'products') renderProductResults();
    else if (state.screen === 'home') renderHome();
  }

  /* ------------------------------------------------------------------ */
  /*  الطلبات                                                           */
  /* ------------------------------------------------------------------ */
  function normalizeStatus(raw) {
    var s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return 'placed';
    if (/ملغ|cancel|رفض|reject/.test(s)) return 'cancelled';
    if (/طريق|شحن|way|shipping|out.?for/.test(s)) return 'on_way';
    if (/تم التوصيل|delivered|مكتمل|completed|مستلم/.test(s)) return 'delivered';
    if (/تجهيز|prepare|processing|قيد التحضير/.test(s)) return 'preparing';
    return 'placed';
  }
  function statusOf(o) { return STATUS[o && o.status] ? o.status : normalizeStatus(o && o.status); }
  function isActiveOrder(o) { return STATUS[statusOf(o)].active; }
  function sortedOrders() {
    return state.orders.slice().sort(function (a, b) {
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }
  function currentOrders() { return sortedOrders().filter(isActiveOrder); }
  function previousOrders() { return sortedOrders().filter(function (o) { return !isActiveOrder(o); }); }
  function findOrder(num) {
    return state.orders.filter(function (o) { return String(o.order_number) === String(num); })[0] || null;
  }
  function orderEtaText(o) {
    var created = new Date(o.created_at || Date.now());
    var addMin = statusOf(o) === 'on_way' ? 20 : 50;
    var eta = new Date(created.getTime() + addMin * 60000);
    var now = new Date();
    var day;
    if (sameDay(eta, now)) day = 'اليوم';
    else if (sameDay(eta, new Date(now.getTime() + 86400000))) day = 'غداً';
    else day = formatLongDate(eta);
    return day + ' ' + formatTime(eta);
  }
  function orderThumb(o) {
    var items = Array.isArray(o.items) ? o.items : [];
    if (!items.length) return 'assets/p-bag.jpg';
    var order = ['CH-001', 'GL-001', 'HM-001', 'HS-001', 'AC-001', 'CL-001', 'BW-001', 'HK-001', 'HK-002', 'BW-002'];
    var it = null;
    for (var i = 0; i < order.length; i++) {
      for (var j = 0; j < items.length; j++) {
        if (items[j] && items[j].sku === order[i]) { it = items[j]; break; }
      }
      if (it) break;
    }
    if (!it) it = items[0];
    if (it.image) return it.image;
    var p = getProduct(it.sku);
    return p ? imageOf(p) : 'assets/p-bag.jpg';
  }
  function nextDemoOrderNumber() {
    var max = 45872;
    state.orders.forEach(function (o) {
      var m = String(o.order_number || '').match(/(\d+)\s*$/);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return String(max + 1);
  }

  /* ------------------------------------------------------------------ */
  /*  التنبيهات والتنقل                                                 */
  /* ------------------------------------------------------------------ */
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  var NAV = [
    { id: 'home', label: 'الرئيسية', icon: 'home' },
    { id: 'products', label: 'المنتجات', icon: 'grid' },
    { id: 'cart', label: 'السلة', icon: 'cart' },
    { id: 'orders', label: 'الطلبات', icon: 'bag' },
    { id: 'account', label: 'حسابي', icon: 'user' }
  ];

  function renderNav() {
    if (!navEl) return;
    var count = cartCount();
    navEl.innerHTML = NAV.map(function (n) {
      var active = state.screen === n.id;
      var badge = (n.id === 'cart' && count > 0) ? '<span class="nav-badge">' + (count > 99 ? '99+' : count) + '</span>' : '';
      return '<button class="nav-btn ' + (active ? 'active' : '') + '" type="button" data-nav="' + n.id + '" aria-label="' + n.label + '">' +
        ic(n.icon) + badge + '<span>' + n.label + '</span></button>';
    }).join('');
  }

  function renderHeader() {
    var title = $('hdrTitle'), sub = $('hdrSub'), date = $('hdrDate');
    if (!title) return;
    var active = currentOrders().length;
    var onOrders = state.screen === 'orders';
    title.textContent = onOrders ? 'الطلبات' : 'الطلبات النشطة';
    if (onOrders) sub.textContent = 'متابعة طلباتك بسهولة';
    else if (active === 0) sub.textContent = 'لا توجد طلبات نشطة';
    else sub.textContent = active === 1 ? '1 طلب قيد التوصيل' : active + ' طلبات قيد التوصيل';
    date.textContent = headerDate(new Date());
  }

  function renderScreen(name) {
    state.screen = name;
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) {
      screens[i].classList.toggle('active', screens[i].dataset.screen === name);
    }
    if (name === 'home') renderHome();
    else if (name === 'products') renderProducts();
    else if (name === 'cart') renderCart();
    else if (name === 'orders') renderOrders();
    else if (name === 'account') renderAccount();
    renderHeader();
    renderNav();
    syncHeroTimer();
  }

  function navigate(name, opts) {
    opts = opts || {};
    closeSheet();
    renderScreen(name);
    if (!opts.keepScroll) window.scrollTo(0, 0);
  }

  function syncHeroTimer() {
    if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }
    if (state.screen !== 'home') return;
    var slides = document.querySelectorAll('#screen-home .hero-slide');
    if (slides.length < 2) return;
    heroTimer = setInterval(function () {
      if (state.screen !== 'home') return;
      var list = document.querySelectorAll('#screen-home .hero-slide');
      if (list.length < 2) return;
      state.heroIdx = (state.heroIdx + 1) % list.length;
      updateHero();
    }, 5500);
  }
  function updateHero() {
    var slides = document.querySelectorAll('#screen-home .hero-slide');
    var dots = document.querySelectorAll('#screen-home .hero-dots button');
    if (state.heroIdx >= slides.length) state.heroIdx = 0;
    for (var i = 0; i < slides.length; i++) slides[i].classList.toggle('active', i === state.heroIdx);
    for (var j = 0; j < dots.length; j++) dots[j].classList.toggle('active', j === state.heroIdx);
  }
  function updatePBanner() {
    var slides = document.querySelectorAll('#pbanner .hero-slide');
    var dots = document.querySelectorAll('#pbannerDots button');
    if (state.pbIdx >= slides.length) state.pbIdx = 0;
    for (var i = 0; i < slides.length; i++) slides[i].classList.toggle('active', i === state.pbIdx);
    for (var j = 0; j < dots.length; j++) dots[j].classList.toggle('active', j === state.pbIdx);
  }

  /* ------------------------------------------------------------------ */
  /*  بطاقة المنتج                                                      */
  /* ------------------------------------------------------------------ */
  function productCardHTML(p) {
    var out = p.stock <= 0;
    var fav = state.favorites.indexOf(p.sku) !== -1;
    var r = ratingOf(p);
    return '<article class="pcard ' + (out ? 'out' : '') + '" data-action="open-product" data-sku="' + esc(p.sku) + '">' +
      '<div class="pcard-bg" style="background-image:url(\'' + esc(imageOf(p)) + '\')"></div>' +
      '<button class="pcard-fav ' + (fav ? 'active' : '') + '" type="button" data-action="toggle-fav" data-sku="' + esc(p.sku) + '" aria-label="إضافة إلى المفضلة">' + ic('heart') + '</button>' +
      '<div class="pcard-body">' +
        '<h3 class="pcard-name">' + esc(p.name) + '</h3>' +
        '<div class="pcard-brand">' + esc(p.brand || catLabel(p.category)) + '</div>' +
        '<div class="pcard-rating">' + ic('star') + '<b>' + r.r + '</b><span>(' + r.c + ')</span></div>' +
        '<div class="pcard-foot">' +
          '<div class="pcard-price">' + money(priceNow(p)) + '</div>' +
          '<button class="pcard-add" type="button" data-action="add-cart" data-sku="' + esc(p.sku) + '" ' + (out ? 'disabled' : '') + ' aria-label="أضف إلى السلة">' + ic('plus') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  /* ------------------------------------------------------------------ */
  /*  الشاشة الرئيسية                                                   */
  /* ------------------------------------------------------------------ */
  var HOME_TILES = [
    { label: 'الأراكيل', cat: 'hookahs', cls: 'tile-purple', icon: 'hookah' },
    { label: 'المستلزمات', cat: 'supplies', cls: 'tile-orange', icon: 'box' },
    { label: 'عروض خاصة', cat: 'offers', cls: 'tile-green', icon: 'flame' },
    { label: 'قوائم سريعة', cat: 'quick', cls: 'tile-blue', icon: 'bolt' }
  ];

  var HOME_HERO_DEFS = [
    { sku: 'HK-001', badge: 'عرض خاص', title: 'أركيلة موشن ستانلس ستيل', sub: 'مع كل جهاز إلكتروني', bg: 'assets/hero-home.jpg' },
    { sku: 'CH-001', badge: 'الأكثر طلباً', title: 'فحم جوز الهند الطبيعي', sub: 'حرارة ثابتة بدون رائحة', bg: 'assets/banner-coals.jpg' },
    { sku: 'BW-001', badge: 'وفر أكثر', title: 'رأس فخار فانل إسباني', sub: 'طعم أنقى لجلسة أطول', bg: 'assets/promo-upsell.jpg' }
  ];

  function renderHome() {
    var el = $('screen-home');
    if (!el) return;

    var slides = [];
    HOME_HERO_DEFS.forEach(function (d) {
      var p = getProduct(d.sku);
      if (p) slides.push(Object.assign({}, d, { p: p }));
    });
    if (state.heroIdx >= slides.length) state.heroIdx = 0;

    var heroHtml = '';
    if (slides.length) {
      heroHtml = '<section class="hero" aria-label="عروض مميزة">' +
        slides.map(function (s, i) {
          var old = oldPriceOf(s.p);
          return '<article class="hero-slide ' + (i === state.heroIdx ? 'active' : '') + '" style="background-image:url(\'' + esc(s.bg || 'assets/hero-home.jpg') + '\')">' +
            '<div class="hero-content">' +
              '<span class="hero-badge">' + esc(s.badge) + '</span>' +
              '<h2 class="hero-title">' + esc(s.title) + '</h2>' +
              '<p class="hero-sub">' + esc(s.sub) + '</p>' +
              '<div class="hero-price">' +
                '<span class="now">' + money(priceNow(s.p)) + '</span>' +
                (old ? '<span class="old">' + money(old) + '</span>' : '') +
              '</div>' +
              '<button class="hero-cta" type="button" data-action="open-product" data-sku="' + esc(s.p.sku) + '">' + ic('cart') + '<span>تسوق الآن</span></button>' +
            '</div>' +
          '</article>';
        }).join('') +
      '</section>' +
      '<div class="dots hero-dots">' +
        slides.map(function (_, i) {
          return '<button type="button" class="' + (i === state.heroIdx ? 'active' : '') + '" data-action="hero-dot" data-i="' + i + '" aria-label="الشريحة ' + (i + 1) + '"></button>';
        }).join('') +
      '</div>';
    }

    var tilesHtml = '<div class="tiles tiles-4">' +
      HOME_TILES.map(function (t) {
        return '<button class="' + tileClass(t) + '" type="button" data-action="tile" data-cat="' + esc(t.cat) + '"' + tileStyle(t) + '>' + ic(t.icon) + '<span>' + esc(t.label) + '</span></button>';
      }).join('') +
    '</div>';

    var latest = state.products.slice(0, 3);
    var latestHtml = '<div class="sec-head"><h2>' + esc(CONTENT.home_latest_title || 'أحدث المنتجات') + '</h2><button class="link-btn" type="button" data-action="tile" data-cat="all">عرض الكل ' + ic('chevL') + '</button></div>' +
      (latest.length
        ? '<div class="product-row">' + latest.map(productCardHTML).join('') + '</div>'
        : '<div class="empty"><div class="empty-ico">' + ic('box') + '</div><b>لا توجد منتجات حالياً</b><p>سيتم عرض المنتجات فور توفرها في المتجر.</p></div>');

    var hp = CONTENT.home_promo || {};
    var summerHtml = '<section class="promo promo-summer" style="background-image:url(\'' + esc(hp.image || 'assets/banner-summer.jpg') + '\')">' +
      '<div class="promo-content">' +
        '<h3>' + esc(hp.title || '') + '</h3>' +
        '<p>' + esc(hp.sub || '') + '</p>' +
        '<button class="promo-cta cta-white" type="button" data-action="tile" data-cat="' + esc(hp.cat || 'offers') + '">' + ic('chevR') + '<span>' + esc(hp.cta || 'تسوق الآن') + '</span></button>' +
      '</div>' +
    '</section>';

    el.innerHTML = heroHtml + tilesHtml + latestHtml + summerHtml;
  }

  /* ------------------------------------------------------------------ */
  /*  شاشة المنتجات                                                     */
  /* ------------------------------------------------------------------ */
  var PRODUCT_TILES = [
    { label: 'الأراكيل', cat: 'hookahs', cls: 'tile-purple', icon: 'hookah' },
    { label: 'المستلزمات', cat: 'supplies', cls: 'tile-orange', icon: 'box' },
    { label: 'المعسل', cat: 'molasses', cls: 'tile-green', icon: 'leaf' },
    { label: 'الفحم', cat: 'charcoal', cls: 'tile-blue', icon: 'coal' },
    { label: 'النكهات', cat: 'flavors', cls: 'tile-violet', icon: 'bottle' }
  ];

  var PBANNER_DEFS = [
    { badge: 'الأفضل مبيعاً', title: 'أراكيل فاخرة', sub: 'تصميمات مميزة وجودة عالية', cat: 'hookahs', bg: 'assets/banner-hookahs.jpg' },
    { badge: 'فحم طبيعي 100%', title: 'فحم عالي الجودة', sub: 'اشتعال أطول ونكهة أنقى', cat: 'charcoal', bg: 'assets/banner-coals.jpg' },
    { badge: 'خصومات الصيف', title: 'عروض تصل إلى 20%', sub: 'على مختارات من المنتجات', cat: 'offers', bg: 'assets/banner-summer.jpg' }
  ];

  function hasActiveFilter() {
    var f = state.filter;
    return !!(f.q || f.category !== 'all' || f.brand !== 'all' || f.sort !== 'popular' || f.inStockOnly);
  }

  function filteredProducts() {
    var f = state.filter;
    var list = state.products.slice();
    if (f.category === 'offers') list = list.filter(function (p) { return oldPriceOf(p) != null; });
    else if (f.category === 'supplies') list = list.filter(function (p) { return ['hookahs', 'charcoal', 'molasses', 'flavors'].indexOf(p.category) === -1; });
    else if (f.category !== 'all') list = list.filter(function (p) { return p.category === f.category; });

    if (f.brand !== 'all') list = list.filter(function (p) { return p.brand === f.brand; });
    if (f.inStockOnly) list = list.filter(function (p) { return p.stock > 0; });

    var q = String(f.q || '').trim().toLowerCase();
    if (q) {
      list = list.filter(function (p) {
        var hay = [p.name, p.brand, p.sku, p.description, p.category, catLabel(p.category)].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    if (f.sort === 'cheap') list.sort(function (a, b) { return priceNow(a) - priceNow(b); });
    else if (f.sort === 'expensive') list.sort(function (a, b) { return priceNow(b) - priceNow(a); });
    else if (f.sort === 'name') list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
    return list;
  }

  function renderProducts() {
    var el = $('screen-products');
    if (!el) return;
    var f = state.filter;
    if (state.pbIdx >= PBANNER_DEFS.length) state.pbIdx = 0;

    var bannerHtml = '<section class="hero hero-sm" id="pbanner" aria-label="عروض المنتجات">' +
      PBANNER_DEFS.map(function (s, i) {
        return '<article class="hero-slide ' + (i === state.pbIdx ? 'active' : '') + '" style="background-image:url(\'' + esc(s.bg) + '\')">' +
          '<div class="hero-content">' +
            '<span class="hero-badge">' + esc(s.badge) + '</span>' +
            '<h2 class="hero-title">' + esc(s.title) + '</h2>' +
            '<p class="hero-sub">' + esc(s.sub) + '</p>' +
            '<button class="hero-cta" type="button" data-action="tile" data-cat="' + esc(s.cat) + '">' + ic('chevR') + '<span>تسوق الآن</span></button>' +
          '</div>' +
        '</article>';
      }).join('') +
    '</section>' +
    '<div class="dots" id="pbannerDots">' +
      PBANNER_DEFS.map(function (_, i) {
        return '<button type="button" class="' + (i === state.pbIdx ? 'active' : '') + '" data-action="pbanner-dot" data-i="' + i + '" aria-label="الشريحة ' + (i + 1) + '"></button>';
      }).join('') +
    '</div>';

    var tilesHtml = '<div class="tiles tiles-5">' +
      PRODUCT_TILES.map(function (t) {
        var active = f.category === t.cat && !f.q;
        return '<button class="' + tileClass(t, active ? 'active' : '') + '" type="button" data-action="tile" data-cat="' + esc(t.cat) + '"' + tileStyle(t) + '>' + ic(t.icon) + '<span>' + esc(t.label) + '</span></button>';
      }).join('') +
    '</div>';

    var brandLabel = f.brand === 'all' ? 'كل العلامات التجارية' : f.brand;
    var sortLabel = SORT_LABELS[f.sort] || SORT_LABELS.popular;
    var pillsHtml = '<div class="filter-row">' +
      '<button class="filter-chip ' + ((f.category !== 'all' || f.inStockOnly) ? 'on' : '') + '" type="button" data-action="open-filter">' + ic('filter') + '<span>تصفية</span></button>' +
      '<button class="filter-chip ' + (f.brand !== 'all' ? 'on' : '') + '" type="button" data-action="open-brand">' + ic('tag') + '<span>' + esc(brandLabel) + '</span></button>' +
      '<button class="filter-chip ' + (f.sort !== 'popular' ? 'on' : '') + '" type="button" data-action="open-sort">' + ic('sort') + '<span>' + esc(sortLabel) + '</span></button>' +
    '</div>';

    var searchHtml = '<div class="search-box ' + (f.q ? 'has-value' : '') + '" id="searchBox">' +
      ic('search') +
      '<input id="searchInput" type="search" inputmode="search" placeholder="ابحث عن منتج، نكهة، علامة تجارية..." value="' + esc(f.q) + '" autocomplete="off" aria-label="بحث في المنتجات" />' +
      '<button class="search-clear" type="button" data-action="clear-search" aria-label="مسح البحث">' + ic('x') + '</button>' +
    '</div>';

    var titleHtml = '<div class="page-title"><h1>' + esc(CONTENT.products_title || 'المنتجات') + '</h1><p>' + esc(CONTENT.products_sub || '') + '</p></div>';

    el.innerHTML = titleHtml + searchHtml + bannerHtml + tilesHtml + pillsHtml + '<div id="productResults"></div>' + '<div style="height:8px"></div>';
    renderProductResults();
  }

  function renderProductResults() {
    var box = $('productResults');
    if (!box) return;
    var f = state.filter;

    if (hasActiveFilter()) {
      var list = filteredProducts();
      var title = f.q ? 'نتائج البحث' : (f.category !== 'all' ? catLabel(f.category) : (f.brand !== 'all' ? 'منتجات ' + f.brand : 'كل المنتجات'));
      var countText = list.length === 0 ? 'لا توجد نتائج' : (list.length === 1 ? 'منتج واحد متاح' : list.length + ' منتجات');
      var html = '<div class="result-head">' +
        '<div><h2>' + esc(title) + '</h2><p>' + countText + '</p></div>' +
        '<button class="link-btn" type="button" data-action="clear-filters">مسح الكل ' + ic('x') + '</button>' +
      '</div>';
      if (list.length) html += '<div class="product-grid">' + list.map(productCardHTML).join('') + '</div>';
      else {
        var emptyTitle = 'لا توجد منتجات مطابقة';
        var emptyDesc = 'جرّب تعديل كلمة البحث أو التصفية للعثور على ما تريد.';
        if (!f.q && f.brand === 'all' && f.category !== 'all' && f.category !== 'offers' && f.category !== 'supplies') {
          emptyTitle = 'لا توجد منتجات في قسم «' + catLabel(f.category) + '» حالياً';
          emptyDesc = 'سيتم إضافة منتجات هذا القسم قريباً — يمكنك تصفح بقية الأقسام.';
        }
        html += '<div class="empty"><div class="empty-ico">' + ic('search') + '</div><b>' + esc(emptyTitle) + '</b>' +
          '<p>' + esc(emptyDesc) + '</p>' +
          '<button class="btn-primary" type="button" data-action="clear-filters">عرض كل المنتجات</button></div>';
      }
      box.innerHTML = html;
      return;
    }

    var hookahs = state.products.filter(function (p) { return p.category === 'hookahs'; }).slice(0, 3);
    if (!hookahs.length) hookahs = state.products.slice(0, 3);
    var supplies = state.products.filter(function (p) { return ['hookahs', 'charcoal', 'molasses', 'flavors'].indexOf(p.category) === -1; });

    var out = '';
    if (hookahs.length) {
      out += '<div class="sec-head"><h2>' + esc(CONTENT.hookahs_section_title || 'أراكيل مميزة') + '</h2>' +
        '<button class="link-btn" type="button" data-action="tile" data-cat="hookahs">عرض الكل ' + ic('chevL') + '</button></div>' +
        '<div class="product-grid">' + hookahs.map(productCardHTML).join('') + '</div>';
    }
    var pp = CONTENT.products_promo || {};
    out += '<section class="promo promo-coals" style="background-image:url(\'' + esc(pp.image || 'assets/banner-coals.jpg') + '\')">' +
      '<div class="promo-content">' +
        '<h3>' + esc(pp.title || '') + '</h3>' +
        '<p>' + esc(pp.sub || '') + '</p>' +
        '<button class="promo-cta cta-pink" type="button" data-action="tile" data-cat="' + esc(pp.cat || 'charcoal') + '">' + ic('chevR') + '<span>' + esc(pp.cta || 'تسوق الآن') + '</span></button>' +
      '</div>' +
    '</section>';
    if (supplies.length) {
      out += '<div class="sec-head"><h2>' + esc(CONTENT.supplies_section_title || 'مستلزمات مختارة') + '</h2>' +
        '<button class="link-btn" type="button" data-action="tile" data-cat="supplies">عرض الكل ' + ic('chevL') + '</button></div>' +
        '<div class="product-grid">' + supplies.map(productCardHTML).join('') + '</div>';
    }
    box.innerHTML = out;
  }

  /* ------------------------------------------------------------------ */
  /*  شاشة السلة                                                        */
  /* ------------------------------------------------------------------ */
  function shortText(s, max) {
    s = String(s || '').trim();
    return s.length > max ? s.slice(0, max - 1).trim() + '…' : s;
  }
  function cartHeadHTML() {
    return '<div class="cart-head">' +
      '<div class="cart-flame" style="background-image:url(\'' + esc(CONTENT.cart_image || 'assets/account-hookah.jpg') + '\')"></div>' +
      '<div class="cart-title">' +
        '<span class="bag-badge">' + ic('bag2') + '</span>' +
        '<div class="cart-title-text"><h1>سلاتك</h1><p>مراجعة المنتجات وإتمام الطلب</p></div>' +
      '</div>' +
    '</div>';
  }

  var UPSELL_COPY = {
    'CH-001': { title: 'فحم طبيعي فاخر', desc: 'اشتعال أطول ونكهة أنقى' },
    'HM-001': { title: 'منظم حرارة HMD فاخر', desc: 'تحكم أدق بالحرارة واستهلاك فحم أقل' },
    'BW-001': { title: 'رأس فخار فانل إسباني', desc: 'توزيع حراري متوازن لجلسة أطول' },
    'HS-001': { title: 'بربيش سيليكون سوفت', desc: 'سحب ناعم ومقاوم للالتواء' },
    'AC-001': { title: 'ملقط فحم احترافي', desc: 'ثبات قوي مع مثقاب فويل مدمج' },
    'CL-001': { title: 'طقم فرش تنظيف', desc: 'تنظيف عميق للعمود والزجاجة' },
    'BG-001': { title: 'شنطة حمل الأركيلة', desc: 'حماية مبطنة لكل قطعك أثناء التنقل' }
  };

  function pickUpsell(inCart) {
    var order = ['CH-001', 'HM-001', 'BW-001', 'HS-001', 'AC-001', 'CL-001', 'BG-001'];
    for (var i = 0; i < order.length; i++) {
      var p = getProduct(order[i]);
      if (p && p.stock > 0 && inCart.indexOf(p.sku) === -1) return p;
    }
    var rest = state.products.filter(function (x) { return x.stock > 0 && inCart.indexOf(x.sku) === -1; });
    return rest[0] || null;
  }

  function renderCart() {
    var el = $('screen-cart');
    if (!el) return;
    var items = cartItems();

    if (!items.length) {
      el.innerHTML = cartHeadHTML() +
        '<div class="empty">' +
          '<div class="empty-ico">' + ic('cart') + '</div>' +
          '<b>سلة التسوق فارغة</b>' +
          '<p>ابدأ بتصفح المنتجات وأضف ما يعجبك إلى السلة.</p>' +
          '<button class="btn-primary" type="button" data-nav="products">' + ic('grid') + '<span>تسوق الآن</span></button>' +
        '</div>';
      return;
    }

    var itemsHtml = items.map(function (it) {
      var p = it.p;
      return '<div class="cart-item">' +
        '<button class="ci-trash" type="button" data-action="cart-remove" data-sku="' + esc(p.sku) + '" aria-label="إزالة من السلة">' + ic('trash') + '</button>' +
        '<div class="ci-thumb" data-action="open-product" data-sku="' + esc(p.sku) + '" style="background-image:url(\'' + esc(imageOf(p)) + '\')"></div>' +
        '<div class="ci-info">' +
          '<div class="ci-name">' + esc(p.name) + '</div>' +
          '<div class="ci-brand">' + esc(p.brand || catLabel(p.category)) + '</div>' +
          '<div class="ci-price">' + money(priceNow(p)) + '</div>' +
        '</div>' +
        '<div class="ci-qty">' +
          '<button type="button" data-action="cart-dec" data-sku="' + esc(p.sku) + '" aria-label="تقليل الكمية">' + ic('minus') + '</button>' +
          '<b>' + it.qty + '</b>' +
          '<button type="button" data-action="cart-inc" data-sku="' + esc(p.sku) + '" aria-label="زيادة الكمية">' + ic('plus') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var inCart = state.cart.map(function (c) { return c.sku; });
    var upsell = pickUpsell(inCart);
    var upsellHtml = '';
    if (upsell) {
      var upCopy = UPSELL_COPY[upsell.sku] || { title: shortText(upsell.name, 24), desc: shortText(upsell.description, 58) };
      upsellHtml = '<section class="upsell" style="background-image:url(\'assets/promo-upsell.jpg\')">' +
        '<div class="upsell-content">' +
          '<span class="upsell-badge">يُنصح به لك</span>' +
          '<div class="upsell-title">' + esc(upCopy.title) + '</div>' +
          '<div class="upsell-desc">' + esc(upCopy.desc) + '</div>' +
          '<div class="upsell-price">' + money(priceNow(upsell)) + '</div>' +
          '<button class="upsell-add" type="button" data-action="add-cart" data-sku="' + esc(upsell.sku) + '">' + ic('plus') + '<span>إضافة للسلة</span></button>' +
        '</div>' +
      '</section>';
    }

    var coupon = state.coupon;
    var couponHtml = '<button class="coupon-row ' + (coupon ? 'applied' : '') + '" type="button" data-action="open-coupon">' +
      '<span class="coupon-ico">' + ic('ticket') + '</span>' +
      '<span class="coupon-txt">' +
        '<b>' + (coupon ? 'كوبون ' + esc(coupon.code) + ' مفعّل (' + coupon.percent + '% خصم)' : 'لديك كوبون خصم؟') + '</b>' +
        '<small>' + (coupon ? 'اضغط لتغيير الكوبون أو إزالته' : 'أدخل رمز الكوبون للحصول على خصم') + '</small>' +
      '</span>' +
      '<span class="coupon-chev">' + ic('chevR') + '</span>' +
    '</button>';

    var t = calcTotals();
    var deliveryVal = t.delivery === 0
      ? '<span class="val free">مجاناً</span>'
      : '<span class="val">' + money(t.delivery) + '</span>';
    var freeNote = (t.delivery > 0 && FREE_DELIVERY_MIN > 0)
      ? '<div class="sum-note">' + ic('truck') + '<span>توصيل مجاني للطلبات فوق ' + fmtNum(FREE_DELIVERY_MIN) + ' ' + esc(currency()) + '</span></div>'
      : '';
    var discountRow = t.discount > 0
      ? '<div class="sum-row"><span class="lbl">الخصم (' + esc(state.coupon.code) + ')</span><span class="val disc">- ' + money(t.discount) + '</span></div>'
      : '';

    var summaryHtml = '<div class="summary-card">' +
      '<div class="summary-head">' + ic('receipt') + '<b>ملخص الطلب</b></div>' +
      '<div class="sum-row"><span class="lbl">المجموع الفرعي</span><span class="val">' + money(t.subtotal) + '</span></div>' +
      '<div class="sum-row"><span class="lbl">رسوم التوصيل</span>' + deliveryVal + '</div>' +
      freeNote + discountRow +
      '<div class="sum-divider"></div>' +
      '<div class="sum-total"><span class="lbl">المجموع الكلي</span><span class="val">' + money(t.total) + '</span></div>' +
    '</div>' +
    '<button class="btn-checkout" type="button" data-action="checkout">' + ic('shield') + '<span>تأكيد الطلب</span></button>' +
    '<div class="checkout-note">' + ic('truck') + '<span>الدفع عند الاستلام · التوصيل خلال ' + esc(state.settings.delivery_eta || '24 - 48 ساعة') + '</span></div>';

    el.innerHTML = cartHeadHTML() +
      '<div class="cart-items">' + itemsHtml + '</div>' +
      upsellHtml + couponHtml + summaryHtml;
  }

  /* ------------------------------------------------------------------ */
  /*  شاشة الطلبات                                                      */
  /* ------------------------------------------------------------------ */
  function stepsHTML(o) {
    var st = statusOf(o);
    var idx = STATUS[st].step;
    return '<div class="order-steps">' + STEP_LABELS.map(function (label, i) {
      return '<div class="order-step ' + (i <= idx ? 'done' : '') + '"><span class="dot"></span><span>' + label + '</span></div>';
    }).join('') + '</div>';
  }

  function currentOrderCardHTML(o) {
    var st = statusOf(o);
    var meta = STATUS[st];
    var line1 = st === 'placed' ? 'سيتم تجهيز طلبك خلال دقائق' : 'سيتم التحديث خلال دقائق';
    var line2 = 'متوقع التوصيل ' + orderEtaText(o);
    return '<article class="order-card" data-action="order-detail" data-order="' + esc(o.order_number) + '">' +
      '<div class="order-thumb" style="background-image:url(\'' + esc(orderThumb(o)) + '\')"></div>' +
      '<span class="order-chev">' + ic('chevR') + '</span>' +
      '<div class="order-no"><span>رقم الطلب</span><b>#' + esc(o.order_number) + '</b></div>' +
      '<div class="order-info">' +
        '<div class="order-status"><span class="status-dot"></span><b>' + meta.label + '</b></div>' +
        '<div class="order-line">' + ic('clock') + '<span>' + line1 + '</span></div>' +
        '<div class="order-line">' + ic('truck') + '<span>' + line2 + '</span></div>' +
      '</div>' +
      stepsHTML(o) +
    '</article>';
  }

  function doneOrderCardHTML(o) {
    var st = statusOf(o);
    var cancelled = st === 'cancelled';
    var line = cancelled
      ? 'تم إلغاء الطلب في ' + formatLongDate(o.created_at)
      : 'تم التوصيل في ' + formatLongDate(o.created_at);
    return '<article class="order-card done ' + (cancelled ? 'cancelled' : '') + '" data-action="order-detail" data-order="' + esc(o.order_number) + '">' +
      '<div class="order-thumb" style="background-image:url(\'' + esc(orderThumb(o)) + '\')"></div>' +
      '<span class="order-chev">' + ic('chevR') + '</span>' +
      '<div class="order-no"><span>رقم الطلب</span><b>#' + esc(o.order_number) + '</b></div>' +
      '<div class="order-info">' +
        '<div class="order-status"><span class="status-check">' + ic(cancelled ? 'x' : 'check') + '</span><b>' + (cancelled ? 'تم إلغاء الطلب' : 'تم التوصيل') + '</b></div>' +
        '<div class="order-line">' + ic('calendar') + '<span>' + line + '</span></div>' +
        '<button class="reorder-btn" type="button" data-action="reorder" data-order="' + esc(o.order_number) + '">' + ic('refresh') + '<span>إعادة الطلب</span></button>' +
      '</div>' +
    '</article>';
  }

  function renderOrders() {
    var el = $('screen-orders');
    if (!el) return;
    var cur = currentOrders();
    var prev = previousOrders();
    var tab = state.ordersTab === 'previous' ? 'previous' : 'current';

    var html = '<section class="orders-hero" style="background-image:url(\'assets/banner-scooter.jpg\')">' +
      '<div class="promo-content">' +
        '<h3>طلباتك في الطريق</h3>' +
        '<p>نحن نجهز أفضل تجربة لك</p>' +
      '</div>' +
    '</section>';

    html += '<div class="seg">' +
      '<button type="button" class="' + (tab === 'current' ? 'active' : '') + '" data-action="orders-tab" data-tab="current"><span>الطلبات الحالية</span><span class="cnt">' + cur.length + '</span></button>' +
      '<button type="button" class="' + (tab === 'previous' ? 'active' : '') + '" data-action="orders-tab" data-tab="previous"><span>الطلبات السابقة</span></button>' +
    '</div>';

    if (tab === 'current') {
      if (!cur.length) {
        html += '<div class="empty">' +
          '<div class="empty-ico">' + ic('bag') + '</div>' +
          '<b>لا توجد طلبات جارية</b>' +
          '<p>عند إنشاء طلب جديد سيظهر هنا لتتابع حالته خطوة بخطوة.</p>' +
          '<button class="btn-primary" type="button" data-nav="products">' + ic('cart') + '<span>تسوق الآن</span></button>' +
        '</div>';
      } else {
        // تبويب «الطلبات الحالية» يعرض الطلبات الجارية أولاً ثم الطلبات المكتملة تحتها (كما في التصميم)
        html += '<div class="orders-list">' + cur.map(currentOrderCardHTML).join('') +
          prev.map(doneOrderCardHTML).join('') + '</div>';
      }
    } else {
      if (!prev.length) {
        html += '<div class="empty">' +
          '<div class="empty-ico">' + ic('clock') + '</div>' +
          '<b>لا توجد طلبات سابقة</b>' +
          '<p>ستظهر هنا الطلبات المكتملة والملغاة.</p>' +
        '</div>';
      } else {
        html += '<div class="orders-list">' + prev.map(doneOrderCardHTML).join('') + '</div>';
      }
    }

    html += '<section class="thanks-banner" style="background-image:url(\'assets/banner-thanks.jpg\')">' +
      '<div class="promo-content">' +
        '<h3>كل طلب يقربك<br>من تجربة أفضل</h3>' +
        '<p>شكراً لاختيارك ' + esc(state.settings.store_name || 'دار الأركيلة') + '</p>' +
        '<span class="thanks-heart">' + ic('heart') + '<span>نفتخر بثقتك</span></span>' +
      '</div>' +
    '</section>';

    el.innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /*  شاشة حسابي                                                        */
  /* ------------------------------------------------------------------ */
  var ACCT_TILES = [
    { label: 'معلوماتي الشخصية', cls: 'tile-purple', icon: 'user', do: 'profile' },
    { label: 'عناويني', cls: 'tile-orange', icon: 'pin', do: 'addresses' },
    { label: 'طرق الدفع', cls: 'tile-green', icon: 'card', do: 'payments' },
    { label: 'الإعدادات', cls: 'tile-blue', icon: 'gear', do: 'settings' }
  ];

  function renderAccount() {
    var el = $('screen-account');
    if (!el) return;
    var acc = state.account;
    var pts = Number(acc.points) || 0;
    var goal = Number(acc.goal) || POINTS_GOAL;
    var pct = Math.max(0, Math.min(100, Math.round(pts / goal * 100)));
    var tier = tierOf(pts);
    var contactLine = acc.email || acc.phone || 'أكمل بيانات ملفك الشخصي';

    var profileHtml = '<section class="profile-card" style="background-image:url(\'' + esc(CONTENT.profile_image || 'assets/account-hookah.jpg') + '\')">' +
      '<div class="profile-content">' +
        '<h2>' + esc(acc.name || 'زائر') + '</h2>' +
        '<div class="profile-email" dir="ltr">' + esc(contactLine) + '</div>' +
        '<div class="profile-stats">' +
          '<div class="profile-stat"><b>' + (Number(acc.totalOrders) || 0) + '</b><span>الطلبات</span></div>' +
          '<div class="profile-stat"><b>' + fmtNum(pts) + '</b><span>نقطة ولاء</span></div>' +
          '<div class="profile-stat"><b class="gold">' + tier + '</b><span>مستواك</span></div>' +
        '</div>' +
        '<button class="btn-edit" type="button" data-action="edit-profile"><span>تعديل الملف الشخصي</span>' + ic('edit') + '</button>' +
      '</div>' +
    '</section>';

    var loyaltyHtml = '<section class="loyalty-card" data-action="open-loyalty" role="button" tabindex="0" aria-label="نقاط الولاء">' +
      '<div class="loyalty-coin" style="background-image:url(\'' + esc(CONTENT.loyalty_image || 'assets/loyalty-coins.jpg') + '\')"></div>' +
      '<div class="loyalty-content">' +
        '<h3>' + esc(CONTENT.loyalty_title || 'نقاط الولاء') + '</h3>' +
        '<p>' + esc(CONTENT.loyalty_sub || '') + '</p>' +
        '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="loyalty-num"><b>' + fmtNum(pts) + '</b> <span>/ ' + fmtNum(goal) + '</span></div>' +
      '</div>' +
      '<span class="loyalty-chev">' + ic('chevR') + '</span>' +
    '</section>';

    var tilesHtml = '<h2 class="acct-section-title">إدارة الحساب</h2>' +
      '<div class="tiles tiles-4 acct-tiles">' +
        ACCT_TILES.map(function (t) {
          return '<button class="tile ' + t.cls + '" type="button" data-action="tile-action" data-do="' + t.do + '">' + ic(t.icon) + '<span>' + esc(t.label) + '</span></button>';
        }).join('') +
      '</div>';

    var addresses = state.addresses || [];
    var addressRows = addresses.length ? addresses.map(function (a) {
      return '<button class="acct-row" type="button" data-action="edit-address" data-id="' + esc(a.id) + '">' +
        '<span class="acct-icon">' + ic('pin') + '</span>' +
        '<span class="acct-main">' +
          '<span class="acct-title-line"><b>' + esc(a.label || 'عنوان') + '</b>' + (a.isDefault ? '<span class="acct-badge">العنوان الافتراضي</span>' : '') + '</span>' +
          '<span class="acct-sub">' + esc([a.details, a.city].filter(Boolean).join('، ')) + '</span>' +
        '</span>' +
        '<span class="acct-chev">' + ic('chevR') + '</span>' +
      '</button>';
    }).join('') : '<div class="acct-empty">لا توجد عناوين محفوظة بعد — أضف عنوانك الأول ليصلك الطلب بسرعة.</div>';
    var addressesHtml = '<h2 class="acct-section-title" id="acctAddresses">عناويني</h2>' +
      '<div class="acct-list">' + addressRows +
        '<button class="acct-row add-row" type="button" data-action="add-address">' +
          '<span class="add-plus">' + ic('plus') + '</span>' +
          '<span class="add-row-label">إضافة عنوان جديد</span>' +
        '</button>' +
      '</div>';

    var payments = state.payments || [];
    var paymentRows = payments.length ? payments.map(function (c) {
      var isMc = String(c.brand).toLowerCase().indexOf('master') !== -1 || c.brand === 'mc';
      return '<button class="acct-row" type="button" data-action="edit-payment" data-id="' + esc(c.id) + '">' +
        '<span class="visa-badge ' + (isMc ? 'mc' : '') + '">' + (isMc ? 'MC' : 'VISA') + '</span>' +
        '<span class="card-info"><b>•••• ' + esc(c.last4 || '0000') + '</b><small>تاريخ الانتهاء ' + esc(c.exp || '--/----') + '</small></span>' +
        '<span class="acct-chev">' + ic('chevR') + '</span>' +
      '</button>';
    }).join('') : '<div class="acct-empty">لا توجد بطاقات محفوظة — الدفع عند الاستلام متاح دائماً.</div>';
    var paymentsHtml = '<h2 class="acct-section-title" id="acctPayments">طرق الدفع</h2>' +
      '<div class="acct-list">' + paymentRows +
        '<button class="acct-row add-row" type="button" data-action="add-payment">' +
          '<span class="add-plus">' + ic('plus') + '</span>' +
          '<span class="add-row-label">إضافة طريقة دفع جديدة</span>' +
        '</button>' +
      '</div>' +
      '<div class="acct-foot-note">' + ic('info') + '<span>الدفع عند الاستلام متاح لجميع الطلبات. البطاقات المحفوظة تُستخدم للحفظ والعرض فقط ولا تتم أي عملية خصم إلكتروني.</span></div>';

    el.innerHTML = profileHtml + loyaltyHtml + tilesHtml + addressesHtml + paymentsHtml;
  }

  /* ------------------------------------------------------------------ */
  /*  النوافذ السفلية — أدوات عامة                                       */
  /* ------------------------------------------------------------------ */
  function openSheet(inner, name) {
    if (!sheetRoot) return;
    state.sheet = name || 'sheet';
    sheetRoot.innerHTML = '<div class="sheet-backdrop"><section class="sheet" role="dialog" aria-modal="true">' +
      '<div class="sheet-grab"></div>' + inner + '</section></div>';
    document.body.classList.add('no-scroll');
  }
  function closeSheet() {
    if (sheetRoot && sheetRoot.innerHTML) sheetRoot.innerHTML = '';
    document.body.classList.remove('no-scroll');
    state.sheet = null;
  }
  function sheetHead(title, sub) {
    return '<div class="sheet-head"><div><h3>' + title + '</h3>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      '<button class="sheet-close" type="button" data-action="close-sheet" aria-label="إغلاق">' + ic('x') + '</button></div>';
  }
  function waHref(text) {
    var digits = digitsOnly(state.settings.whatsapp_phone_display);
    if (digits.length < 8) return '';
    return 'https://wa.me/' + digits + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function igHref() {
    var handle = String(state.settings.instagram_handle || '').replace(/^@/, '').trim();
    return handle ? 'https://instagram.com/' + encodeURIComponent(handle) : '';
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة تفاصيل المنتج                                               */
  /* ------------------------------------------------------------------ */
  function openProductSheet(sku) {
    var p = getProduct(sku);
    if (!p) return;
    state.pd = { sku: sku, qty: 1 };
    openSheet(pdInnerHTML(p), 'product');
  }

  function pdInnerHTML(p) {
    var out = p.stock <= 0;
    var old = oldPriceOf(p), now = priceNow(p);
    var save = old ? Math.round((old - now) / old * 100) : 0;
    var r = ratingOf(p);
    var q = (state.pd && state.pd.sku === p.sku) ? state.pd.qty : 1;
    var stockBadge = out
      ? '<span class="pd-stock out">غير متوفر حالياً</span>'
      : (p.stock <= 5 ? '<span class="pd-stock low">آخر ' + p.stock + ' قطع</span>' : '<span class="pd-stock">متوفر · ' + p.stock + ' قطعة</span>');
    var specs = '';
    [['الفئة', catLabel(p.category)], ['الخامة', p.material], ['المقاس / المواصفات', p.size_or_specs], ['التوافق', p.compatibility], ['رقم المنتج', p.sku]].forEach(function (row) {
      if (row[1]) specs += '<div class="pd-spec"><span class="k">' + row[0] + '</span><span class="v">' + esc(row[1]) + '</span></div>';
    });
    var wa = waHref('أرغب بطلب: ' + p.name + ' (' + p.sku + ')');
    return '<div class="pd-hero" style="background-image:url(\'' + esc(imageOf(p)) + '\')">' +
        '<button class="pd-close" type="button" data-action="close-sheet" aria-label="إغلاق">' + ic('x') + '</button>' +
        (save > 0 ? '<span class="pd-badge">وفّر ' + save + '%</span>' : '') +
      '</div>' +
      '<div class="pd-brand">' + esc(p.brand || '') + '</div>' +
      '<h3 class="pd-title">' + esc(p.name) + '</h3>' +
      '<div class="pd-meta">' +
        '<div class="pd-rating">' + ic('star') + '<b>' + r.r + '</b><span class="pd-reviews">(' + r.c + ' تقييم)</span></div>' +
        stockBadge +
      '</div>' +
      '<div class="pd-price-row">' +
        '<span class="pd-price">' + money(now) + '</span>' +
        (old ? '<span class="pd-old">' + money(old) + '</span><span class="pd-save">توفير ' + fmtNum(old - now) + '</span>' : '') +
      '</div>' +
      (p.description ? '<p class="pd-desc">' + esc(p.description) + '</p>' : '') +
      '<div class="pd-specs">' + specs + '</div>' +
      '<div class="pd-buy-row">' +
        '<div class="pd-qty">' +
          '<button type="button" data-action="pd-dec" id="pdDec" aria-label="تقليل الكمية"' + (q <= 1 ? ' disabled' : '') + '>' + ic('minus') + '</button>' +
          '<b id="pdQty">' + q + '</b>' +
          '<button type="button" data-action="pd-inc" id="pdInc" aria-label="زيادة الكمية"' + (out || q >= p.stock ? ' disabled' : '') + '>' + ic('plus') + '</button>' +
        '</div>' +
        '<button class="btn-primary" type="button" data-action="pd-add" data-sku="' + esc(p.sku) + '" id="pdAdd"' + (out ? ' disabled' : '') + '>' +
          ic('cart') + '<span id="pdAddTxt">' + (out ? 'غير متوفر حالياً' : 'أضف إلى السلة') + '</span>' +
        '</button>' +
      '</div>' +
      (out ? '' : '<div class="pd-total-line" id="pdTotalLine">الإجمالي: <b>' + plainMoney(now * q) + '</b></div>') +
      (wa ? '<a class="btn-ghost btn-block pd-wa" href="' + esc(wa) + '" target="_blank" rel="noopener">' + ic('whatsapp') + '<span>اطلب عبر واتساب</span></a>' : '');
  }

  function syncPdQty() {
    if (!state.pd) return;
    var p = getProduct(state.pd.sku);
    if (!p) return;
    var q = state.pd.qty, now = priceNow(p);
    var qEl = $('pdQty'), dec = $('pdDec'), inc = $('pdInc'), total = $('pdTotalLine');
    if (qEl) qEl.textContent = q;
    if (dec) dec.disabled = q <= 1;
    if (inc) inc.disabled = q >= p.stock;
    if (total) total.innerHTML = 'الإجمالي: <b>' + plainMoney(now * q) + '</b>';
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة الكوبون                                                     */
  /* ------------------------------------------------------------------ */
  var COUPONS = { ARKILA10: 10, WELCOME15: 15, SUMMER20: 20 };

  function openCouponSheet(errMsg) {
    var applied = state.coupon;
    var codes = Object.keys(COUPONS);
    var hintHtml = codes.length
      ? '<div class="form-hint">أكواد متاحة: ' + codes.slice(0, 6).map(function (c) {
          return '<code>' + esc(c) + '</code> خصم ' + COUPONS[c] + '%';
        }).join(' · ') + '</div>'
      : '';
    var html = sheetHead('كوبون الخصم', 'أدخل رمز الكوبون للاستفادة من الخصم') +
      (applied
        ? '<div class="tip-card tip-ok">' + ic('checkCircle') + '<span>الكوبون المفعّل: <b>' + esc(applied.code) + '</b> — خصم ' + applied.percent + '%</span></div>'
        : '') +
      '<div class="field"><label for="couponInput">رمز الكوبون</label>' +
        '<input id="couponInput" type="text" dir="ltr" placeholder="' + (codes[0] ? 'مثال: ' + esc(codes[0]) : 'رمز الكوبون') + '" value="' + esc(applied ? applied.code : '') + '" autocomplete="off" />' +
      '</div>' +
      '<div class="form-error' + (errMsg ? ' show' : '') + '" id="couponError">' + esc(errMsg || '') + '</div>' +
      hintHtml +
      '<div class="sheet-actions">' +
        '<button class="btn-primary" type="button" data-action="apply-coupon">' + ic('check') + '<span>تطبيق الكوبون</span></button>' +
        (applied
          ? '<button class="btn-ghost" type="button" data-action="remove-coupon">إزالة</button>'
          : '<button class="btn-ghost" type="button" data-action="close-sheet">إلغاء</button>') +
      '</div>';
    openSheet(html, 'coupon');
    var inp = $('couponInput');
    if (inp) setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } }, 80);
  }

  function applyCoupon() {
    var code = val('couponInput').toUpperCase().replace(/\s+/g, '');
    if (!code) { openCouponSheet('يرجى إدخال رمز الكوبون.'); return; }
    if (!COUPONS[code]) { openCouponSheet('رمز الكوبون غير صحيح أو منتهي الصلاحية.'); return; }
    state.coupon = { code: code, percent: COUPONS[code] };
    saveState();
    closeSheet();
    renderCart();
    toast('تم تطبيق الكوبون — خصم ' + COUPONS[code] + '%');
  }

  function removeCoupon() {
    state.coupon = null;
    saveState();
    closeSheet();
    renderCart();
    toast('تمت إزالة الكوبون');
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة إتمام الطلب                                                 */
  /* ------------------------------------------------------------------ */
  function openCheckout() {
    var items = cartItems();
    if (!items.length) { toast('سلة التسوق فارغة'); return; }
    var t = calcTotals();
    var acc = state.account;
    var defAddr = state.addresses.filter(function (a) { return a.isDefault; })[0] || state.addresses[0];
    var itemsMini = items.map(function (it) {
      return '<div class="co-item"><span>' + it.qty + ' × ' + esc(it.p.name) + '</span><b>' + money(priceNow(it.p) * it.qty) + '</b></div>';
    }).join('');
    var html = sheetHead('إتمام الطلب', 'أكمل بيانات التوصيل لتأكيد طلبك') +
      '<div class="field"><label for="coName">الاسم الكامل</label><input id="coName" type="text" value="' + esc(acc.name === 'زائر' ? '' : acc.name) + '" placeholder="مثال: أحمد عبدالله" autocomplete="name" /></div>' +
      '<div class="field-row">' +
        '<div class="field"><label for="coPhone">رقم الهاتف</label><input id="coPhone" type="tel" dir="ltr" value="' + esc(acc.phone || '') + '" placeholder="07XXXXXXXXX" autocomplete="tel" /></div>' +
        '<div class="field"><label for="coCity">المدينة / المحافظة</label><input id="coCity" type="text" value="' + esc(acc.city || 'بغداد') + '" placeholder="بغداد" /></div>' +
      '</div>' +
      '<div class="field"><label for="coAddress">العنوان بالتفصيل</label><textarea id="coAddress" placeholder="المنطقة، الشارع، أقرب نقطة دالة...">' + esc((defAddr && defAddr.details) || acc.address || '') + '</textarea></div>' +
      '<div class="field"><label for="coNotes">ملاحظات الطلب (اختياري)</label><input id="coNotes" type="text" placeholder="مثال: التوصيل بعد الخامسة مساءً" /></div>' +
      '<div class="tip-card">' + ic('truck') + ' <span><b>الدفع عند الاستلام</b> — سنتواصل معك هاتفياً لتأكيد الطلب. سيتم إرسال الطلب مباشرة إلى إدارة المتجر.</span></div>' +
      '<div class="summary-card" style="margin-top:0">' +
        '<div class="summary-head">' + ic('receipt') + '<b>ملخص الطلب (' + t.count + ' منتج)</b></div>' +
        itemsMini +
        '<div class="sum-row"><span class="lbl">المجموع الفرعي</span><span class="val">' + money(t.subtotal) + '</span></div>' +
        '<div class="sum-row"><span class="lbl">رسوم التوصيل</span>' + (t.delivery === 0 ? '<span class="val free">مجاناً</span>' : '<span class="val">' + money(t.delivery) + '</span>') + '</div>' +
        (t.discount > 0 ? '<div class="sum-row"><span class="lbl">الخصم (' + esc(state.coupon.code) + ')</span><span class="val disc">- ' + money(t.discount) + '</span></div>' : '') +
        '<div class="sum-divider"></div>' +
        '<div class="sum-total"><span class="lbl">الإجمالي</span><span class="val">' + money(t.total) + '</span></div>' +
      '</div>' +
      '<div class="form-error" id="coError"></div>' +
      '<div class="sheet-actions">' +
        '<button class="btn-primary" type="button" data-action="submit-order" id="btnSubmitOrder">' + ic('shield') + '<span id="coBtnTxt">تأكيد الطلب</span></button>' +
        '<button class="btn-ghost" type="button" data-action="close-sheet">رجوع</button>' +
      '</div>';
    openSheet(html, 'checkout');
  }

  function finalizeOrder(b) {
    return {
      order_number: String(b.order_number),
      created_at: new Date().toISOString(),
      status: b.status || 'placed',
      items: (b.items || []).map(function (it) {
        var p = it.p || getProduct(it.sku) || {};
        var qty = Number(it.qty) || 1;
        return {
          sku: it.sku || p.sku, name: p.name || it.name || '', brand: p.brand || '', qty: qty,
          unit_price: (it.unit_price != null ? Number(it.unit_price) : priceNow(p)),
          image: it.image || (p.sku ? imageOf(p) : '')
        };
      }),
      subtotal: Number(b.subtotal) || 0,
      delivery_fee: Number(b.delivery_fee) || 0,
      discount: Number(b.discount) || 0,
      total_amount: Number(b.total_amount) || 0,
      currency: b.currency || currency(),
      customer_name: b.customer_name || '', phone: b.phone || '', city: b.city || '', address: b.address || '',
      notes: b.notes || '', coupon: b.coupon || '', demo: !!b.demo
    };
  }

  async function submitOrder() {
    if (state.submitting) return;
    var name = val('coName'), phone = val('coPhone'), city = val('coCity'), address = val('coAddress'), notes = val('coNotes');
    var errs = [];
    if (name.length < 2) errs.push('يرجى إدخال الاسم الكامل.');
    var digits = digitsOnly(phone);
    if (!/^(0?7\d{9}|9647\d{9})$/.test(digits)) errs.push('رقم الهاتف غير صحيح — أدخل رقماً عراقياً مثل 07701234567.');
    if (city.length < 2) errs.push('يرجى إدخال المدينة أو المحافظة.');
    if (address.length < 5) errs.push('يرجى إدخال العنوان بالتفصيل.');
    var errEl = $('coError');
    if (errs.length) {
      if (errEl) { errEl.innerHTML = errs.map(esc).join('<br>'); errEl.classList.add('show'); }
      return;
    }
    if (errEl) errEl.classList.remove('show');

    var items = cartItems();
    if (!items.length) { closeSheet(); toast('سلة التسوق فارغة'); return; }
    var t = calcTotals();
    var couponCode = state.coupon ? state.coupon.code : '';
    var btn = $('btnSubmitOrder'), btnTxt = $('coBtnTxt');
    state.submitting = true;
    if (btn) btn.disabled = true;
    if (btnTxt) btnTxt.textContent = 'جارٍ تأكيد الطلب...';

    var order = null;
    try {
      var sUrl = supabaseBase(), sKey = supabaseKey();
      var done = false;
      if (sUrl && sKey) {
        var sbPayload = {
          customer_name: name, phone: phone, city: city, address: address, notes: notes,
          coupon: couponCode || '',
          items: items.map(function (it) {
            return {
              sku: it.p.sku, name: it.p.name, brand: it.p.brand || '', qty: it.qty,
              unit_price: priceNow(it.p), image: imageOf(it.p)
            };
          }),
          subtotal: t.subtotal, delivery_fee: t.delivery, discount: t.discount, total_amount: t.total, currency: currency()
        };
        var sres = await requestJson(sUrl + '/rest/v1/rpc/store_place_order', {
          method: 'POST',
          headers: {
            'apikey': sKey, 'Authorization': 'Bearer ' + sKey,
            'Content-Type': 'application/json', 'Accept': 'application/json'
          },
          body: JSON.stringify({ payload: sbPayload })
        }, 15000);
        var sd = sres.data || {};
        if (sres.ok && sd.ok !== false && sd.order_number != null) {
          order = finalizeOrder({
            order_number: String(sd.order_number),
            status: sd.status || 'placed',
            subtotal: t.subtotal, delivery_fee: t.delivery, discount: t.discount, total_amount: t.total,
            currency: sd.currency || currency(),
            customer_name: name, phone: phone, city: city, address: address, notes: notes,
            items: items, coupon: couponCode || '', demo: false
          });
          done = true;
        } else {
          throw new Error(sd.message || sd.error || ('تعذّر إنشاء الطلب (رمز ' + sres.status + ')'));
        }
      }
      if (!done && state.isLive && state.base) {
        var payload = {
          customer_name: name, phone: phone, city: city, address: address, notes: notes,
          items: items.map(function (it) { return { sku: it.p.sku, qty: it.qty }; })
        };
        var orderBody = JSON.stringify(payload);
        var r;
        try {
          r = await requestJson(state.base + '/webhook/website-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: orderBody
          }, 15000);
        } catch (netErr) {
          r = await requestJson(state.base + '/webhook/website-order', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'Accept': 'application/json' },
            body: orderBody
          }, 15000);
        }
        var d = r.data || {};
        if (!r.ok || d.ok === false || (!d.ok && d.order_number == null)) {
          throw new Error(d.error || ('تعذّر إنشاء الطلب (رمز ' + r.status + ')'));
        }
        order = finalizeOrder({
          order_number: String(d.order_number != null ? d.order_number : ('ORD-' + Date.now())),
          status: 'placed',
          subtotal: (d.subtotal != null && isFinite(Number(d.subtotal))) ? Number(d.subtotal) : t.subtotal,
          delivery_fee: (d.delivery_fee != null && isFinite(Number(d.delivery_fee))) ? Number(d.delivery_fee) : t.delivery,
          discount: (d.discount != null && isFinite(Number(d.discount))) ? Number(d.discount) : 0,
          total_amount: (d.total_amount != null && isFinite(Number(d.total_amount))) ? Number(d.total_amount) : t.total,
          currency: d.currency || currency(),
          customer_name: name, phone: phone, city: city, address: address, notes: notes,
          items: items, coupon: '', demo: false
        });
        done = true;
      }
      if (!done) {
        await new Promise(function (res) { setTimeout(res, 650); });
        order = finalizeOrder({
          order_number: nextDemoOrderNumber(), status: 'preparing',
          subtotal: t.subtotal, delivery_fee: t.delivery, discount: t.discount, total_amount: t.total, currency: currency(),
          customer_name: name, phone: phone, city: city, address: address, notes: notes,
          items: items, coupon: couponCode, demo: true
        });
      }
    } catch (err) {
      state.submitting = false;
      if (btn) btn.disabled = false;
      if (btnTxt) btnTxt.textContent = 'تأكيد الطلب';
      if (errEl) {
        errEl.innerHTML = 'تعذّر إرسال الطلب: ' + esc(err && err.message ? err.message : 'خطأ غير معروف') + '<br>تحقق من اتصالك ثم أعد المحاولة.';
        errEl.classList.add('show');
      }
      return;
    }

    state.submitting = false;
    state.cart = [];
    state.coupon = null;
    state.account.totalOrders = (Number(state.account.totalOrders) || 0) + 1;
    state.account.points = (Number(state.account.points) || 0) + Math.floor(Number(order.total_amount || 0) / 1000) * POINTS_PER_1000;
    state.account.name = name;
    state.account.phone = phone;
    state.account.city = city;
    state.account.address = address;
    state.orders.unshift(order);
    state.ordersTab = 'current';
    saveState();
    renderScreen(state.screen);
    showSuccessSheet(order);
  }

  function showSuccessSheet(order) {
    var rows = '<div class="r"><span>رقم الطلب</span><b class="no">#' + esc(order.order_number) + '</b></div>' +
      '<div class="r"><span>طريقة الدفع</span><b>عند الاستلام</b></div>' +
      '<div class="r"><span>المجموع الفرعي</span><b>' + plainMoney(order.subtotal) + '</b></div>' +
      '<div class="r"><span>رسوم التوصيل</span><b>' + (Number(order.delivery_fee) === 0 ? 'مجاناً' : plainMoney(order.delivery_fee)) + '</b></div>' +
      (Number(order.discount) > 0 ? '<div class="r"><span>الخصم</span><b>- ' + plainMoney(order.discount) + '</b></div>' : '') +
      '<div class="r"><span>الإجمالي</span><b class="total">' + plainMoney(order.total_amount) + '</b></div>';
    var html = '<div class="success-sheet">' +
      '<div class="success-ico">' + ic('check') + '</div>' +
      '<h2>تم تأكيد طلبك بنجاح!</h2>' +
      '<p>شكراً لك ' + esc(order.customer_name) + '! سنتواصل معك هاتفياً لتأكيد موعد التوصيل.</p>' +
      '<div class="success-order-box">' + rows + '</div>' +
      '<div class="success-actions">' +
        '<button class="btn-primary btn-block" type="button" data-action="success-track">' + ic('truck') + '<span>تتبع الطلب</span></button>' +
        '<button class="btn-ghost btn-block" type="button" data-action="success-shop">متابعة التسوق</button>' +
      '</div>' +
    '</div>';
    openSheet(html, 'success');
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة تفاصيل الطلب                                                */
  /* ------------------------------------------------------------------ */
  function openOrderSheet(num) {
    var o = findOrder(num);
    if (!o) return;
    var st = statusOf(o);
    var meta = STATUS[st];
    var isDone = !meta.active;
    var cancelled = st === 'cancelled';

    var itemsHtml = (o.items || []).map(function (it) {
      var p = getProduct(it.sku);
      var img = it.image || (p ? imageOf(p) : 'assets/p-bag.jpg');
      var unit = it.unit_price != null ? Number(it.unit_price) : (p ? priceNow(p) : 0);
      var qty = Number(it.qty) || 1;
      return '<div class="od-item">' +
        '<div class="od-thumb" style="background-image:url(\'' + esc(img) + '\')"></div>' +
        '<div class="od-main"><b>' + esc(it.name || (p ? p.name : '')) + '</b><small>الكمية: ' + qty + ' × ' + plainMoney(unit) + '</small></div>' +
        '<div class="od-price">' + plainMoney(unit * qty) + '</div>' +
      '</div>';
    }).join('');

    var totals = '<div class="summary-card" style="margin-top:10px">' +
      '<div class="sum-row"><span class="lbl">المجموع الفرعي</span><span class="val">' + money(o.subtotal) + '</span></div>' +
      '<div class="sum-row"><span class="lbl">رسوم التوصيل</span>' + (Number(o.delivery_fee) === 0 ? '<span class="val free">مجاناً</span>' : '<span class="val">' + money(o.delivery_fee) + '</span>') + '</div>' +
      (Number(o.discount) > 0 ? '<div class="sum-row"><span class="lbl">الخصم' + (o.coupon ? ' (' + esc(o.coupon) + ')' : '') + '</span><span class="val disc">- ' + money(o.discount) + '</span></div>' : '') +
      '<div class="sum-divider"></div>' +
      '<div class="sum-total"><span class="lbl">المجموع الكلي</span><span class="val">' + money(o.total_amount) + '</span></div>' +
    '</div>';

    var badge = isDone
      ? '<span class="status-check"' + (cancelled ? ' style="background:linear-gradient(135deg,#E06A5E,#B83A2D);box-shadow:0 0 12px rgba(184,58,45,.35)"' : '') + '>' + ic(cancelled ? 'x' : 'check') + '</span>'
      : '<span class="status-dot"></span>';
    var statusBox = '<div class="od-status">' +
      '<div class="order-status">' + badge + '<b>' + meta.label + '</b></div>' +
      (meta.sub ? '<div class="order-line">' + ic('clock') + '<span>' + meta.sub + '</span></div>' : '') +
      (!isDone && !cancelled ? '<div class="order-line">' + ic('truck') + '<span>متوقع التوصيل ' + orderEtaText(o) + '</span></div>' : '') +
    '</div>';
    var steps = (!isDone && !cancelled) ? '<div class="od-steps">' + stepsHTML(o) + '</div>' : '';

    var waOrder = waHref('استفسار عن الطلب #' + o.order_number);
    var addressLine = [o.city, o.address].filter(Boolean).join('، ');

    var html = sheetHead('تفاصيل الطلب', '#' + esc(o.order_number) + ' · ' + formatLongDate(o.created_at) + ' · ' + formatTime(o.created_at)) +
      statusBox + steps +
      '<div class="acct-section-title" style="margin-top:14px">المنتجات</div>' +
      '<div class="od-items">' + itemsHtml + '</div>' + totals +
      '<div class="acct-section-title" style="margin-top:14px">معلومات التوصيل</div>' +
      '<div class="od-meta">' +
        '<div class="r">' + ic('user') + '<span><b>' + esc(o.customer_name || '') + '</b></span></div>' +
        (o.phone ? '<div class="r">' + ic('info') + '<span><b dir="ltr">' + esc(o.phone) + '</b></span></div>' : '') +
        (addressLine ? '<div class="r">' + ic('pin') + '<span><b>' + esc(addressLine) + '</b></span></div>' : '') +
        (o.notes ? '<div class="r">' + ic('edit') + '<span><b>' + esc(o.notes) + '</b></span></div>' : '') +
      '</div>' +
      '<div class="sheet-actions">' +
        (isDone && !cancelled ? '<button class="btn-primary" type="button" data-action="reorder" data-order="' + esc(o.order_number) + '">' + ic('refresh') + '<span>إعادة الطلب</span></button>' : '') +
        (waOrder ? '<a class="btn-ghost" href="' + esc(waOrder) + '" target="_blank" rel="noopener" style="text-decoration:none">' + ic('whatsapp') + '<span>واتساب</span></a>' : '') +
        '<button class="btn-ghost" type="button" data-action="close-sheet">إغلاق</button>' +
      '</div>';
    openSheet(html, 'order');
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة الملف الشخصي                                                */
  /* ------------------------------------------------------------------ */
  function openProfileForm() {
    var acc = state.account;
    var html = sheetHead('الملف الشخصي', 'حدّث معلوماتك الشخصية') +
      '<div class="field"><label for="pfName">الاسم الكامل</label><input id="pfName" type="text" value="' + esc(acc.name === 'زائر' ? '' : acc.name) + '" placeholder="الاسم الكامل" autocomplete="name" /></div>' +
      '<div class="field"><label for="pfEmail">البريد الإلكتروني</label><input id="pfEmail" type="email" dir="ltr" value="' + esc(acc.email || '') + '" placeholder="name@example.com" autocomplete="email" /></div>' +
      '<div class="field"><label for="pfPhone">رقم الهاتف</label><input id="pfPhone" type="tel" dir="ltr" value="' + esc(acc.phone || '') + '" placeholder="07XXXXXXXXX" autocomplete="tel" /></div>' +
      '<div class="field"><label for="pfCity">المدينة / المحافظة</label><input id="pfCity" type="text" value="' + esc(acc.city || 'بغداد') + '" placeholder="بغداد" /></div>' +
      '<div class="form-error" id="pfError"></div>' +
      '<div class="sheet-actions">' +
        '<button class="btn-primary" type="button" data-action="save-profile">' + ic('check') + '<span>حفظ التغييرات</span></button>' +
        '<button class="btn-ghost" type="button" data-action="close-sheet">إلغاء</button>' +
      '</div>';
    openSheet(html, 'profile');
  }

  function saveProfile() {
    var name = val('pfName'), email = val('pfEmail'), phone = val('pfPhone'), city = val('pfCity');
    var errs = [];
    if (name.length < 2) errs.push('يرجى إدخال الاسم الكامل.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.push('صيغة البريد الإلكتروني غير صحيحة.');
    if (phone && !/^(0?7\d{9}|9647\d{9})$/.test(digitsOnly(phone))) errs.push('رقم الهاتف غير صحيح — أدخل رقماً عراقياً مثل 07701234567.');
    var e = $('pfError');
    if (errs.length) {
      if (e) { e.innerHTML = errs.map(esc).join('<br>'); e.classList.add('show'); }
      return;
    }
    state.account.name = name;
    state.account.email = email;
    state.account.phone = phone;
    state.account.city = city || 'بغداد';
    saveState();
    closeSheet();
    renderAccount();
    toast('تم حفظ الملف الشخصي');
  }

  /* ------------------------------------------------------------------ */
  /*  نوافذ العناوين                                                    */
  /* ------------------------------------------------------------------ */
  function openAddressForm(id) {
    var editing = id ? state.addresses.filter(function (a) { return a.id === id; })[0] : null;
    var a = editing || { label: '', details: '', city: state.account.city || 'بغداد', isDefault: !state.addresses.length };
    var html = sheetHead(editing ? 'تعديل العنوان' : 'إضافة عنوان جديد', editing ? 'حدّث تفاصيل العنوان أو احذفه' : 'أضف عنواناً ليصلك طلبك بسرعة') +
      '<div class="field"><label for="adLabel">اسم العنوان</label><input id="adLabel" type="text" value="' + esc(a.label) + '" placeholder="مثال: المنزل، العمل..." /></div>' +
      '<div class="field"><label for="adDetails">العنوان بالتفصيل</label><textarea id="adDetails" placeholder="المنطقة، الشارع، رقم البناية، أقرب نقطة دالة...">' + esc(a.details) + '</textarea></div>' +
      '<div class="field"><label for="adCity">المدينة / المحافظة</label><input id="adCity" type="text" value="' + esc(a.city) + '" placeholder="بغداد" /></div>' +
      '<label class="toggle-row"><span class="tr-txt"><b>العنوان الافتراضي</b><small>يُستخدم تلقائياً عند إتمام الطلب</small></span>' +
        '<input type="checkbox" id="adDefault" ' + (a.isDefault ? 'checked' : '') + ' /><span class="toggle-ui"></span></label>' +
      '<div class="form-error" id="adError"></div>' +
      '<div class="sheet-actions">' +
        '<button class="btn-primary" type="button" data-action="save-address" data-id="' + esc(editing ? editing.id : '') + '">' + ic('check') + '<span>حفظ العنوان</span></button>' +
        (editing
          ? '<button class="btn-ghost" type="button" data-action="delete-address" data-id="' + esc(editing.id) + '" style="color:#A32A1E;border-color:rgba(184,58,45,.32)">حذف</button>'
          : '<button class="btn-ghost" type="button" data-action="close-sheet">إلغاء</button>') +
      '</div>';
    openSheet(html, 'address');
  }

  function saveAddress(id) {
    var label = val('adLabel') || 'عنوان', details = val('adDetails'), city = val('adCity') || 'بغداد';
    var defEl = $('adDefault');
    var def = !!(defEl && defEl.checked);
    var e = $('adError');
    if (details.length < 5) {
      if (e) { e.textContent = 'يرجى إدخال العنوان بالتفصيل (5 أحرف على الأقل).'; e.classList.add('show'); }
      return;
    }
    if (id) {
      var item = state.addresses.filter(function (x) { return x.id === id; })[0];
      if (item) {
        item.label = label; item.details = details; item.city = city;
        if (def) {
          state.addresses.forEach(function (x) { x.isDefault = false; });
          item.isDefault = true;
        } else if (item.isDefault) {
          item.isDefault = false;
        }
      }
    } else {
      var fresh = { id: uid('addr-'), label: label, details: details, city: city, isDefault: def || !state.addresses.length };
      if (fresh.isDefault) state.addresses.forEach(function (x) { x.isDefault = false; });
      state.addresses.push(fresh);
    }
    if (state.addresses.length && !state.addresses.some(function (x) { return x.isDefault; })) {
      state.addresses[0].isDefault = true;
    }
    saveState();
    closeSheet();
    renderAccount();
    toast('تم حفظ العنوان');
  }

  function deleteAddress(id) {
    state.addresses = state.addresses.filter(function (x) { return x.id !== id; });
    if (state.addresses.length && !state.addresses.some(function (x) { return x.isDefault; })) {
      state.addresses[0].isDefault = true;
    }
    saveState();
    closeSheet();
    renderAccount();
    toast('تم حذف العنوان');
  }

  /* ------------------------------------------------------------------ */
  /*  نوافذ طرق الدفع                                                   */
  /* ------------------------------------------------------------------ */
  function openPaymentForm(id) {
    var editing = id ? state.payments.filter(function (c) { return c.id === id; })[0] : null;
    var html = sheetHead(editing ? 'تعديل طريقة الدفع' : 'إضافة طريقة دفع جديدة', 'البطاقات تُحفظ بشكل مقنّع على جهازك فقط') +
      (editing
        ? '<div class="tip-card">' + ic('card') + '<span>البطاقة الحالية: <b>' + (String(editing.brand).indexOf('master') !== -1 ? 'Mastercard' : 'VISA') + ' •••• ' + esc(editing.last4) + '</b> — تنتهي ' + esc(editing.exp) + '</span></div>'
        : '') +
      '<div class="field"><label for="payBrand">نوع البطاقة</label><select id="payBrand">' +
        '<option value="visa"' + (!editing || editing.brand !== 'mastercard' ? ' selected' : '') + '>VISA</option>' +
        '<option value="mastercard"' + (editing && editing.brand === 'mastercard' ? ' selected' : '') + '>Mastercard</option>' +
      '</select></div>' +
      '<div class="field"><label for="payNumber">رقم البطاقة' + (editing ? ' (اتركه فارغاً للإبقاء على الحالية)' : '') + '</label>' +
        '<input id="payNumber" type="text" inputmode="numeric" dir="ltr" maxlength="19" placeholder="0000 0000 0000 0000" autocomplete="off" /></div>' +
      '<div class="field-row">' +
        '<div class="field"><label for="payExp">تاريخ الانتهاء</label><input id="payExp" type="text" dir="ltr" maxlength="7" placeholder="MM/YYYY" value="' + esc(editing ? editing.exp : '') + '" autocomplete="off" /></div>' +
        '<div class="field"><label for="payHolder">اسم حامل البطاقة (اختياري)</label><input id="payHolder" type="text" value="' + esc(editing ? (editing.holder || '') : '') + '" placeholder="الاسم على البطاقة" /></div>' +
      '</div>' +
      '<div class="tip-card">' + ic('shield') + '<span>لا تتم أي عملية دفع إلكتروني — الدفع عند الاستلام متاح لجميع الطلبات، ونحفظ آخر 4 أرقام فقط للعرض.</span></div>' +
      '<div class="form-error" id="payError"></div>' +
      '<div class="sheet-actions">' +
        '<button class="btn-primary" type="button" data-action="save-payment" data-id="' + esc(editing ? editing.id : '') + '">' + ic('check') + '<span>حفظ البطاقة</span></button>' +
        (editing
          ? '<button class="btn-ghost" type="button" data-action="delete-payment" data-id="' + esc(editing.id) + '" style="color:#A32A1E;border-color:rgba(184,58,45,.32)">حذف</button>'
          : '<button class="btn-ghost" type="button" data-action="close-sheet">إلغاء</button>') +
      '</div>';
    openSheet(html, 'payment');
    var num = $('payNumber');
    if (num) num.addEventListener('input', function () {
      var d = digitsOnly(num.value).slice(0, 16);
      num.value = d.replace(/(.{4})/g, '$1 ').trim();
    });
    var exp = $('payExp');
    if (exp) exp.addEventListener('input', function () {
      var d = digitsOnly(exp.value).slice(0, 6);
      exp.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    });
  }

  function savePayment(id) {
    var brand = val('payBrand') || 'visa';
    var numDigits = digitsOnly(val('payNumber'));
    var exp = val('payExp');
    var holder = val('payHolder');
    var existing = id ? state.payments.filter(function (c) { return c.id === id; })[0] : null;
    var errs = [];
    if (!existing || numDigits) {
      if (numDigits.length !== 16) errs.push('رقم البطاقة يجب أن يتكون من 16 رقماً.');
    }
    if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(exp)) errs.push('تاريخ الانتهاء غير صحيح — استخدم الصيغة MM/YYYY.');
    var e = $('payError');
    if (errs.length) {
      if (e) { e.innerHTML = errs.map(esc).join('<br>'); e.classList.add('show'); }
      return;
    }
    if (existing) {
      existing.brand = brand; existing.exp = exp; existing.holder = holder;
      if (numDigits) existing.last4 = numDigits.slice(-4);
    } else {
      state.payments.push({ id: uid('pay-'), brand: brand, last4: numDigits.slice(-4), exp: exp, holder: holder });
    }
    saveState();
    closeSheet();
    renderAccount();
    toast('تم حفظ طريقة الدفع');
  }

  function deletePayment(id) {
    state.payments = state.payments.filter(function (c) { return c.id !== id; });
    saveState();
    closeSheet();
    renderAccount();
    toast('تم حذف طريقة الدفع');
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة نقاط الولاء                                                 */
  /* ------------------------------------------------------------------ */
  function openLoyaltySheet() {
    var acc = state.account;
    var pts = Number(acc.points) || 0, goal = Number(acc.goal) || POINTS_GOAL;
    var pct = Math.max(0, Math.min(100, Math.round(pts / goal * 100)));
    var canRedeem = pts >= goal;
    var html = sheetHead(CONTENT.loyalty_title || 'نقاط الولاء', tierOf(pts) + ' · ' + fmtNum(pts) + ' نقطة') +
      '<div class="loyalty-sheet-top">' +
        '<div class="loyalty-big"><b>' + fmtNum(pts) + '</b><span>نقطة</span></div>' +
        '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="loyalty-num"><b>' + fmtNum(pts) + '</b> <span>/ ' + fmtNum(goal) + '</span></div>' +
      '</div>' +
      '<div class="acct-section-title" style="margin-top:14px">كيف تجمع النقاط؟</div>' +
      '<div class="info-list">' +
        '<div class="info-line"><span class="k">الشراء</span><span class="v">تحصل على نقطة واحدة مقابل كل 1,000 ' + esc(currency()) + ' من قيمة طلبك.</span></div>' +
        '<div class="info-line"><span class="k">المستويات</span><span class="v">برونزي (0 - 149) · فضي (150 - 299) · ذهبي (300 فأكثر).</span></div>' +
        '<div class="info-line"><span class="k">المكافأة</span><span class="v">عند وصولك ' + fmtNum(goal) + ' نقطة يمكنك استبدالها بكوبون خصم 15% على طلبك القادم.</span></div>' +
      '</div>' +
      (canRedeem
        ? '<button class="btn-primary btn-block" type="button" data-action="redeem-points">' + ic('gift') + '<span>استبدال ' + fmtNum(goal) + ' نقطة بكوبون خصم 15%</span></button>'
        : '<div class="tip-card">تحتاج ' + fmtNum(Math.max(0, goal - pts)) + ' نقطة إضافية للحصول على أول مكافأة. أكمل طلباً جديداً لزيادة نقاطك.</div>') +
      '<div class="sheet-actions"><button class="btn-ghost btn-block" type="button" data-action="close-sheet">إغلاق</button></div>';
    openSheet(html, 'loyalty');
  }

  function redeemPoints() {
    var goal = Number(state.account.goal) || POINTS_GOAL;
    if ((Number(state.account.points) || 0) < goal) { toast('نقاطك غير كافية بعد'); return; }
    state.account.points = (Number(state.account.points) || 0) - goal;
    state.coupon = { code: 'LOYAL15', percent: 15 };
    saveState();
    closeSheet();
    renderAccount();
    if (state.screen === 'cart') renderCart();
    toast('تم إنشاء كوبون خصم 15% — الكود LOYAL15');
  }

  /* ------------------------------------------------------------------ */
  /*  القوائم السريعة والأقسام غير المتاحة                              */
  /* ------------------------------------------------------------------ */
  function openQuickLists() {
    var lastDelivered = previousOrders().filter(function (o) { return statusOf(o) === 'delivered'; })[0];
    var opts = [
      { label: 'الأكثر مبيعاً', desc: 'أفضل المنتجات طلباً من عملائنا', icon: 'star', cat: 'all' },
      { label: 'عروض خاصة', desc: 'منتجات عليها خصومات حالياً', icon: 'flame', cat: 'offers' },
      { label: 'أراكيل فاخرة', desc: 'تشكيلة الأراكيل الكاملة', icon: 'hookah', cat: 'hookahs' },
      { label: 'فحم ومستلزمات الحرق', desc: 'فحم طبيعي ومنظمات حرارة', icon: 'coal', cat: 'charcoal' }
    ];
    var html = sheetHead('قوائم سريعة', 'اختر قائمتك الجاهزة وتصفح بسرعة') +
      '<div class="option-list">' +
        opts.map(function (o) {
          return '<button class="option quick-opt" type="button" data-action="quick-go" data-cat="' + o.cat + '">' +
            '<span class="quick-ico">' + ic(o.icon) + '</span>' +
            '<span class="quick-txt"><b>' + o.label + '</b><small>' + o.desc + '</small></span>' +
            '<span class="check">' + ic('chevL') + '</span>' +
          '</button>';
        }).join('') +
        (lastDelivered
          ? '<button class="option quick-opt" type="button" data-action="quick-reorder" data-order="' + esc(lastDelivered.order_number) + '">' +
            '<span class="quick-ico">' + ic('refresh') + '</span>' +
            '<span class="quick-txt"><b>إعادة آخر طلب</b><small>#' + esc(lastDelivered.order_number) + ' · أضف منتجاته إلى سلتك</small></span>' +
            '<span class="check">' + ic('chevL') + '</span></button>'
          : '') +
      '</div>';
    openSheet(html, 'quick');
  }

  /* ------------------------------------------------------------------ */
  /*  نافذة الإعدادات ومعلومات المتجر                                    */
  /* ------------------------------------------------------------------ */
  function openSettingsSheet() {
    var s = state.settings;
    var curBase = readLS(LS_N8N);
    if (curBase == null) curBase = String(CFG.N8N_BASE_URL || '');
    var wa = waHref('مرحباً ' + (s.store_name || '') + '، لدي استفسار');
    var ig = igHref();
    var infoRows = [
      ['اسم المتجر', s.store_name],
      ['العملة', s.currency],
      ['مناطق التوصيل', s.delivery_zones],
      ['مدة التوصيل', s.delivery_eta],
      ['أوقات العمل', s.working_hours],
      ['رسوم التوصيل', (Number(s.delivery_fee) || 0) === 0 ? 'مجاناً' : plainMoney(s.delivery_fee)],
      ['سياسة الاستبدال', s.return_policy],
      ['ملاحظة', s.age_requirement_note]
    ].filter(function (r) { return r[1]; }).map(function (r) {
      return '<div class="info-line"><span class="k">' + r[0] + '</span><span class="v">' + esc(r[1]) + '</span></div>';
    }).join('');

    var html = sheetHead('الإعدادات ومعلومات المتجر', state.isLive ? 'متصل بقاعدة بيانات المتجر' : 'وضع المعاينة التجريبي') +
      '<div class="conn-box">' +
        '<span class="conn-dot ' + (state.isLive ? 'live' : '') + '"></span>' +
        '<div><b>' + (state.isLive ? 'متصل ببيانات المتجر المباشرة' : 'وضع المعاينة التجريبي') + '</b>' +
        '<small>' + (state.isLive ? 'يتم تحديث المنتجات والأسعار والصور والمحتوى من لوحة التحكم.' : 'يعمل التطبيق ببيانات محلية تجريبية.') + '</small></div>' +
      '</div>' +
      '<div class="sheet-actions" style="margin-top:0">' +
        '<button class="btn-primary" type="button" data-action="refresh-data">' + ic('refresh') + '<span>تحديث البيانات</span></button>' +
      '</div>' +
      '<div class="acct-section-title" style="margin-top:16px">معلومات المتجر</div>' +
      '<div class="info-list">' + infoRows + '</div>' +
      ((wa || ig)
        ? '<div class="contact-row">' +
          (wa ? '<a class="contact-btn wa" href="' + esc(wa) + '" target="_blank" rel="noopener">' + ic('whatsapp') + '<span>واتساب</span></a>' : '') +
          (ig ? '<a class="contact-btn ig" href="' + esc(ig) + '" target="_blank" rel="noopener">' + ic('instagram') + '<span>إنستغرام</span></a>' : '') +
        '</div>'
        : '') +
      '<button class="btn-primary btn-block" type="button" data-action="install-app" style="margin-bottom:8px">' + ic('box') + '<span>تثبيت التطبيق على جهازك</span></button>' +
      '<a class="btn-ghost btn-block" href="downloads/dar-arkila-store.apk" download style="margin-bottom:8px;text-decoration:none">' + ic('box') + '<span>تحميل تطبيق الأندرويد (APK)</span></a>' +
      '<div class="form-hint" style="text-align:center;margin:-2px 0 14px">إذا لم تظهر نافذة التثبيت: افتح قائمة المتصفح واختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».</div>' +
      '<button class="danger-link" type="button" data-action="reset-demo">' + ic('trash') + '<span>مسح البيانات المحلية وإعادة التعيين</span></button>' +
      '<div class="form-hint" style="text-align:center;margin-top:10px">' + esc(s.store_name || 'دار الأركيلة') + ' · ' + (state.isLive ? 'الوضع الحي' : 'وضع المعاينة') + ' · البيع للبالغين 18+</div>';
    openSheet(html, 'settings');
  }

  async function saveN8n() {
    var url = val('n8nUrl').replace(/\/+$/, '');
    if (url && !/^https?:\/\//i.test(url)) { toast('أدخل رابطاً صحيحاً يبدأ بـ https://'); return; }
    writeLS(LS_N8N, url);
    await loadData({ notify: true });
    cleanCart();
    saveState();
    renderScreen(state.screen);
    if (state.sheet === 'settings' || !state.sheet) openSettingsSheet();
  }

  async function refreshData() {
    await loadData({ notify: true });
    cleanCart();
    saveState();
    renderScreen(state.screen);
    if (!state.sheet || state.sheet === 'settings') openSettingsSheet();
  }

  function resetDemo() {
    removeLS(LS_KEY);
    removeLS(LS_N8N);
    try { window.location.reload(); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ */
  /*  نوافذ التصفية والعلامة التجارية والترتيب                            */
  /* ------------------------------------------------------------------ */
  function openFilterSheet() {
    state.tmpCat = state.filter.category;
    var opts = [{ id: 'all', label: 'كل الفئات' }];
    Object.keys(CATS).forEach(function (k) { opts.push({ id: k, label: CATS[k].full }); });
    opts.push({ id: 'offers', label: 'عروض خاصة' });
    opts.push({ id: 'supplies', label: 'المستلزمات' });
    var html = sheetHead('تصفية المنتجات', 'اختر الفئة ونطاق العرض') +
      '<label class="toggle-row"><span class="tr-txt"><b>المنتجات المتوفرة فقط</b><small>إخفاء المنتجات غير المتوفرة حالياً</small></span>' +
        '<input type="checkbox" id="fInStock" ' + (state.filter.inStockOnly ? 'checked' : '') + ' /><span class="toggle-ui"></span></label>' +
      '<div class="acct-section-title" style="margin:12px 2px 8px;font-size:14px">الفئة</div>' +
      '<div class="option-list">' + opts.map(function (o) {
        return '<button type="button" class="option ' + (state.tmpCat === o.id ? 'active' : '') + '" data-action="pick-filter-cat" data-cat="' + o.id + '"><span>' + esc(o.label) + '</span><span class="check">' + ic('check') + '</span></button>';
      }).join('') + '</div>' +
      '<div class="sheet-actions">' +
        '<button class="btn-primary" type="button" data-action="apply-filter">' + ic('check') + '<span>تطبيق التصفية</span></button>' +
        (hasActiveFilter() ? '<button class="btn-ghost" type="button" data-action="clear-filters">مسح</button>' : '') +
      '</div>';
    openSheet(html, 'filter');
  }

  function applyFilter() {
    state.filter.category = state.tmpCat || 'all';
    var chk = $('fInStock');
    state.filter.inStockOnly = !!(chk && chk.checked);
    closeSheet();
    renderProducts();
    window.scrollTo(0, 0);
    var r = $('productResults');
    if (r) r.scrollIntoView({ block: 'start' });
  }

  function openBrandSheet() {
    var brands = [];
    state.products.forEach(function (p) { if (p.brand && brands.indexOf(p.brand) === -1) brands.push(p.brand); });
    brands.sort();
    var html = sheetHead('العلامة التجارية', 'اختر العلامة التي تفضلها') +
      '<div class="option-list">' +
        '<button type="button" class="option ' + (state.filter.brand === 'all' ? 'active' : '') + '" data-action="set-brand" data-brand="all"><span>كل العلامات التجارية</span><span class="check">' + ic('check') + '</span></button>' +
        brands.map(function (b) {
          return '<button type="button" class="option ' + (state.filter.brand === b ? 'active' : '') + '" data-action="set-brand" data-brand="' + esc(b) + '"><span>' + esc(b) + '</span><span class="check">' + ic('check') + '</span></button>';
        }).join('') +
      '</div>';
    openSheet(html, 'brand');
  }

  function openSortSheet() {
    var keys = ['popular', 'cheap', 'expensive', 'name'];
    var html = sheetHead('ترتيب المنتجات', 'اختر طريقة العرض المناسبة لك') +
      '<div class="option-list">' + keys.map(function (k) {
        return '<button type="button" class="option ' + (state.filter.sort === k ? 'active' : '') + '" data-action="set-sort" data-sort="' + k + '"><span>' + SORT_LABELS[k] + '</span><span class="check">' + ic('check') + '</span></button>';
      }).join('') + '</div>';
    openSheet(html, 'sort');
  }

  /* ------------------------------------------------------------------ */
  /*  أفعال السلة والتنقل بين الأقسام                                    */
  /* ------------------------------------------------------------------ */
  function changeCartQty(sku, delta) {
    var p = getProduct(sku);
    var item = state.cart.filter(function (c) { return c.sku === sku; })[0];
    if (!p || !item) return;
    var next = item.qty + delta;
    if (next > p.stock) { toast('الكمية المتاحة ' + p.stock + ' فقط'); return; }
    if (next <= 0) state.cart = state.cart.filter(function (c) { return c.sku !== sku; });
    else item.qty = next;
    saveState();
    renderCart();
    renderNav();
    renderHeader();
  }

  function removeCartItem(sku) {
    state.cart = state.cart.filter(function (c) { return c.sku !== sku; });
    saveState();
    renderCart();
    renderNav();
    toast('تمت إزالة المنتج من السلة');
  }

  function clearFilters() {
    state.filter = { category: 'all', brand: 'all', sort: 'popular', q: '', inStockOnly: false };
    renderProducts();
    window.scrollTo(0, 0);
  }

  function handleTile(cat) {
    if (cat === 'quick') { openQuickLists(); return; }
    goCategory(cat);
  }

  function goCategory(cat) {
    closeSheet();
    state.filter = { category: cat || 'all', brand: 'all', sort: 'popular', q: '', inStockOnly: false };
    renderScreen('products');
    window.scrollTo(0, 0);
    if (cat && cat !== 'all') {
      setTimeout(function () {
        var r = $('productResults');
        if (r && r.scrollIntoView) r.scrollIntoView({ block: 'start' });
      }, 40);
    }
  }

  function handleAcctTile(what) {
    if (what === 'profile') { openProfileForm(); return; }
    if (what === 'settings') { openSettingsSheet(); return; }
    var target = $(what === 'addresses' ? 'acctAddresses' : 'acctPayments');
    if (target) {
      var y = target.getBoundingClientRect().top + (window.pageYOffset || 0) - 14;
      try { window.scrollTo({ top: y, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, y); }
    }
  }

  function reorderOrder(num) {
    var o = findOrder(num);
    if (!o) return;
    var added = 0, skipped = 0;
    (o.items || []).forEach(function (it) {
      var p = getProduct(it.sku);
      if (!p || p.stock <= 0) { skipped++; return; }
      var want = Math.max(1, Math.min(Number(it.qty) || 1, p.stock));
      var cur = state.cart.filter(function (c) { return c.sku === p.sku; })[0];
      if (cur) cur.qty = Math.min(p.stock, cur.qty + want);
      else state.cart.push({ sku: p.sku, qty: want });
      added += want;
    });
    if (!added) { toast(skipped ? 'منتجات هذا الطلب غير متوفرة حالياً' : 'تعذّرت إعادة الطلب'); return; }
    saveState();
    toast(skipped ? 'تمت إضافة المتوفر من الطلب إلى السلة' : 'تمت إضافة منتجات الطلب إلى السلة');
    navigate('cart');
  }

  /* ------------------------------------------------------------------ */
  /*  الأحداث                                                           */
  /* ------------------------------------------------------------------ */
  function onDocumentClick(e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('sheet-backdrop')) {
      closeSheet();
      return;
    }
    var el = (t && t.closest) ? t.closest('[data-action],[data-nav]') : null;
    if (!el) return;

    if (el.hasAttribute('data-nav')) {
      e.preventDefault();
      navigate(el.getAttribute('data-nav'));
      return;
    }

    var action = el.getAttribute('data-action');
    var sku = el.getAttribute('data-sku');

    switch (action) {
      case 'close-sheet':
        closeSheet();
        break;

      case 'open-product':
        openProductSheet(sku);
        break;

      case 'toggle-fav':
        toggleFav(sku);
        break;

      case 'add-cart':
        addToCart(sku, 1);
        break;

      case 'pd-inc': {
        if (state.pd) {
          var pdP = getProduct(state.pd.sku);
          if (pdP && state.pd.qty < pdP.stock) { state.pd.qty += 1; syncPdQty(); }
        }
        break;
      }

      case 'pd-dec': {
        if (state.pd && state.pd.qty > 1) { state.pd.qty -= 1; syncPdQty(); }
        break;
      }

      case 'pd-add': {
        if (!state.pd) break;
        var added = addToCart(state.pd.sku, state.pd.qty);
        if (added) closeSheet();
        break;
      }

      case 'tile':
        handleTile(el.getAttribute('data-cat'));
        break;

      case 'hero-dot':
        state.heroIdx = parseInt(el.getAttribute('data-i'), 10) || 0;
        updateHero();
        syncHeroTimer();
        break;

      case 'pbanner-dot':
        state.pbIdx = parseInt(el.getAttribute('data-i'), 10) || 0;
        updatePBanner();
        break;

      case 'cart-inc':
        changeCartQty(sku, 1);
        break;

      case 'cart-dec':
        changeCartQty(sku, -1);
        break;

      case 'cart-remove':
        removeCartItem(sku);
        break;

      case 'clear-search': {
        state.filter.q = '';
        var si = $('searchInput');
        if (si) { si.value = ''; si.focus(); }
        var sb = $('searchBox');
        if (sb) sb.classList.remove('has-value');
        renderProductResults();
        break;
      }

      case 'clear-filters':
        if (state.sheet) closeSheet();
        clearFilters();
        break;

      case 'open-filter':
        openFilterSheet();
        break;

      case 'pick-filter-cat': {
        state.tmpCat = el.getAttribute('data-cat') || 'all';
        var opts = el.parentNode ? el.parentNode.querySelectorAll('.option') : [];
        for (var i = 0; i < opts.length; i++) opts[i].classList.toggle('active', opts[i] === el);
        break;
      }

      case 'apply-filter':
        applyFilter();
        break;

      case 'open-brand':
        openBrandSheet();
        break;

      case 'set-brand':
        state.filter.brand = el.getAttribute('data-brand') || 'all';
        closeSheet();
        renderProducts();
        break;

      case 'open-sort':
        openSortSheet();
        break;

      case 'set-sort':
        state.filter.sort = el.getAttribute('data-sort') || 'popular';
        closeSheet();
        renderProducts();
        break;

      case 'open-coupon':
        openCouponSheet();
        break;

      case 'apply-coupon':
        applyCoupon();
        break;

      case 'remove-coupon':
        removeCoupon();
        break;

      case 'checkout':
        openCheckout();
        break;

      case 'submit-order':
        submitOrder();
        break;

      case 'success-track':
        state.ordersTab = 'current';
        navigate('orders');
        break;

      case 'success-shop':
        navigate('home');
        break;

      case 'orders-tab':
        state.ordersTab = el.getAttribute('data-tab') === 'previous' ? 'previous' : 'current';
        renderOrders();
        break;

      case 'order-detail':
        openOrderSheet(el.getAttribute('data-order'));
        break;

      case 'reorder':
      case 'quick-reorder':
        reorderOrder(el.getAttribute('data-order'));
        break;

      case 'edit-profile':
        openProfileForm();
        break;

      case 'save-profile':
        saveProfile();
        break;

      case 'edit-address':
        openAddressForm(el.getAttribute('data-id'));
        break;

      case 'add-address':
        openAddressForm('');
        break;

      case 'save-address':
        saveAddress(el.getAttribute('data-id') || '');
        break;

      case 'delete-address':
        deleteAddress(el.getAttribute('data-id'));
        break;

      case 'edit-payment':
        openPaymentForm(el.getAttribute('data-id'));
        break;

      case 'add-payment':
        openPaymentForm('');
        break;

      case 'save-payment':
        savePayment(el.getAttribute('data-id') || '');
        break;

      case 'delete-payment':
        deletePayment(el.getAttribute('data-id'));
        break;

      case 'open-loyalty':
        openLoyaltySheet();
        break;

      case 'redeem-points':
        redeemPoints();
        break;

      case 'quick-go':
        goCategory(el.getAttribute('data-cat') || 'all');
        break;

      case 'tile-action':
        handleAcctTile(el.getAttribute('data-do'));
        break;

      case 'open-settings':
        openSettingsSheet();
        break;

      case 'save-n8n':
        saveN8n();
        break;

      case 'install-app':
        if (installPrompt) {
          installPrompt.prompt();
          try {
            installPrompt.userChoice.then(function () { installPrompt = null; }).catch(function () {});
          } catch (e) { installPrompt = null; }
        } else {
          toast('من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»');
        }
        break;

      case 'refresh-data':
        refreshData();
        break;

      case 'reset-demo':
        resetDemo();
        break;

      default:
        break;
    }
  }

  function onDocumentInput(e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'searchInput') {
      state.filter.q = String(t.value || '').trim();
      var sb = $('searchBox');
      if (sb) sb.classList.toggle('has-value', !!t.value);
      renderProductResults();
    }
  }

  function onDocumentKeydown(e) {
    if (e.key === 'Escape' && state.sheet) { closeSheet(); return; }
    if (state.sheet === 'coupon' && e.key === 'Enter' && e.target && e.target.id === 'couponInput') {
      e.preventDefault();
      applyCoupon();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('loyalty-card')) {
      e.preventDefault();
      openLoyaltySheet();
    }
  }

  function bindEvents() {
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('keydown', onDocumentKeydown);
  }

  /* ------------------------------------------------------------------ */
  /*  الإقلاع                                                           */
  /* ------------------------------------------------------------------ */
  async function init() {
    cacheDom();
    bindEvents();
    var saved = loadSaved();
    hydrate(saved);
    await loadData({ notify: false });
    if (!saved) applySeed(state.isLive);
    cleanCart();
    saveState();
    renderScreen('home');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
