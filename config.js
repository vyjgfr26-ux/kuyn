/**
 * إعدادات تشغيل الموقع — دار الأركيلة
 * عند ربط الموقع بـ n8n ضع رابط n8n الأساسي في N8N_BASE_URL
 * مثال: "https://n8n.yourdomain.com"
 * إذا بقي فارغاً يعمل الموقع تلقائياً بوضع المعاينة التجريبي (Demo Mode)
 * باستخدام نفس بيانات Products.csv و Settings.csv.
 */
window.STORE_CONFIG = {
  N8N_BASE_URL: "https://rrtb.app.n8n.cloud",
  // قاعدة بيانات المتجر (Supabase) — لوحة التحكم والمحتوى
  SUPABASE_URL: "https://gfzfmrtomjggkopzwyab.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdmemZtcnRvbWpnZ2tvcHp3eWFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2OTY2OTgsImV4cCI6MjExMzI3MjY5OH0.KASbTbYbaoNY8Pe5zO-EgfhuZZJrjACMEp8HL2YtP7g",
  // كلمة مرور لوحة الإدارة المحلية في وضع المعاينة فقط (الأمان الحقيقي في n8n عبر X-Admin-Key)
  DEMO_ADMIN_PASS: "admin123",
  // مدة كاش المتصفح للبيانات (بالمللي ثانية) لتخفيف الضغط على n8n
  CACHE_TTL_MS: 120000
};
