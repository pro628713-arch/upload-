# Uploader — رفع الملفات إلى Vercel Blob

هذا المشروع لا يرسل الملفات إلى خدمة خارجية. الواجهة تطلب إذن رفع من `/api/token`، ثم المتصفح يرفع الملف مباشرة إلى **Vercel Blob** ويعرض رابط المشاركة.

## إعداد التخزين مرة واحدة على Vercel

1. افتح مشروع الموقع في Vercel ثم **Storage** → **Create Database/Storage** → **Blob**.
2. أنشئ Blob Store بوصول **Public** حتى تعمل روابط المشاركة المباشرة.
3. عند الربط بالمشروع فعّل **Add a read-write token env var**، بحيث يضيف Vercel المتغير `BLOB_READ_WRITE_TOKEN` للمشروع.
4. تأكد أن المتغير مضاف لبيئة **Production**، ثم أعد نشر الموقع (Redeploy).

## النشر

ارفع ملفات المشروع إلى مستودع GitHub المرتبط بـ Vercel، أو استورد المشروع في Vercel. إعدادات البناء:

- Build command: `npm run build`
- Output directory: `dist`
- Node.js: 20 أو أحدث

Vercel يثبت الاعتماديات من `package.json`، ويبني الواجهة، ويشغّل `api/token.js` كـ Function.

## ملاحظات

- الرفع يتم مباشرة للـ Blob؛ وظيفة Vercel لا تستقبل محتوى الملف.
- الحد الأقصى في الواجهة وفي رمز الرفع: 512 MiB لكل ملف.
- رابط الملف عام لأي شخص يعرفه، لأن المتجر Public.
- مسار إصدار رموز الرفع مفتوح للزوار؛ راقب استهلاك التخزين والنقل، وأضف تسجيل دخول/حدود استخدام إذا أردت منع إساءة الاستخدام.

## API للمحتوى وروابط قصيرة

`POST /api/raw` يستقبل المحتوى الخام في جسم الطلب، يرفعه إلى Blob، ثم يعيد رابطًا قصيرًا من 6 أحرف (`rawUrl`). الحد الأقصى 4 MiB، وأنواع المحتوى المقبولة: `text/plain` و`application/json` و`application/octet-stream`.

مثال نصّي:

```bash
curl -X POST https://YOUR_DOMAIN/api/raw \
  -H 'Content-Type: text/plain' \
  --data-binary 'محتوى تجريبي' \
  -H 'Accept: application/json'
```

مثال JSON:

```bash
curl -X POST https://YOUR_DOMAIN/api/raw \
  -H 'Content-Type: application/json' \
  --data-binary '{"message":"hello"}'
```

الاستجابة:

```json
{
  "id": "aBcDeF",
  "rawUrl": "https://YOUR_DOMAIN/r/aBcDeF",
  "contentType": "text/plain",
  "size": 24
}
```

`GET /r/:code` يعيد توجيه الطلب إلى الملف العام في Vercel Blob. هذا المسار مخصص للمحتوى العام، ولا يضيف مصادقة أو تحديد معدل للطلبات؛ راقب الاستهلاك قبل نشره على نطاق واسع.
