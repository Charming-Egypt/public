# تحديثات بوابة الدخول وفصل الحسابات — خطوات التثبيت

يحتوي هذا الملف على ثلاثة تحديثات مجمّعة:
1. توحيد شاشة الدخول (لون واحد بلا ظل) وشاشة التشغيل (Splash) والأيقونات.
2. بوابة الشركاء بخطوات وباسم المنشأة، وتسجيل السيلر من لوحته، ودعوات الموظفين.
3. فصل أنواع الحسابات في قاعدة البيانات (ضيف، شريك، سيلر، موظف، أدمن).

المسارات داخل الملف مطابقة لمسارات المشروع، فيكفي فكّ الضغط فوق مجلد المشروع مع الموافقة على الاستبدال.

## 1) نسخة احتياطية (إلزامي قبل أي خطوة)
- من لوحة Supabase: Database ← Backups، أو نفّذ `pg_dump` للقاعدة.
- الـ migration الثاني يحذف أعمدة من الجدول القديم `profiles`، ولا رجعة فيه بدون النسخة.

## 2) نسخ الملفات
فكّ الضغط فوق جذر المشروع واستبدل الملفات الموجودة. الملفات المتأثرة:
- `console/` (console.js، console-app.css، supabase-console.js، marketing.js، pwa.js، i18n.js، admin-lang/en.json)
- `admin-src/owner-index.html`
- `shared/` (supabase-api.js، booking.js، data/lang/*.json، أيقونات pwa-admin / pwa-owner / pwa-seller / pwa-staff)
- `tools/make-role-icons.py`
- `supabase/migrations/20261206000100_account_types.sql` و `20261206000200_separate_accounts.sql` و `20261207000100_admin_accounts.sql`
- `supabase/functions/admin-create-user/index.ts` و `supabase/functions/admin-delete-user/index.ts` (جديدة)
- `console/accounts.js` (جديد) و `admin-src/admin.js` و `tools/build.mjs`

## 3) قاعدة البيانات (بالترتيب)
في Supabase ← SQL Editor، تأكد أن كل migrations السابقة مطبّقة حتى `20261205000100`، ثم نفّذ:
1. محتوى `20261206000100_account_types.sql`
2. محتوى `20261206000200_separate_accounts.sql`
3. محتوى `20261207000100_admin_accounts.sql` (دوال صفحة الحسابات للسوبر أدمن)

تحقق بعد التنفيذ:
```sql
select account_type, count(*) from public.accounts group by 1;
select id, email, role, account_type from public.profiles
 where not ((role='super_admin') = (account_type='admin') and (role<>'owner' or account_type='partner') and (not is_seller or account_type='seller'));
```
الاستعلام الثاني يجب ألا يُرجع صفوفًا. أي صف يظهر هو حساب قديم يجمع أكثر من نوع ويحتاج معالجة يدوية.

تعيين سوبر أدمن جديد (من SQL Editor فقط): `update public.profiles set role='super_admin' where email='you@example.com';` (يعمل لحساب ضيف جديد فقط، ويحوّله إلى حساب أدمن).

## 4) دالة إنشاء الموظفين
```
supabase functions deploy admin-create-user
supabase functions deploy admin-delete-user
```

## 5) البناء والنشر
```
npm run build
```
ثم انشر مواقع admin و owner و seller و staff و www/app كما تفعل عادة (Cloudflare Pages). المتغيرات DS_SUPABASE_URL و DS_SUPABASE_ANON_KEY مطلوبة عند البناء.

## 6) إعدادات لمرة واحدة (إن لم تكن منفّذة)
- Supabase ← Authentication ← URL Configuration ← Redirect URLs: أضف `https://staff.discover-sharm.com/**` و `https://owner.discover-sharm.com/**`.
- أضف نطاق staff إلى `ALLOWED_ORIGINS` في الـ content worker ثم انشره.

## 7) فحص بعد التثبيت
1. شاشة دخول أي لوحة: خلفية بلون واحد بلا ظل في الوضعين الفاتح والداكن.
2. owner.discover-sharm.com ← حساب جديد ← ثلاث خطوات (النوع، اسم المنشأة، البريد وكلمة المرور).
3. لوحة السيلر ← إنشاء حساب سيلر ← تظهر صفحة طلب الانضمام.
4. لوحة الأدمن ← الموظفين ← موظف جديد (بريد + كلمة مرور 8 أحرف + صلاحيات) ثم دخوله من بوابة الموظفين.
5. دخول حساب شريك أو سيلر في موقع الضيوف: يجب أن يُرفض.
6. إعادة تثبيت التطبيق (PWA) على الجوال لتظهر الأيقونة وشاشة التشغيل الجديدتان.

## ملاحظات
- لا يمكن لبريد واحد أن يكون ضيفًا وشريكًا معًا؛ لكل نوع بريد مستقل.
- `profiles` أصبح عرضًا (View) بلا بيانات؛ البيانات في جداول كل نوع.
- لم تُختبر هذه التحديثات على Supabase الإنتاجي، فاختبرها على نسخة تجريبية أولًا.
