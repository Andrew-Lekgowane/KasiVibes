#!/usr/bin/env bash
set -euo pipefail

echo "== Laravel diagnose =="
echo "Date: $(date)"
echo "PWD:  $(pwd)"
echo

echo "== PHP / Composer =="
php -v | head -n 1 || true
composer --version || true
echo

echo "== Laravel version =="
if [ -f artisan ]; then
  php artisan --version || true
else
  echo "artisan not found in current directory"
fi

echo
echo "== composer.json framework constraint =="
if [ -f composer.json ]; then
  grep -n '"laravel/framework"' composer.json || echo "laravel/framework not found in composer.json"
else
  echo "composer.json missing"
fi

echo
echo "== Key scaffold files =="
for f in bootstrap/app.php bootstrap/providers.php config/app.php routes/web.php; do
  if [ -f "$f" ]; then
    echo "[OK] $f"
  else
    echo "[MISSING] $f"
  fi
done

echo
echo "== bootstrap/app.php signature check =="
if [ -f bootstrap/app.php ]; then
  if grep -q 'Application::configure' bootstrap/app.php; then
    echo "[OK] Laravel 11+ style bootstrap/app.php"
  else
    echo "[WARN] bootstrap/app.php does not contain Application::configure"
  fi
fi

echo
echo "== resources/views + storage writable dirs =="
[ -d resources/views ] && echo "[OK] resources/views exists" || echo "[MISSING] resources/views"
[ -d storage/framework/views ] && echo "[OK] storage/framework/views exists" || echo "[MISSING] storage/framework/views"
[ -d bootstrap/cache ] && echo "[OK] bootstrap/cache exists" || echo "[MISSING] bootstrap/cache"

echo
echo "== Try safe clears =="
if [ -f artisan ]; then
  php artisan config:clear || true
  php artisan cache:clear || true
  php artisan view:clear || true
  php artisan optimize:clear || true
  php artisan about || true
fi

echo
echo "== Railway start config check =="
for f in railway.json nixpacks.toml Procfile; do
  if [ -f "$f" ]; then
    echo "--- $f ---"
    sed -n '1,200p' "$f"
    echo
  fi
done

echo "== Done =="
