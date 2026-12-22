# سرّنا الصغير

موقع عربي بسيط وأنيق (RTL بالكامل) لتصويت العائلة على جنس المولود، مع حفظ أرقام واتساب بسرية تامة، وكشف يدوي من المضيف يوم **الجمعة 25 ديسمبر 2026 الساعة 9:00 مساءً بتوقيت دبي** مع إرسال رسالة الكشف للجميع عبر **WhatsApp Business Cloud API (Meta)**.

## ما يوفّره الموقع

- **صفحة رئيسية واحدة بسيطة (`/`)**:
  - إدخال **الاسم** + **رقم الواتساب** + **التوقّع (ولد / بنت)**.
  - منع تكرار التصويت لنفس رقم الواتساب.
  - بعد التصويت مباشرة: رسالة تأكيد + **نسب التصويت الحية** (تحديث فوري عبر Supabase Realtime).
  - عند تفعيل الكشف من المضيف: يتحول الموقع تلقائياً لحظياً إلى بطاقة احتفال مع الكشف والنتائج النهائية.
- **لوحة تحكم محمية للمضيف (`/admin` و `/admin/login`)**:
  - تسجيل دخول آمن عبر Supabase Auth والتحقق من صلاحية المضيف (`public.is_admin()`).
  - تحديد وحفظ **جنس المولود السري** (واسم المولود اختيارياً) داخل مخزن معزول لا يظهر لأي زائر.
  - استعراض قائمة المصوّتين وأرقام واتساب (الخاصة بالمضيف فقط) مع بحث وتصدير Excel (CSV) وحذف ونسخ الأرقام.
  - زر **«كشف الجنس وإرسال واتساب للجميع»** مع نافذة تأكيد، وإرسال متوازٍ عبر Meta WhatsApp Cloud API مع تتبّع حالة كل رقم (`تم الإرسال` / `فشل` / `قيد الانتظار`) وإمكانية إعادة الإرسال، إضافةً إلى أزرار `wa.me` احتياطية لكل مشارك.

## متغيرات البيئة (`.env.local` و Vercel)

```env
# عام (متاح للمتصفح والخادم)
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_SITE_URL=https://your-domain.vercel.app

# خاص بالخادم فقط — ربط رقمك الشخصي عبر Green-API (موصى به)
GREEN_API_URL=https://api.green-api.com
GREEN_API_INSTANCE_ID=
GREEN_API_TOKEN=

# بديل اختياري — Meta WhatsApp Business Cloud API
# WHATSAPP_ACCESS_TOKEN=
# WHATSAPP_PHONE_NUMBER_ID=
# WHATSAPP_API_VERSION=v21.0
# WHATSAPP_TEMPLATE_NAME=
# WHATSAPP_TEMPLATE_LANG=ar
```

## خطوات ربط رقمك الشخصي عبر Green-API (خلال دقيقتين)

1. أنشئ حساباً في [green-api.com](https://green-api.com) ثم أنشئ Instance جديدة.
2. افتح واتساب على هاتفك ← **الأجهزة المرتبطة (Linked Devices)** ← امسح رمز **QR** الظاهر في لوحة Green-API.
3. انسخ القيم الثلاث (`apiUrl` و`idInstance` و`apiTokenInstance`) إلى `.env.local` (ولاحقاً إلى Vercel):
   - `GREEN_API_URL`
   - `GREEN_API_INSTANCE_ID`
   - `GREEN_API_TOKEN`
4. أعد تشغيل الخادم المحلي (`npm run dev`)، وادخل لوحة المضيف (`/admin`) وجرّب زر **«إرسال تجربة لرقمي»** للتأكد من وصول الرسالة فوراً.

## قاعدة البيانات (مطبّقة على مشروع Supabase `BABY`)

- [20261222000000_initial_schema.sql](supabase/migrations/20261222000000_initial_schema.sql)
- [20261222000100_harden_rpc_grants.sql](supabase/migrations/20261222000100_harden_rpc_grants.sql)

لإضافة حساب المضيف بعد إنشائه في **Supabase Authentication → Users**:

```sql
INSERT INTO public.admins (user_id, email, display_name)
VALUES ('<AUTH_USER_UUID>', 'your-email@example.com', 'المضيف');
```
