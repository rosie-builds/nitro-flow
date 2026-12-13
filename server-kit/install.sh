#!/usr/bin/env bash
# Nitro Flow server kit — installs n8n + the Nitro Flow PWA on a clean Ubuntu/Debian VPS.
# Usage:  sudo bash install.sh n8n.mydomain.com me@mydomain.com
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

say() { printf "\n\033[1;36m%s\033[0m\n" "$*"; }
die() { printf "\n\033[1;31m%s\033[0m\n" "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "شغّل السكريبت بـ sudo:  sudo bash install.sh <domain> <email>"

DOMAIN="${1:-}"
EMAIL="${2:-}"
if [[ -z "$DOMAIN" ]]; then
  read -r -p "الدومين اللي بيشاور على السيرفر (مثال n8n.mydomain.com): " DOMAIN
fi
if [[ -z "$EMAIL" ]]; then
  read -r -p "إيميل شهادة SSL: " EMAIL
fi
[[ -n "$DOMAIN" && -n "$EMAIL" ]] || die "الدومين والإيميل مطلوبين."

say "1/5 — التأكد من Docker"
if ! command -v docker >/dev/null 2>&1; then
  say "Docker مش متسطّب، بنسطّبه دلوقتي (سكريبت رسمي)"
  curl -fsSL https://get.docker.com | sh
else
  echo "Docker موجود: $(docker --version)"
fi
if docker compose version >/dev/null 2>&1; then
  COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE="docker-compose"
else
  die "docker compose مش موجود. سطّب docker-compose-plugin وشغّل السكريبت تاني."
fi

say "2/5 — تجهيز ملف الإعدادات .env"
if [[ -f .env ]]; then
  echo ".env موجود بالفعل — مش هغيّره."
else
  KEY="$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | xxd -p -c 64)"
  PASS="$(openssl rand -base64 12 2>/dev/null | tr -d '/+=' | cut -c1-16)"
  cat > .env <<ENV
N8N_DOMAIN=${DOMAIN}
ACME_EMAIL=${EMAIL}
N8N_VERSION=2.50.0
TIMEZONE=Africa/Cairo
N8N_ENCRYPTION_KEY=${KEY}
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=${PASS}
ENV
  chmod 600 .env
  echo "اتعمل .env بمفتاح تشفير وباسورد عشوائي."
fi

say "3/5 — التأكد من ملفات الواجهة (PWA)"
if [[ ! -f app/index.html ]]; then
  die "مجلد app/ فاضي. انسخ محتويات مجلد dist بتاع Nitro Flow جوه server-kit/app/ وبعدها شغّل السكريبت تاني."
fi

say "4/5 — تشغيل الحاويات"
$COMPOSE pull
$COMPOSE up -d

say "5/5 — جاهز تقريبًا"
cat <<TXT

  n8n:        https://${DOMAIN}
  Nitro Flow: https://${DOMAIN}      (نفس الدومين — من غير أي إعداد CORS)

  خطوات أخيرة:
  1) افتح https://${DOMAIN} واعمل حساب المالك في n8n.
  2) Settings → n8n API → Create an API key، واختار الصلاحيات:
     workflow:list/read/create/update/delete/activate/execute + execution:list/read
  3) افتح https://${DOMAIN} في المتصفح وثبّت Nitro Flow كتطبيق (PWA)،
     أو افتح نسخة الديسكتوب والصق الدومين والمفتاح.

  أوامر مفيدة:
    ${COMPOSE} logs -f n8n        # اللوجز
    ${COMPOSE} restart n8n        # إعادة تشغيل
    ${COMPOSE} down               # إيقاف (البيانات محفوظة في volume)
    ${COMPOSE} pull && ${COMPOSE} up -d   # تحديث

TXT
