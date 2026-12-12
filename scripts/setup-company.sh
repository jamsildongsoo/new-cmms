#!/usr/bin/env bash
set -euo pipefail

script_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$script_root"

if [[ ! -t 0 || ! -t 1 ]]; then
  printf '%s\n' 'setup-company.sh는 대화형 터미널에서 실행하세요.' >&2
  exit 1
fi

read -r -p '회사 코드: ' company_id
if [[ -z "$company_id" || ${#company_id} -gt 30 ]]; then
  printf '%s\n' '회사 코드는 1~30자여야 합니다.' >&2
  exit 1
fi

if [[ ! -f .env ]]; then
  printf '%s\n' '.env 파일이 없습니다. 먼저 .env.example에서 .env를 생성하세요.' >&2
  exit 1
fi
chmod 600 .env

jwt_access_secret="$(sed -n 's/^JWT_ACCESS_SECRET=//p' .env | head -n 1)"
jwt_secret_generated='false'
if [[ -z "$jwt_access_secret" ]]; then
  if ! command -v openssl >/dev/null 2>&1; then
    printf '%s\n' 'openssl이 없어 JWT_ACCESS_SECRET을 생성하지 못했습니다.' >&2
    exit 1
  fi
  jwt_access_secret="$(openssl rand -hex 32)"
  if grep -q '^JWT_ACCESS_SECRET=' .env; then
    sed -i "s/^JWT_ACCESS_SECRET=.*/JWT_ACCESS_SECRET=$jwt_access_secret/" .env
  else
    printf '\nJWT_ACCESS_SECRET=%s\n' "$jwt_access_secret" >> .env
  fi
  jwt_secret_generated='true'
fi

docker compose run --rm --no-deps \
  -e INIT_COMPANY_ID="$company_id" \
  backend npm run init:admin

docker compose run --rm --no-deps \
  -e INIT_COMPANY_ID="$company_id" \
  backend npm run init:sample-data

printf '회사 초기 설정 완료: %s\n' "$company_id"
if [[ "$jwt_secret_generated" == 'true' ]]; then
  printf '%s\n' '새 JWT_ACCESS_SECRET을 .env에 생성했습니다.'
  printf 'JWT_ACCESS_SECRET=%s\n' "$jwt_access_secret"
else
  printf '%s\n' '기존 JWT_ACCESS_SECRET을 유지합니다.'
fi
