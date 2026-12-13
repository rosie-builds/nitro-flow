# حزمة تنصيب Nitro Flow على سيرفر VPS

الحزمة دي بتحط **n8n** و**واجهة Nitro Flow** على سيرفر واحد، بدومين واحد وشهادة SSL مجانية.

## اللي محتاجه
- سيرفر VPS (Ubuntu 22.04 أو 24.04) بـ 2 جيجا رام على الأقل.
- دومين، وتحط له A record بيشاور على IP السيرفر.

## التنصيب في ٣ خطوات
```bash
scp -r server-kit root@YOUR_SERVER_IP:/opt/nitro-flow
ssh root@YOUR_SERVER_IP
cd /opt/nitro-flow && sudo bash install.sh n8n.mydomain.com you@mydomain.com
```

السكريبت بيعمل:
1. يسطّب Docker لو مش موجود.
2. يعمل `.env` بمفتاح تشفير وباسورد عشوائي.
3. يشغّل n8n + Caddy (شهادة SSL تلقائية + استضافة الواجهة).

## بعد التنصيب
1. افتح `https://n8n.mydomain.com` واعمل حساب المالك.
2. `Settings → n8n API → Create an API key` — الصلاحيات:
   `workflow:list/read/create/update/delete/activate/execute` و `execution:list/read`.
3. افتح نفس الدومين: الواجهة بتفتح من الجذر، والـ API تحت `/api/v1` على نفس الأصل — يعني مفيش CORS خالص.
4. ثبّت الواجهة كتطبيق من المتصفح (PWA)، أو افتح نسخة الديسكتوب والصق الدومين والمفتاح.

## إزاي الشغل متقسّم
| المسار | بيروح فين |
|---|---|
| `/` | واجهة Nitro Flow (PWA) |
| `/api/v1/*` | n8n public API |
| `/rest/*` | n8n editor API |
| `/webhook/*` | الويب هوكس |
| `/ws` | websocket بتاع n8n |

## ملاحظات
- البيانات كلها في Docker volume اسمه `n8n_data` — عشان تاخد نسخة احتياطية: `docker run --rm -v nitro-flow_n8n_data:/data -v $PWD:/backup alpine tar czf /backup/n8n-backup.tgz -C /data .`
- التحديث: `docker compose pull && docker compose up -d`.
- غير الباسورد في `.env` وبعدها `docker compose up -d`.
- لو عندك سيرفر بـ ١ جيجا رام، زوّد swap قبل التنصيب.
