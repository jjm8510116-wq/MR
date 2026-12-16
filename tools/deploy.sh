#!/usr/bin/env bash
# 미래생활 노동조합 — GitHub 저장소가 준비된 뒤 실행하는 배포 스크립트
# 사용법: bash tools/deploy.sh   (저장소 jjm8510116-wq/MR 이 이미 만들어져 있어야 함)
set -euo pipefail
cd "$(dirname "$0")/.."

REPO="jjm8510116-wq/MR"

echo "1) 저장소 확인"
gh repo view "$REPO" --json name,visibility,defaultBranchRef >/dev/null

echo "2) 원격 연결"
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${REPO}.git"

echo "3) 푸시 (main)"
git branch -M main
git push -u origin main --force

echo "4) GitHub Pages 활성화 (main / 루트)"
gh api -X POST "repos/${REPO}/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 \
  || gh api -X PUT "repos/${REPO}/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null

echo "5) 빌드 상태 대기"
for i in $(seq 1 30); do
  STATUS=$(gh api "repos/${REPO}/pages" --jq '.status' 2>/dev/null || echo "none")
  echo "   status: ${STATUS}"
  [ "$STATUS" = "built" ] && break
  sleep 10
done

echo "6) HTTP 확인"
curl -s -o /dev/null -w "index.html %{http_code}\n" "https://jjm8510116-wq.github.io/MR/"
curl -s -o /dev/null -w "manifest.json %{http_code}\n" "https://jjm8510116-wq.github.io/MR/manifest.json"
curl -s -o /dev/null -w "sw.js %{http_code}\n" "https://jjm8510116-wq.github.io/MR/sw.js"
curl -s -o /dev/null -w "app.js %{http_code}\n" "https://jjm8510116-wq.github.io/MR/assets/app.js"
curl -s -o /dev/null -w "styles.css %{http_code}\n" "https://jjm8510116-wq.github.io/MR/assets/styles.css"
curl -s -o /dev/null -w "icon-512.png %{http_code}\n" "https://jjm8510116-wq.github.io/MR/icon-512.png"
