#!/usr/bin/env bash
# =============================================================================
# Laravel install diagnostic
# -----------------------------------------------------------------------------
# Usage:
#   cd /path/to/your/backend          # the folder that contains `artisan`
#   bash laravel-diagnose.sh           # prints a single report to stdout
#   bash laravel-diagnose.sh > report.txt   # or save it to a file
#
# Safe to run: read-only. Never prints .env values, only which keys are set.
# =============================================================================

set -u  # fail on unset vars; don't -e, we want the script to finish even if things fail

# ---- helpers ----------------------------------------------------------------
c_reset="\033[0m"; c_dim="\033[2m"; c_bold="\033[1m"
c_green="\033[32m"; c_red="\033[31m"; c_yellow="\033[33m"; c_cyan="\033[36m"

hr()    { printf "%s\n" "------------------------------------------------------------"; }
hdr()   { printf "\n${c_bold}${c_cyan}== %s ==${c_reset}\n" "$1"; }
ok()    { printf "  ${c_green}[OK]${c_reset}    %s\n" "$1"; }
miss()  { printf "  ${c_red}[MISS]${c_reset}  %s\n" "$1"; }
warn()  { printf "  ${c_yellow}[WARN]${c_reset}  %s\n" "$1"; }
info()  { printf "  ${c_dim}       %s${c_reset}\n" "$1"; }

exists_file() { [ -f "$1" ] && ok "$1" || miss "$1"; }
exists_dir()  { [ -d "$1" ] && ok "$1/" || miss "$1/"; }

# ---- preflight --------------------------------------------------------------
hdr "Environment"
printf "  date        : %s\n" "$(date -u +'%Y-%m-%d %H:%M:%SZ')"
printf "  cwd         : %s\n" "$(pwd)"
printf "  user        : %s\n" "$(id -un 2>/dev/null || echo 'unknown')"
printf "  uname       : %s\n" "$(uname -a 2>/dev/null || echo 'unknown')"

if ! [ -f artisan ]; then
  printf "\n${c_red}ERROR:${c_reset} No 'artisan' in this folder.\n"
  printf "Run this script from the Laravel project root (the folder containing 'artisan').\n"
  exit 1
fi
ok "artisan present in cwd"

# ---- PHP / Composer ---------------------------------------------------------
hdr "PHP & Composer"
if command -v php >/dev/null 2>&1; then
  ok "php binary:   $(command -v php)"
  info "$(php -v 2>/dev/null | head -n 1)"
  PHP_EXTS=$(php -m 2>/dev/null | tr '\n' ' ')
  for ext in openssl pdo mbstring tokenizer xml ctype json bcmath fileinfo; do
    if echo " $PHP_EXTS " | grep -q " $ext "; then
      ok "ext: $ext"
    else
      miss "ext: $ext (Laravel requires this)"
    fi
  done
else
  miss "php binary not on PATH"
fi

if command -v composer >/dev/null 2>&1; then
  ok "composer:     $(command -v composer)"
  info "$(composer --version 2>/dev/null)"
else
  warn "composer not on PATH (ok on prod; needed to rebuild locally)"
fi

# ---- Project structure ------------------------------------------------------
hdr "Project structure"
exists_file artisan
exists_file composer.json
exists_file composer.lock
exists_dir  app
exists_dir  bootstrap
exists_dir  config
exists_dir  database
exists_dir  routes
exists_dir  resources
exists_dir  resources/views
exists_dir  storage
exists_dir  storage/framework
exists_dir  storage/framework/views
exists_dir  storage/framework/cache
exists_dir  storage/framework/sessions
exists_dir  storage/logs
exists_dir  public
exists_dir  vendor
exists_file vendor/autoload.php

# ---- Critical bootstrap / config files -------------------------------------
hdr "Critical framework files"
exists_file bootstrap/app.php
exists_file bootstrap/providers.php
exists_file config/app.php
exists_file config/database.php
exists_file config/cache.php
exists_file config/view.php
exists_file config/logging.php
exists_file config/session.php

# ---- Laravel version --------------------------------------------------------
hdr "Laravel version"
LARAVEL_VER=""
if [ -f composer.json ]; then
  LARAVEL_VER=$(php -r '
    $j = json_decode(file_get_contents("composer.json"), true);
    echo $j["require"]["laravel/framework"] ?? "(not declared)";
  ' 2>/dev/null)
  printf "  composer.json says:    laravel/framework = %s\n" "$LARAVEL_VER"
fi
if [ -f vendor/laravel/framework/src/Illuminate/Foundation/Application.php ]; then
  VER_LINE=$(grep -E "const VERSION" vendor/laravel/framework/src/Illuminate/Foundation/Application.php | head -n 1)
  printf "  installed (vendor):    %s\n" "$VER_LINE"
else
  miss "vendor/laravel/framework not found (run 'composer install')"
fi
if command -v php >/dev/null 2>&1 && [ -f artisan ]; then
  ART_VER=$(php artisan --version 2>&1)
  printf "  php artisan --version: %s\n" "$ART_VER"
fi

# ---- Laravel 11+ detection --------------------------------------------------
hdr "Skeleton style (Laravel 10 vs 11+)"
IS_L11=false
if [ -f bootstrap/providers.php ]; then
  IS_L11=true
  ok "bootstrap/providers.php exists -> Laravel 11+ skeleton"
  info "In L11+, config/app.php being absent is NORMAL. Providers live in bootstrap/providers.php."
elif [ -f config/app.php ]; then
  ok "config/app.php exists -> Laravel 10 or earlier skeleton"
else
  warn "Neither bootstrap/providers.php NOR config/app.php exist -> broken install"
fi

# ---- bootstrap/app.php sanity -----------------------------------------------
hdr "bootstrap/app.php sanity"
if [ -f bootstrap/app.php ]; then
  LINES=$(wc -l < bootstrap/app.php | tr -d ' ')
  info "line count: $LINES"
  if grep -q "Application::configure" bootstrap/app.php 2>/dev/null; then
    ok "looks like Laravel 11+ fluent bootstrap (Application::configure)"
  elif grep -q "new Illuminate\\\\Foundation\\\\Application" bootstrap/app.php 2>/dev/null; then
    ok "looks like Laravel 10 classic bootstrap (new Application)"
  else
    warn "unrecognised bootstrap/app.php shape — print it with:  cat bootstrap/app.php"
  fi
else
  miss "bootstrap/app.php is required by every Laravel version"
fi

# ---- bootstrap/providers.php content (L11+) --------------------------------
if [ -f bootstrap/providers.php ]; then
  hdr "bootstrap/providers.php"
  sed -n '1,80p' bootstrap/providers.php
fi

# ---- .env / APP_KEY ---------------------------------------------------------
hdr ".env (sanitized — keys only, no values)"
ENV_FILE=""
if   [ -f .env ];           then ENV_FILE=".env"
elif [ -f .env.production ];then ENV_FILE=".env.production"
elif [ -f .env.example ];   then ENV_FILE=".env.example"; warn "only .env.example present"
fi

if [ -n "$ENV_FILE" ]; then
  ok "using $ENV_FILE"
  for key in APP_NAME APP_ENV APP_KEY APP_DEBUG APP_URL LOG_CHANNEL \
             DB_CONNECTION DB_HOST DB_PORT DB_DATABASE DB_USERNAME \
             SESSION_DRIVER CACHE_DRIVER CACHE_STORE VIEW_COMPILED_PATH; do
    if grep -qE "^${key}=" "$ENV_FILE"; then
      val=$(grep -E "^${key}=" "$ENV_FILE" | head -n 1 | cut -d'=' -f1)
      # show whether value is empty, not the value itself
      raw=$(grep -E "^${key}=" "$ENV_FILE" | head -n 1 | cut -d'=' -f2-)
      if [ -z "$raw" ]; then
        warn "$key is set but EMPTY"
      else
        ok "$key is set (value hidden)"
      fi
    else
      miss "$key not in $ENV_FILE"
    fi
  done
else
  miss "no .env / .env.production / .env.example found"
fi

# ---- Storage permissions ----------------------------------------------------
hdr "Storage writability"
for d in storage storage/framework storage/framework/views storage/framework/cache storage/logs bootstrap/cache; do
  if [ -d "$d" ]; then
    if [ -w "$d" ]; then ok "writable: $d"; else miss "NOT writable: $d"; fi
  else
    miss "missing dir: $d"
  fi
done

# ---- Railway / deploy hints -------------------------------------------------
hdr "Deploy config (Railway / Docker)"
for f in railway.json railway.toml nixpacks.toml Procfile Dockerfile docker-compose.yml .buildpacks; do
  [ -f "$f" ] && ok "$f" || info "(no $f)"
done

# ---- artisan smoke tests (don't fail the script) ---------------------------
hdr "artisan smoke tests"
run() {
  local label="$1"; shift
  printf "  $ %s\n" "$*"
  OUT=$("$@" 2>&1)
  RC=$?
  if [ $RC -eq 0 ]; then
    ok "$label (exit 0)"
  else
    warn "$label exited $RC"
  fi
  # indent output
  printf "%s\n" "$OUT" | sed 's/^/      /' | head -n 40
}

if command -v php >/dev/null 2>&1; then
  run "artisan list (first lines)" php artisan list --no-ansi
  printf "\n"
  run "artisan about" php artisan about --no-ansi
  printf "\n"
  run "artisan route:list" php artisan route:list --no-ansi
  printf "\n"
  run "artisan config:show view (if available)" php artisan config:show view --no-ansi
fi

# ---- Summary / next step hint ----------------------------------------------
hdr "Summary hints"
if $IS_L11; then
  info "You're on Laravel 11+. Do NOT recreate config/app.php."
  info "If 'artisan about' fails, the issue is in bootstrap/app.php or bootstrap/providers.php,"
  info "or a package's ServiceProvider is throwing during register()."
else
  info "You're on Laravel 10 or earlier. config/app.php MUST exist and list providers."
fi

printf "\n${c_bold}Done.${c_reset} Paste the full output back.\n"
