/**
 * إعدادات تشغيل الموقع — دار الأركيلة
 * عند ربط الموقع بـ n8n ضع رابط n8n الأساسي في N8N_BASE_URL
 * مثال: "https://n8n.yourdomain.com"
 * إذا بقي فارغاً يعمل الموقع تلقائياً بوضع المعاينة التجريبي (Demo Mode)
 * باستخدام نفس بيانات Products.csv و Settings.csv.
 */
window.STORE_CONFIG = {
  N8N_BASE_URL: "https://rrtb.app.n8n.cloud",
  // كلمة مرور لوحة الإدارة المحلية في وضع المعاينة فقط (الأمان الحقيقي في n8n عبر X-Admin-Key)
  DEMO_ADMIN_PASS: "admin123",
  // مدة كاش المتصفح للبيانات (بالمللي ثانية) لتخفيف الضغط على n8n
  CACHE_TTL_MS: 120000
};
