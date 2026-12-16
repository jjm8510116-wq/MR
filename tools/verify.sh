#!/usr/bin/env bash
# 배포된 PWA를 확인하는 스크립트 — GitHub Pages가 켜진 뒤 실행
set -uo pipefail
BASE="https://jjm8510116-wq.github.io/MR"

echo "== HTTP 상태 =="
for path in "/" "/index.html" "/manifest.json" "/sw.js" "/assets/app.js" "/assets/styles.css" "/icon-192.png" "/icon-512.png" "/apple-touch-icon.png" "/favicon-32.png" "/.nojekyll"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "${BASE}${path}")
  echo "  ${code}  ${path}"
done

echo "== manifest 핵심 값 =="
curl -s "${BASE}/manifest.json" | python3 -c '
import json,sys
m=json.load(sys.stdin)
for k in ("name","short_name","display","theme_color","background_color","start_url","scope"):
    print(f"  {k}: {m.get(k)}")
print("  icons:", ", ".join(str(i.get("sizes"))+"/"+str(i.get("purpose","any")) for i in m.get("icons",[])))
'

echo "== index.html 핵심 마크업 =="
curl -s "${BASE}/" | grep -o -E 'rel="manifest"[^>]*|미래생활 노동조합|data-panel="(posts|calendar|photos|info)"' | sort | uniq -c

echo "== 서비스 워커 캐시 이름 =="
curl -s "${BASE}/sw.js" | head -3
