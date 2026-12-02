# نظام أونر المطاعم والكافيهات (2026-12-02)
1. **تسجيل مجاني بدون مستندات**: في صفحة الشريك (partner) لما تختار "Restaurant / Café" بيختفي رفع المستندات والعقد وبتظهر رسالة "مجاني". (`src/pages/partner.html`, `shared/booking.js`, `shared/data/lang/*.json`)
2. **متابعة المطعم**: مشاهدات الصفحة، مسح QR (`?src=qr`)، ضغطات الاتصال والاتجاهات. (`supabase/migrations/20261202000100_restaurant_stats.sql` + `shared/booking.js` + `shared/supabase-api.js` + `console/supabase-console.js`)
3. **لوحة الأونر الرئيسية**: الخطوة الجاية، حالة كل مطعم، فتح الصفحة/نسخ الرابط/مشاركة واتساب، إحصائيات آخر 30 يوم + رسم يومي. (`console/restaurants.js`)
**لازم قبل الرفع**: شغّل ملف الـ migration الجديد في Supabase (SQL editor) — من غيره الإحصائيات مش هتظهر (باقي اللوحة بتشتغل عادي).
