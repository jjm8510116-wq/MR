/* 미래생활 노동조합 PWA — 앱 로직 (외부 라이브러리 없음) */
"use strict";

/* ---------------------------------------------------------------- 저장소 */
const STORE_KEY = {
  posts: "mru.posts.v1",
  events: "mru.events.v1",
  photos: "mru.photos.v1",
  memos: "mru.memos.v1",
  removed: "mru.removedEvents.v1",
};

const memoryFallback = {};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    return value === null || value === undefined ? fallback : value;
  } catch (err) {
    return key in memoryFallback ? memoryFallback[key] : fallback;
  }
}

function write(key, value) {
  memoryFallback[key] = value;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn("저장 공간이 부족합니다:", err && err.name);
    return false;
  }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------------------------------------------------------------- 날짜 도구 */
const DOW = ["일", "월", "화", "수", "목", "금", "토"];

function atMidnight(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function ymd(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
function parseYmd(s) {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function dayDiff(a, b) {
  return Math.round((atMidnight(a) - atMidnight(b)) / 86400000);
}
function fmtKoreanDate(d) {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
}
function fmtStamp(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/* ---------------------------------------------------------------- 교대 근무 */
// 2026-11-29 = 야간 1일차 (사용자 확인). 12일 주기: 주4 · 휴2 · 야4 · 휴2
const SHIFT_ANCHOR = new Date(2026, 10, 29);
const SHIFT_ANCHOR_INDEX = 6; // 사이클 안에서 야간 1일차의 위치
const SHIFT_CYCLE = [
  "주간", "주간", "주간", "주간",
  "휴무", "휴무",
  "야간", "야간", "야간", "야간",
  "휴무", "휴무",
];

function shiftFor(date) {
  const idx = (((SHIFT_ANCHOR_INDEX + dayDiff(date, SHIFT_ANCHOR)) % 12) + 12) % 12;
  const type = SHIFT_CYCLE[idx];
  let day;
  if (type === "주간") day = idx + 1;
  else if (type === "야간") day = idx - 5;
  else day = idx < 6 ? idx - 3 : idx - 9;
  return { type, day, idx };
}
function shiftClass(type) {
  return type === "주간" ? "day" : type === "야간" ? "night" : "off";
}
function shiftShort(type) {
  return type === "주간" ? "주" : type === "야간" ? "야" : "휴";
}

/* ---------------------------------------------------------------- SVG 그림 */
function rollIcon(fill = "#fff", core = "#0B4EA2", paper = "#cfe2fb") {
  return `<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="7" width="14" height="19" rx="3" fill="${fill}" />
    <ellipse cx="11" cy="8.6" rx="7" ry="2.6" fill="${fill}" />
    <ellipse cx="11" cy="8.6" rx="2.4" ry="1" fill="${core}" />
    <path d="M18 9.4c3.6-.9 6.4.2 7.4 2.4 1 2.2.2 4.6-1.6 5.4-1.4.6-2.6-.1-3-1.2" fill="${paper}" />
  </svg>`;
}

// 실제 공지 배너(밴드 스크린샷)를 앱 안에서 다시 그린 일러스트
// 그라디언트 id는 SVG마다 고유해야 한다(같은 문서에 여러 개가 들어가므로)
let svgSeq = 0;
function bannerSvg() {
  const n = (svgSeq += 1);
  return `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="야간식대 통상임금 소급분 지급 안내 배너">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7fbff" /><stop offset="0.55" stop-color="#e8f3ff" /><stop offset="1" stop-color="#d3e8ff" />
    </linearGradient>
    <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1a64c0" /><stop offset="1" stop-color="#0b3f86" />
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#bgGrad)" />
  <path d="M0 250c120-46 220 26 340-8s220-70 300-38v156H0z" fill="#c8e2ff" opacity="0.55" />
  <path d="M0 300c140-38 250 20 360-6s190-40 280-16v82H0z" fill="#b3d6ff" opacity="0.45" />

  <!-- 로고 -->
  <g transform="translate(196 22)">
    <rect x="0" y="6" width="34" height="40" rx="7" fill="#fff" stroke="#0b3f86" stroke-width="2.5" />
    <ellipse cx="17" cy="10" rx="17" ry="6" fill="#fff" stroke="#0b3f86" stroke-width="2.5" />
    <ellipse cx="17" cy="10" rx="5.4" ry="2.2" fill="#0b3f86" />
    <path d="M34 16c9-3 17 0 19.6 6.4 2.4 6-.4 12-5 13.8" fill="#dff0d8" stroke="#0b3f86" stroke-width="2.5" stroke-linejoin="round" />
    <path d="M34 24c7-1.4 12 .6 13.6 4.6" stroke="#8fbf7a" stroke-width="2" fill="none" />
  </g>
  <text x="266" y="46" font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif" font-size="34" font-weight="800" fill="#0b3f86">잘풀리는집</text>
  <text x="268" y="79" font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif" font-size="25" font-weight="800" fill="#10346b">미래생활 노동조합</text>

  <!-- 큰 제목 -->
  <text x="320" y="176" text-anchor="middle" font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif" font-size="42" font-weight="900" fill="#0b2a5c" letter-spacing="-1.5">야간식대 통상임금</text>
  <g>
    <rect x="86" y="196" width="468" height="62" rx="31" fill="url(#bandGrad)" />
    <rect x="92" y="202" width="456" height="50" rx="25" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" />
    <text x="320" y="242" text-anchor="middle" font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif" font-size="42" font-weight="900" fill="#ffe14d" letter-spacing="1">소급분 지급 안내</text>
  </g>

  <!-- 확성기 -->
  <g transform="translate(16 202)">
    <path d="M86 18 44 34v26l42 16z" fill="#e9f2fb" stroke="#5b7ba6" stroke-width="3" stroke-linejoin="round" />
    <ellipse cx="88" cy="46" rx="12" ry="30" fill="#fff" stroke="#5b7ba6" stroke-width="3" />
    <rect x="20" y="36" width="26" height="22" rx="7" fill="#1b4f96" />
    <path d="M40 34 58 26M40 60 58 68" stroke="#5b7ba6" stroke-width="3" stroke-linecap="round" />
  </g>
  <g stroke="#f2a93b" stroke-width="5" stroke-linecap="round">
    <path d="M52 168l10-14M74 176l14-8M34 186l-2-16" />
  </g>

  <!-- 클립보드 · 동전 -->
  <g transform="translate(520 214)">
    <rect x="14" y="10" width="62" height="78" rx="8" fill="#fff" stroke="#2b5e9e" stroke-width="3" />
    <rect x="30" y="2" width="30" height="14" rx="6" fill="#2b5e9e" />
    <g fill="#2b5e9e">
      <circle cx="32" cy="34" r="4" /><rect x="42" y="31" width="22" height="5" rx="2.5" />
      <circle cx="32" cy="52" r="4" /><rect x="42" y="49" width="22" height="5" rx="2.5" />
      <circle cx="32" cy="70" r="4" /><rect x="42" y="67" width="18" height="5" rx="2.5" />
    </g>
  </g>
  <g transform="translate(560 300)">
    <ellipse cx="0" cy="0" rx="34" ry="12" fill="#2f8f4e" />
    <ellipse cx="0" cy="-6" rx="34" ry="12" fill="#3fb463" />
    <ellipse cx="0" cy="-12" rx="34" ry="12" fill="#4fc974" />
    <circle cx="-40" cy="-6" r="13" fill="#f5c542" stroke="#d9a51f" stroke-width="2" />
    <circle cx="-40" cy="-6" r="7" fill="none" stroke="#d9a51f" stroke-width="2" />
    <circle cx="34" cy="-22" r="13" fill="#f5c542" stroke="#d9a51f" stroke-width="2" />
    <circle cx="34" cy="-22" r="7" fill="none" stroke="#d9a51f" stroke-width="2" />
  </g>

  <text x="320" y="336" text-anchor="middle" font-family="'Noto Sans KR','Apple SD Gothic Neo',sans-serif" font-size="15" font-weight="700" fill="#4a6c95">2026. 12. 10. · 미래생활 노동조합</text>
</svg>`.replace(/(bgGrad|bandGrad)/g, (m) => m + n);
}

function albumArt(kind) {
  const common = 'width="100%" height="100%" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"';
  if (kind === "meeting") {
    return `<svg ${common} role="img" aria-label="회의 모습 일러스트">
      <rect width="200" height="200" fill="#e8f1fd" />
      <ellipse cx="100" cy="150" rx="70" ry="16" fill="#cfe0f6" />
      <rect x="42" y="118" width="116" height="16" rx="8" fill="#8fb6e6" />
      <g fill="#2f6db8">
        <circle cx="66" cy="92" r="14" /><rect x="52" y="108" width="28" height="14" rx="7" />
        <circle cx="134" cy="92" r="14" /><rect x="120" y="108" width="28" height="14" rx="7" />
      </g>
      <g fill="#f0b754"><circle cx="100" cy="72" r="16" /><rect x="84" y="90" width="32" height="16" rx="8" /></g>
      <rect x="76" y="60" width="48" height="6" rx="3" fill="#fff" opacity="0.6" />
    </svg>`;
  }
  if (kind === "safety") {
    return `<svg ${common} role="img" aria-label="안전 캠페인 일러스트">
      <rect width="200" height="200" fill="#e6f4ee" />
      <circle cx="100" cy="86" r="38" fill="#f6c453" />
      <path d="M100 62v28l16 10" stroke="#7a5310" stroke-width="7" stroke-linecap="round" fill="none" />
      <rect x="56" y="140" width="88" height="12" rx="6" fill="#7fc9a4" />
      <rect x="70" y="158" width="60" height="10" rx="5" fill="#a9dcc2" />
      <g fill="#2f8f66"><circle cx="48" cy="66" r="10" /><circle cx="152" cy="66" r="10" /></g>
    </svg>`;
  }
  if (kind === "gift") {
    return `<svg ${common} role="img" aria-label="명절 선물 일러스트">
      <rect width="200" height="200" fill="#fdf3e6" />
      <rect x="46" y="86" width="66" height="62" rx="8" fill="#e9a75b" />
      <rect x="46" y="86" width="66" height="16" rx="8" fill="#f3c187" />
      <path d="M79 86v62" stroke="#c9822f" stroke-width="6" />
      <rect x="104" y="106" width="56" height="42" rx="7" fill="#d9866a" />
      <path d="M104 118h56" stroke="#b96a4f" stroke-width="6" />
      <path d="M132 106c8-14 4-22-4-20-7 2-4 14 4 20z" fill="#b96a4f" />
    </svg>`;
  }
  return `<svg ${common} role="img" aria-label="행사 사진 일러스트">
    <rect width="200" height="200" fill="#e8f1fd" />
    <circle cx="100" cy="78" r="26" fill="#f6e07a" />
    <path d="M40 160c0-26 27-42 60-42s60 16 60 42z" fill="#2f6db8" />
    <circle cx="100" cy="104" r="16" fill="#f4c9a8" />
    <path d="M40 160h120v20H40z" fill="#cfe0f6" />
  </svg>`;
}

/* ---------------------------------------------------------------- 시드 데이터 */
const NOTICE_BODY = `야간식대를 통상임금에 반영하면서, 그동안의 차액을 소급해 지급한다는 공지입니다.

· 게시: 2026년 12월 10일 오전 8:57 · 작성 김형준
· 제목: 야간식대 통상임금 소급분 지급 안내

지급 대상과 산정 방법, 지급 일정 같은 세부 내용은 이 화면에 아직 옮겨지지 않았습니다. 밴드 공지 원문을 전달해 주시면 이 카드에 그대로 반영하겠습니다.

문의는 조합 집행부로 해 주세요.`;

const SEED_POSTS = [
  {
    id: "seed-notice-1",
    tag: "공지사항",
    title: "야간식대 통상임금 소급분 지급 안내",
    author: "김형준",
    date: "2026-12-10T08:57:00+09:00",
    dateLabel: "2026. 12. 10. 08:57",
    pinned: true,
    banner: true,
    body: NOTICE_BODY,
    real: true,
  },
];

const TEMPLATES = [
  {
    tag: "공지사항",
    title: "동절기 안전보건 유의사항 안내",
    body: `[예시 양식 · 실제 내용 전달 시 반영]

○ 배포일: 2026. ○. ○.
○ 대상: 전 사업장 조합원
○ 내용
  1. 한파·결빙 구간 이동 시 안전 수칙
  2. 야간 근무 시 보온·휴식 기준
  3. 이상 발생 시 보고 절차 및 담당자 연락처
○ 문의: 조합 사무국`,
  },
  {
    tag: "운영회의",
    title: "제○차 운영회의 결과 공유",
    body: `[예시 양식 · 실제 내용 전달 시 반영]

○ 일시: 2026. ○. ○. (○) ○○:○○
○ 장소: ○○ / 참석: ○명
○ 안건
  1. (안건 1) — 결정: ○○
  2. (안건 2) — 결정: ○○
○ 후속 조치: 담당 ○○, 기한 ○○
○ 다음 회의: 2026. ○. ○.`,
  },
  {
    tag: "노사협의회",
    title: "2026년 제○차 노사협의회 개최 안내",
    body: `[예시 양식 · 실제 내용 전달 시 반영]

○ 일시: 2026. ○. ○. (○) ○○:○○
○ 장소: ○○
○ 참석: 노측 ○명 / 사측 ○명
○ 안건
  1. ○○
  2. ○○
○ 사전 의견: 회의 ○일 전까지 조합원 의견을 모아 주세요.`,
  },
  {
    tag: "회계현황",
    title: "2026년 ○분기 회계현황 보고",
    body: `[예시 양식 · 실제 내용 전달 시 반영]

○ 기간: 2026. ○. ○. ~ 2026. ○. ○.
○ 수입: ○○원 (조합비 ○○원, 기타 ○○원)
○ 지출: ○○원 (행사 ○○원, 운영 ○○원, 지원 ○○원)
○ 잔액: ○○원
○ 증빙: 첨부 ○건
※ 금액은 실제 결산 자료를 받은 뒤 채웁니다.`,
  },
  {
    tag: "감사자료",
    title: "2026년 회계감사 자료 목록",
    body: `[예시 양식 · 실제 내용 전달 시 반영]

○ 감사 기간: 2026. ○. ○. ~ ○. ○.
○ 감사인: ○○
○ 제출 자료
  1. 조합비 수납 대장
  2. 지출 결의서 및 영수증
  3. 통장 거래 내역
○ 지적사항 및 조치: ○○`,
  },
];

const SEED_EVENTS = [
  { id: "seed-ev-1", date: "2026-12-01", time: "", title: "노조회의", kind: "union" },
  { id: "seed-ev-2", date: "2026-12-20", time: "17:00", title: "송년회 · 퇴근", kind: "personal" },
];

const SEED_ALBUMS = [
  { id: "album-1", kind: "party", title: "2026 송년회", sub: "예시 앨범 · 12월" },
  { id: "album-2", kind: "meeting", title: "12월 노조회의", sub: "예시 앨범 · 12월" },
  { id: "album-3", kind: "safety", title: "하계 안전보건 캠페인", sub: "예시 앨범 · 여름" },
  { id: "album-4", kind: "gift", title: "명절 선물 배송", sub: "예시 앨범 · 명절" },
];

/* ---------------------------------------------------------------- 상태 */
const state = {
  tab: "posts",
  tag: "전체",
  query: "",
  calMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  posts: read(STORE_KEY.posts, []),
  events: read(STORE_KEY.events, []),
  removed: read(STORE_KEY.removed, []),
  photos: read(STORE_KEY.photos, []),
  memos: read(STORE_KEY.memos, []),
  deferredPrompt: null,
};

function allPosts() {
  return SEED_POSTS.concat(state.posts);
}
function allEvents() {
  return SEED_EVENTS.concat(state.events)
    .filter((ev) => !state.removed.includes(ev.id))
    .sort((a, b) => (a.date + (a.time || "99:99")).localeCompare(b.date + (b.time || "99:99")));
}
function eventsOn(dateStr) {
  return allEvents().filter((ev) => ev.date === dateStr);
}

/* ---------------------------------------------------------------- 화면 전환 */
const panels = {
  posts: document.getElementById("panel-posts"),
  calendar: document.getElementById("panel-calendar"),
  photos: document.getElementById("panel-photos"),
  info: document.getElementById("panel-info"),
};
const fab = document.getElementById("fab-write");

function setTab(name) {
  if (!panels[name]) return;
  state.tab = name;
  Object.entries(panels).forEach(([key, el]) => {
    el.hidden = key !== name;
  });
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.panel === name));
  });
  fab.hidden = name !== "posts";
  if (name === "calendar") renderCalendar();
  window.scrollTo(0, 0);
  try {
    history.replaceState(null, "", "#" + name);
  } catch (err) {
    /* file:// 에서는 생략 */
  }
}

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.dataset.panel));
});

/* ---------------------------------------------------------------- 게시글 */
const postList = document.getElementById("post-list");
const templateList = document.getElementById("template-list");
const tplSection = document.getElementById("tpl-section");
const postsHead = document.getElementById("posts-head");
const postsCount = document.getElementById("posts-count");
const searchInput = document.getElementById("search-input");

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function matchesQuery(text, query) {
  return !query || String(text).toLowerCase().includes(query);
}

function renderPosts() {
  const q = state.query.trim().toLowerCase();
  const tag = state.tag;

  const posts = allPosts().filter((p) => {
    const tagOk = tag === "전체" || p.tag === tag;
    return tagOk && (matchesQuery(p.title, q) || matchesQuery(p.body, q) || matchesQuery(p.tag, q));
  });

  if (posts.length === 0) {
    const emptyMsg = q
      ? `‘${escapeHtml(state.query)}’에 해당하는 글이 없습니다.`
      : tag === "전체"
        ? "아직 올라온 글이 없습니다. 오른쪽 아래 <b>글쓰기</b>로 첫 글을 남겨 보세요."
        : `#${tag} 분류에는 아직 글이 없습니다. 아래 양식으로 첫 글을 써 보세요.`;
    postList.innerHTML = `<div class="empty">${emptyMsg}</div>`;
  } else {
    postList.innerHTML = posts
      .map(
        (p) => `<button type="button" class="post" data-post="${p.id}">
        ${p.banner ? `<span class="post-thumb" aria-hidden="true">${bannerSvg()}</span>` : ""}
        <span class="post-body">
          <span class="post-top">
            <span class="tag">#${p.tag}</span>
            ${p.pinned ? '<span class="pin">📌 고정</span>' : ""}
            ${p.real ? "" : '<span class="tag tag-mine">내가 쓴 글</span>'}
          </span>
          <span class="post-title">${escapeHtml(p.title)}</span>
          <span class="post-excerpt">${escapeHtml(p.body.replace(/\[예시 양식[^\]]*\]/g, "").trim())}</span>
          <span class="post-meta">
            <span class="avatar" aria-hidden="true"></span>
            <span>${escapeHtml(p.author)}</span>
            <span>·</span>
            <span>${p.dateLabel || fmtStamp(p.date)}</span>
          </span>
        </span>
      </button>`
      )
      .join("");
  }

  postsHead.textContent = tag === "전체" ? "전체글" : `#${tag}`;
  postsCount.textContent = `${posts.length}건${q ? ` · 검색 “${state.query.trim()}”` : ""}`;

  const templates = TEMPLATES.filter((t) => tag === "전체" || t.tag === tag);
  if (templates.length === 0 || q) {
    tplSection.hidden = true;
  } else {
    tplSection.hidden = false;
    templateList.innerHTML = templates
      .map(
        (t, i) => `<details class="template" data-tpl="${i}">
        <summary>
          <span class="t-tag">#${t.tag}</span>
          <span class="t-title">${escapeHtml(t.title)}</span>
          <span class="t-arrow" aria-hidden="true">▾</span>
        </summary>
        <div class="template-body">
          <span class="badge-sample">예시 양식 · 실제 내용 전달 시 반영</span>
          <div style="white-space:pre-wrap">${escapeHtml(t.body.replace(/\[예시 양식[^\]]*\]\s*/, ""))}</div>
          <button type="button" class="btn-ghost" style="margin-top:10px" data-fill="${i}">이 양식으로 글쓰기</button>
        </div>
      </details>`
      )
      .join("");
  }
}

document.getElementById("tag-chips").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  state.tag = chip.dataset.tag;
  document.querySelectorAll("#tag-chips .chip").forEach((c) => {
    c.setAttribute("aria-pressed", String(c.dataset.tag === state.tag));
  });
  renderPosts();
});

let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = searchInput.value;
    renderPosts();
  }, 120);
});

postList.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-post]");
  if (!btn) return;
  const post = allPosts().find((p) => p.id === btn.dataset.post);
  if (post) openPost(post);
});

templateList.addEventListener("click", (e) => {
  const fill = e.target.closest("[data-fill]");
  if (!fill) return;
  const t = TEMPLATES.filter((t2) => state.tag === "전체" || t2.tag === state.tag)[Number(fill.dataset.fill)];
  if (t) openCompose({ tag: t.tag, title: t.title, body: t.body.replace(/\[예시 양식[^\]]*\]\s*/, "") });
});

/* ---------------------------------------------------------------- 오버레이 */
const overlayRoot = document.getElementById("overlay-root");

function closeOverlay() {
  overlayRoot.innerHTML = "";
  document.body.style.overflow = "";
}

function mountSheet(html) {
  overlayRoot.innerHTML = `<div class="overlay" data-overlay><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  document.body.style.overflow = "hidden";
  const overlay = overlayRoot.querySelector("[data-overlay]");
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.closest("[data-close]")) closeOverlay();
  });
  return overlay;
}

function openPost(post) {
  const mine = !post.real;
  mountSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${escapeHtml(post.title)}</h3>
      <button type="button" class="sheet-close" data-close aria-label="닫기">✕</button>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
      <span class="tag">#${post.tag}</span>
      ${post.pinned ? '<span class="pin">📌 고정</span>' : ""}
      ${mine ? '<span class="tag tag-mine">내가 쓴 글</span>' : ""}
    </div>
    ${post.banner ? `<div class="banner">${bannerSvg()}</div>` : ""}
    <div class="post-full">${escapeHtml(post.body)}</div>
    <div class="post-meta" style="margin-top:16px">
      <span class="avatar" aria-hidden="true"></span>
      <span>${escapeHtml(post.author)}</span><span>·</span><span>${post.dateLabel || fmtStamp(post.date)}</span>
    </div>
    ${mine
      ? `<button type="button" class="btn-ghost" style="margin-top:16px;color:#c0392b" data-delete-post="${post.id}">이 글 삭제</button>`
      : `<p class="tiny" style="margin-top:16px">이 글은 기기에 저장된 사본입니다. 밴드 원문과 다를 수 있어요.</p>`}
  `);
  const delBtn = overlayRoot.querySelector("[data-delete-post]");
  if (delBtn) {
    delBtn.addEventListener("click", () => {
      state.posts = state.posts.filter((p) => p.id !== post.id);
      write(STORE_KEY.posts, state.posts);
      closeOverlay();
      renderPosts();
    });
  }
}

function openCompose(prefill) {
  const tags = ["공지사항", "운영회의", "노사협의회", "회계현황", "감사자료"];
  const initial = prefill || { tag: state.tag === "전체" ? "공지사항" : state.tag, title: "", body: "" };
  mountSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>새 글 작성</h3>
      <button type="button" class="sheet-close" data-close aria-label="닫기">✕</button>
    </div>
    <div class="field">
      <label for="cp-tag">분류</label>
      <select id="cp-tag">
        ${tags.map((t) => `<option value="${t}" ${t === initial.tag ? "selected" : ""}>#${t}</option>`).join("")}
      </select>
    </div>
    <div class="field">
      <label for="cp-title">제목</label>
      <input type="text" id="cp-title" value="${escapeHtml(initial.title)}" placeholder="제목을 입력하세요" />
    </div>
    <div class="field">
      <label for="cp-body">내용</label>
      <textarea id="cp-body" placeholder="내용을 입력하세요">${escapeHtml(initial.body)}</textarea>
    </div>
    <button type="button" class="btn-primary" id="cp-save">저장</button>
    <p class="tiny" style="margin-top:10px">작성한 글은 이 기기 브라우저에만 저장됩니다. 조합 밴드에는 자동으로 올라가지 않아요.</p>
  `);
  const overlay = overlayRoot.querySelector("[data-overlay]");
  overlay.querySelector("#cp-save").addEventListener("click", () => {
    const title = overlay.querySelector("#cp-title").value.trim();
    const body = overlay.querySelector("#cp-body").value.trim();
    if (!title) {
      overlay.querySelector("#cp-title").focus();
      return;
    }
    const post = {
      id: uid(),
      tag: overlay.querySelector("#cp-tag").value,
      title,
      body: body || "(내용 없음)",
      author: "나",
      date: new Date().toISOString(),
      real: false,
    };
    state.posts.unshift(post);
    const saved = write(STORE_KEY.posts, state.posts);
    closeOverlay();
    state.query = "";
    searchInput.value = "";
    state.tag = "전체";
    document.querySelectorAll("#tag-chips .chip").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.tag === "전체")));
    renderPosts();
    if (!saved) alert("저장 공간이 부족해 글을 기기에 보관하지 못했습니다.");
  });
}

fab.addEventListener("click", () => openCompose(null));

/* ---------------------------------------------------------------- 일정 */
const banner = document.getElementById("shift-banner");
const sbDate = document.getElementById("sb-date");
const sbType = document.getElementById("sb-type");
const sbDay = document.getElementById("sb-day");
const sbNote = document.getElementById("sb-note");
const sbProgress = document.getElementById("sb-progress");
const calTitle = document.getElementById("cal-title");
const calGrid = document.getElementById("cal-grid");

function renderShiftBanner() {
  const today = new Date();
  const s = shiftFor(today);
  banner.classList.remove("day", "night", "off");
  banner.classList.add("shift-banner");
  if (s.type === "야간") banner.classList.add("night");
  if (s.type === "휴무") banner.classList.add("off");

  sbDate.textContent = `오늘 ${fmtKoreanDate(today)}`;
  sbType.textContent = s.type;
  sbDay.textContent = s.type === "휴무" ? `휴무 ${s.day}일 차` : `${s.type} ${s.day}일 차`;

  // 다음 근무 형태로 바뀌는 날
  let next = null;
  for (let i = 1; i <= 12; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const ns = shiftFor(d);
    if (ns.type !== s.type) {
      next = { date: d, type: ns.type, day: ns.day };
      break;
    }
  }
  const wake = s.type === "주간" ? "기상 06:30" : s.type === "야간" ? "기상 18:30" : "휴무일";
  sbNote.innerHTML = next
    ? `${wake} · ${next.date.getMonth() + 1}/${next.date.getDate()}(${DOW[next.date.getDay()]})부터 ${next.type} ${next.day}일 차`
    : wake;

  const total = s.type === "휴무" ? 2 : 4;
  sbProgress.innerHTML = Array.from({ length: total }, (_, i) => `<span class="${i < s.day ? "on" : ""}"></span>`).join("");
}

function renderCalendar() {
  const month = state.calMonth;
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const todayStr = ymd(new Date());

  calTitle.textContent = `${month.getFullYear()}년 ${month.getMonth() + 1}월`;

  let html = DOW.map((d, i) => `<div class="cal-dow ${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${d}</div>`).join("");
  for (let i = 0; i < startDow; i += 1) html += '<div class="cal-cell blank"></div>';

  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = new Date(month.getFullYear(), month.getMonth(), d);
    const s = shiftFor(date);
    const key = ymd(date);
    const evs = eventsOn(key);
    const dots = evs.length
      ? `<span class="dots">${evs.slice(0, 3).map((e) => `<i class="${e.kind === "personal" ? "personal" : ""}"></i>`).join("")}</span>`
      : "";
    html += `<button type="button" class="cal-cell ${shiftClass(s.type)} ${key === todayStr ? "is-today" : ""}"
      data-day="${key}" aria-label="${date.getMonth() + 1}월 ${d}일 ${s.type}${evs.length ? `, 일정 ${evs.length}건` : ""}">
      <span class="d">${d}</span>
      <span class="s">${shiftShort(s.type)}</span>
      ${dots}
    </button>`;
  }
  const cells = startDow + daysInMonth;
  const tail = (7 - (cells % 7)) % 7;
  for (let i = 0; i < tail; i += 1) html += '<div class="cal-cell blank"></div>';

  calGrid.innerHTML = html;
}

calGrid.addEventListener("click", (e) => {
  const cell = e.target.closest("[data-day]");
  if (cell) openDay(cell.dataset.day);
});

document.getElementById("cal-prev").addEventListener("click", () => {
  state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() - 1, 1);
  renderCalendar();
});
document.getElementById("cal-next").addEventListener("click", () => {
  state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() + 1, 1);
  renderCalendar();
});
document.getElementById("cal-today").addEventListener("click", () => {
  const now = new Date();
  state.calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  renderCalendar();
});

const eventList = document.getElementById("event-list");
const eventCount = document.getElementById("event-count");

function renderEvents() {
  const evs = allEvents();
  const todayStr = ymd(new Date());
  eventCount.textContent = `${evs.length}건`;
  if (!evs.length) {
    eventList.innerHTML = '<div class="empty">등록된 일정이 없습니다. 아래에서 추가해 보세요.</div>';
    return;
  }
  eventList.innerHTML = evs
    .map((ev) => {
      const d = parseYmd(ev.date);
      const past = ev.date < todayStr;
      return `<div class="event-row" style="${past ? "opacity:.55" : ""}">
        <div class="event-date"><b>${d.getDate()}</b><small>${d.getMonth() + 1}월 ${DOW[d.getDay()]}</small></div>
        <div class="event-main">
          <strong>${escapeHtml(ev.title)}</strong>
          <em>${ev.time ? ev.time + " · " : ""}<span class="kind-pill ${ev.kind === "personal" ? "kind-personal" : "kind-union"}">${ev.kind === "personal" ? "개인" : "조합"}</span></em>
        </div>
        <button type="button" class="row-del" data-del-ev="${ev.id}" aria-label="일정 삭제">✕</button>
      </div>`;
    })
    .join("");
}

eventList.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-del-ev]");
  if (!btn) return;
  const id = btn.dataset.delEv;
  state.events = state.events.filter((ev) => ev.id !== id);
  write(STORE_KEY.events, state.events);
  if (SEED_EVENTS.some((ev) => ev.id === id) && !state.removed.includes(id)) {
    state.removed.push(id);
    write(STORE_KEY.removed, state.removed);
  }
  renderEvents();
  renderCalendar();
});

function addEvent(dateStr, title, time, kind) {
  state.events.push({ id: uid(), date: dateStr, time: time || "", title, kind: kind || "union" });
  write(STORE_KEY.events, state.events);
  renderEvents();
  renderCalendar();
}

document.getElementById("ev-add").addEventListener("click", () => {
  const titleEl = document.getElementById("ev-title");
  const dateEl = document.getElementById("ev-date");
  const timeEl = document.getElementById("ev-time");
  const kindEl = document.getElementById("ev-kind");
  const title = titleEl.value.trim();
  const date = dateEl.value || ymd(new Date());
  if (!title) {
    titleEl.focus();
    return;
  }
  addEvent(date, title, timeEl.value, kindEl.value);
  titleEl.value = "";
  timeEl.value = "";
  const d = parseYmd(date);
  state.calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  renderCalendar();
});

function openDay(dateStr) {
  const d = parseYmd(dateStr);
  const s = shiftFor(d);
  const evs = eventsOn(dateStr);
  mountSheet(`
    <div class="sheet-grip"></div>
    <div class="sheet-head">
      <h3>${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})</h3>
      <button type="button" class="sheet-close" data-close aria-label="닫기">✕</button>
    </div>
    <div class="shift-banner ${s.type === "야간" ? "night" : s.type === "휴무" ? "off" : ""}" style="margin-bottom:14px">
      <div class="sb-date">근무</div>
      <div class="sb-main"><span class="sb-type">${s.type}</span><span class="sb-day">${s.type === "휴무" ? `휴무 ${s.day}일 차` : `${s.type} ${s.day}일 차`}</span></div>
      <div class="sb-note">${s.type === "주간" ? "기상 06:30" : s.type === "야간" ? "기상 18:30" : "오늘은 휴무입니다"}</div>
    </div>
    <div class="section-head" style="margin-bottom:8px"><h2>일정</h2><span class="count">${evs.length}건</span></div>
    <div class="event-list" style="margin-bottom:14px">
      ${evs.length
        ? evs.map((ev) => `<div class="event-row">
            <div class="event-date"><b style="font-size:12px">${ev.time || "종일"}</b></div>
            <div class="event-main"><strong>${escapeHtml(ev.title)}</strong>
            <em><span class="kind-pill ${ev.kind === "personal" ? "kind-personal" : "kind-union"}">${ev.kind === "personal" ? "개인" : "조합"}</span></em></div>
          </div>`).join("")
        : '<div class="empty" style="padding:16px">이 날은 일정이 없습니다.</div>'}
    </div>
    <div class="field"><label for="day-title">이 날 일정 추가</label><input type="text" id="day-title" placeholder="예) 노조회의" /></div>
    <div class="btn-row" style="margin-bottom:10px">
      <div class="field" style="flex:1;margin:0"><label class="sr-only" for="day-time">시간</label><input type="time" id="day-time" /></div>
      <div class="field" style="flex:1;margin:0"><label class="sr-only" for="day-kind">구분</label>
        <select id="day-kind"><option value="union">조합</option><option value="personal">개인</option></select></div>
    </div>
    <button type="button" class="btn-primary" id="day-add">추가</button>
  `);
  const overlay = overlayRoot.querySelector("[data-overlay]");
  overlay.querySelector("#day-add").addEventListener("click", () => {
    const title = overlay.querySelector("#day-title").value.trim();
    if (!title) return;
    addEvent(dateStr, title, overlay.querySelector("#day-time").value, overlay.querySelector("#day-kind").value);
    closeOverlay();
    openDay(dateStr);
  });
}

/* ---------------------------------------------------------------- 사진첩 */
const photoGrid = document.getElementById("photo-grid");
const photoCount = document.getElementById("photo-count");
const photoInput = document.getElementById("photo-input");

function renderPhotos() {
  document.getElementById("album-banner").innerHTML = bannerSvg();
  const uploads = state.photos
    .map(
      (ph) => `<div class="photo-card">
        <img class="thumb" src="${ph.data}" alt="${escapeHtml(ph.title)}" loading="lazy" />
        <button type="button" class="photo-del" data-del-photo="${ph.id}" aria-label="사진 삭제">✕</button>
        <div class="cap"><strong>${escapeHtml(ph.title)}</strong><span>${fmtStamp(ph.date)}</span></div>
      </div>`
    )
    .join("");
  const albums = SEED_ALBUMS.map(
    (a) => `<div class="photo-card">
      <div class="thumb-svg" aria-hidden="true">${albumArt(a.kind)}</div>
      <div class="cap"><strong>${escapeHtml(a.title)}</strong><span>${escapeHtml(a.sub)}</span></div>
    </div>`
  ).join("");
  photoGrid.innerHTML = uploads + albums;
  photoCount.textContent = `내 사진 ${state.photos.length}장`;
}

photoGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-del-photo]");
  if (!btn) return;
  state.photos = state.photos.filter((ph) => ph.id !== btn.dataset.delPhoto);
  write(STORE_KEY.photos, state.photos);
  renderPhotos();
});

document.getElementById("photo-add").addEventListener("click", () => photoInput.click());

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1000;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image load failed"));
    };
    img.src = url;
  });
}

photoInput.addEventListener("change", async () => {
  const files = Array.from(photoInput.files || []);
  if (!files.length) return;
  for (const file of files) {
    try {
      const data = await shrinkImage(file);
      const base = file.name.replace(/\.[^.]+$/, "");
      const title = /^[0-9a-f_\- ]{6,}$/i.test(base) || !base ? "내 사진" : base.slice(0, 24);
      state.photos.unshift({ id: uid(), title, date: new Date().toISOString(), data });
    } catch (err) {
      alert("사진을 읽지 못했습니다: " + file.name);
    }
  }
  const saved = write(STORE_KEY.photos, state.photos);
  renderPhotos();
  photoInput.value = "";
  if (!saved) alert("저장 공간이 부족합니다. 사진 수를 줄이거나 오래된 사진을 지워 주세요.");
});

/* ---------------------------------------------------------------- 메모 */
const memoList = document.getElementById("memo-list");
const memoInput = document.getElementById("memo-input");
const memoCount = document.getElementById("memo-count");

function renderMemos() {
  memoCount.textContent = `${state.memos.length}개`;
  if (!state.memos.length) {
    memoList.innerHTML = '<p class="tiny">아직 저장한 메모가 없습니다.</p>';
    return;
  }
  memoList.innerHTML = state.memos
    .map(
      (m) => `<div class="memo">
        <p>${escapeHtml(m.text)}<time>${fmtStamp(m.date)}</time></p>
        <button type="button" class="memo-del" data-del-memo="${m.id}" aria-label="메모 삭제">✕</button>
      </div>`
    )
    .join("");
}

memoList.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-del-memo]");
  if (!btn) return;
  state.memos = state.memos.filter((m) => m.id !== btn.dataset.delMemo);
  write(STORE_KEY.memos, state.memos);
  renderMemos();
});

document.getElementById("memo-add").addEventListener("click", () => {
  const text = memoInput.value.trim();
  if (!text) {
    memoInput.focus();
    return;
  }
  state.memos.unshift({ id: uid(), text, date: new Date().toISOString() });
  write(STORE_KEY.memos, state.memos);
  memoInput.value = "";
  renderMemos();
});

/* ---------------------------------------------------------------- 설치 · 오프라인 */
const installButtons = [document.getElementById("install-btn"), document.getElementById("install-btn-2")].filter(Boolean);

function setInstallVisible(visible) {
  installButtons.forEach((b) => {
    b.hidden = !visible;
  });
  if (installButtons[0]) installButtons[0].style.display = visible ? "" : "none";
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.deferredPrompt = e;
  setInstallVisible(true);
});

window.addEventListener("appinstalled", () => {
  state.deferredPrompt = null;
  setInstallVisible(false);
});

installButtons.forEach((btn) => {
  btn.addEventListener("click", async () => {
    if (!state.deferredPrompt) {
      setTab("info");
      alert("Chrome 메뉴(⋮)에서 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택해 주세요.");
      return;
    }
    state.deferredPrompt.prompt();
    try {
      await state.deferredPrompt.userChoice;
    } catch (err) {
      /* 무시 */
    }
    state.deferredPrompt = null;
    setInstallVisible(false);
  });
});

const offlineChip = document.getElementById("offline-chip");
function updateOnline() {
  offlineChip.hidden = navigator.onLine;
}
window.addEventListener("online", updateOnline);
window.addEventListener("offline", updateOnline);
updateOnline();

/* ---------------------------------------------------------------- 시작 */
function boot() {
  renderPosts();
  renderShiftBanner();
  renderCalendar();
  renderEvents();
  renderPhotos();
  renderMemos();

  // 기본 일정 입력 날짜 = 오늘
  document.getElementById("ev-date").value = ymd(new Date());

  const hash = (location.hash || "").replace("#", "");
  setTab(panels[hash] ? hash : "posts");

  if (window.matchMedia("(display-mode: standalone)").matches) setInstallVisible(false);

  // 하루가 바뀌어도 배너가 맞도록 1분마다 확인
  setInterval(() => {
    const before = sbDate.textContent;
    renderShiftBanner();
    if (before !== sbDate.textContent) renderCalendar();
  }, 60000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((err) => console.warn("SW 등록 실패", err));
  });
}
