// ============================================================
// 데일카네기 공개과정 홍보 사이트 생성기
// 실행: node build.js  →  ./dist 폴더에 전체 페이지 생성
// ============================================================
const fs = require("fs");
const path = require("path");
const { BASE_URL, YEAR_LABEL, NEXT_TERM, FORM_ENDPOINT, PHONE, SCHEDULE: SCHEDULE_RAW, REGIONS, BRANCH, COURSES, REVIEWS, ALUMNI } = require("./data.js");
// 본사 금액을 아직 받지 못한 기수(data.js feeEst)는 금액을 어디에도 적지 않는다 — 읽을 때 fee 를 비워 표·문장·구조화 데이터에서 함께 빠지게 한다 (2026-12-24 사장님)
const SCHEDULE = SCHEDULE_RAW.map((r) => (r.feeEst ? { ...r, fee: null } : r));
const GUIDES_REF = require("./guides-reference.js");
const GUIDES_COL = require("./guides-columns.js");
const GUIDES_INHOUSE = require("./guides-inhouse.js"); // 조직·기업교육 문제형 칼럼 (2026-09)
const GUIDES = [...GUIDES_REF, ...GUIDES_COL, ...GUIDES_INHOUSE];
const TOPICS = require("./topics.js"); // 검색어별 기업교육 주제 페이지 (2026-09)
const CC = require("./ceo-content.js");

const OUT = path.join(__dirname, "docs"); // GitHub Pages 배포 폴더 (main 브랜치 /docs)
const CSS_VER = Date.now().toString(36); // 빌드마다 갱신 — CSS 캐시 어긋남 방지
fs.mkdirSync(OUT, { recursive: true });

const fee = (v) => (v == null ? "상담 시 안내" : v.toLocaleString("ko-KR") + "원");
// 행의 수강료 — 본사 금액을 받기 전인 기수(data.js feeEst)는 금액 대신 '추후 확정'이라고만 적는다
//   (2026-12-24 사장님 "금액 예정으로 되어 있는건 지워줄래? 미정으로 하든지 추후 정한다고". 12-02~12-23 에는 지난 기수 금액에 '(예정)'을 붙여 적었다)
const feeOf = (r) => (r.feeEst ? "추후 확정" : fee(r.fee));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ------------------------------------------------------------
// 개강 상태 — 빌드 시점(KST) 기준. 페이지에서도 접속 시점 기준으로 다시 계산(레이아웃 하단 스크립트)
//   open이 "MM.DD"가 아니면(예: "9월 중") 일정 미정(tba)
//   접수 중(open) → 개강 7일 이내(soon, 접수는 시작 일주일 전까지) → 개강 완료(past) → 수료일 경과(done)
// ------------------------------------------------------------
const TODAY_KST = (() => { const d = new Date(Date.now() + 9 * 3600 * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); })();
// 날짜 해석은 카네기2와 공유하는 ../site2/lib-dates.js 한 곳에만 둔다 (2026-09-30 점검 A1).
//   예전 "오늘과 달 번호 차" 방식은 7월에 빌드하면 10월 개강·1월 수료 기수의 수료일이 올해 1월로 읽혀 '종료'로 찍혔다.
//   수료일은 개강일을 기준으로 읽는다(closeDate) — 12주 과정이 10월에 열리면 수료는 이듬해 1월. 검사는 `node ../site2/test-dates.js`.
const D = require("../site2/lib-dates.js");
const schedDate = (mmdd, ref = TODAY_KST) => D.schedDate(mmdd, ref);
const closeDate = (r) => D.closeDate(r, TODAY_KST);
const isoDay = D.isoDay;
const ST_LABEL = { open: "접수 중", soon: "마감 임박", past: "개강 완료", done: "종료", tba: "일정 문의" };
function schedStatus(r) { const key = D.schedStatus(r, TODAY_KST); return { key, label: ST_LABEL[key] }; }
const isActive = (r) => D.isActive(r, TODAY_KST);
// 개강 연도 — 1월 개강 기수(서울 CEO 104 2027.01.12)가 "2026년"으로 찍히지 않게 데이터 날짜에서 읽는다.
//   날짜가 없는 기수("3월 중")는 YEAR_LABEL 의 해로 읽는다 — 1970 이 나와 이천·천안아산 페이지가 "1970년 3월 중 개강, 매주 요일"로 올라가 있었다 (2026-12-09)
const hasOpenDate = (r) => D.schedDate(r.open, TODAY_KST) != null;
const openYear = (r) => (hasOpenDate(r) ? new Date(D.schedDate(r.open, TODAY_KST)).getUTCFullYear() : BASE_YEAR);
// 일정표 날짜 칸 — YEAR_LABEL(2026 하반기)과 다른 해에 열리는 기수만 연도를 붙인다 ("2027.01.12")
const BASE_YEAR = parseInt(YEAR_LABEL, 10);
// 올해(YEAR_LABEL) 묶음에 드는 기수인가 — 일정 미정(tba)은 올해 쪽으로 센다(openYear 가 BASE_YEAR 를 돌려준다)
const inBaseYear = (r) => openYear(r) === BASE_YEAR;
const openLabel = (r) => (inBaseYear(r) ? r.open : `${openYear(r)}.${r.open}`);
// 사전 안내를 앞세울 때 — 올해 기수 가운데 이미 개강(종료 포함)한 쪽이 더 많을 때 (2026-10-22 사장님 "내년 과정 있으니 미리 문의하는 시스템… 사이트에 잘 반영해줘").
//   맨 위 알림 띠·홈 첫 화면·상담 창·모바일 메뉴·푸터·빈 일정 칸이 '다음 기수 사전 안내'를 앞세운다. 내년 SCHEDULE 이 들어오면 저절로 꺼진다
const PREP = SCHEDULE.filter((r) => !isActive(r)).length > SCHEDULE.filter(isActive).length;
const PREP_LINE = `${NEXT_TERM} 과정 사전 안내 신청을 받고 있습니다`;
// 남은 기수가 0개가 되면 '대부분'·'남은 일정'이 틀린 말이 된다 (10-22 점검).
//   11-02 서울 청소년(12.28)·서울 CEO 104기(2027.01.12)가 들어와 11.17 뒤에도 남은 기수가 있다 — 0개가 되는 것은 01.12 개강 뒤 (11-10 점검 A1-3)
const ANY_OPEN = SCHEDULE.some(isActive);
const MOST = ANY_OPEN ? "대부분" : "모두";
const openKey = (r) => { const t = schedDate(r.open); return t == null ? "9999" : isoDay(t); };
const byOpen = (a, b) => openKey(a).localeCompare(openKey(b));
// 접수 중인 기수 먼저(개강일순) → 이미 개강한 기수는 뒤로
const bySchedule = (a, b) => (isActive(a) === isActive(b) ? byOpen(a, b) : isActive(a) ? -1 : 1);
// 수료일은 화면에 표기하지 않는다 — 개강일만 (2026-09-21 사용자 지시). close는 '종료' 상태 계산에만 쓴다.
//   단, 주 단위가 아닌 연속 과정(weeks가 "2일" 등)은 교육일 자체가 일정이므로 "11.12~11.13 (2일)"로 표기하고 '매주'를 붙이지 않는다
const isDayCourse = (r) => /일$/.test(String(r.weeks || ""));
const periodText = (r) => (schedDate(r.open) == null ? `${r.open} 개강 예정 · 세부 일정은 문의 시 안내` : isDayCourse(r) && r.close ? `${r.open}~${r.close} (${r.weeks})` : `${openLabel(r)} 개강 (${r.weeks})`);
// 받침에 따라 조사를 고른다 — 과정 이름 뒤에 '를·는'을 그대로 붙여 '리더십 과정를'·'프레젠테이션를'이 나오던 것 (2026-11-17)
const hasBatchim = (s) => { const t = String(s).trim(); const c = t.charCodeAt(t.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const josa = (s, withBatchim, without) => `${s}${hasBatchim(s) ? withBatchim : without}`;

// ------------------------------------------------------------
// 청소년 과정(카네기 청소년 리더십 과정) — 2026-11-17 본사 안내문, 2026-12-09 새 모집 안내(포스터 2장) 기준. 사실은 data.js SCHEDULE 의 youth 줄에서 읽는다
//   접수 중인 청소년 기수가 있으면 일정·시간·대상·정원·장소·수강료·식사·수료를 보여 주고, 없으면 '다음 방학 과정은 상담 시 안내'만 남긴다.
//   ⚠ 청소년 과정의 다음 일정은 받은 적이 없다 — '다음 기수는 NEXT_TERM 예정' 문장(nextTermBox·청소년만 든 일정표 아래 안내)은 쓰지 않는다
// ------------------------------------------------------------
const youthOpenRows = () => SCHEDULE.filter((x) => x.course === "youth" && isActive(x));
const dayFirst = (x) => String(x.day || "").split("·")[0];
const dayLast = (x) => String(x.day || "").split("·").pop();
// "12.28(월)~12.29(화)"
const youthDates = (x) => `${x.open}(${dayFirst(x)})~${x.close}(${dayLast(x)})`;
// "12월 28일(월)~29일(화)" — 문장 안에서 쓴다
const youthDatesLong = (x) => {
  const [om, od] = x.open.split(".").map(Number), [cm, cd] = x.close.split(".").map(Number);
  return `${om}월 ${od}일(${dayFirst(x)})~${cm === om ? "" : cm + "월 "}${cd}일(${dayLast(x)})`;
};
// 방학 이름 — 12~2월 개강이면 겨울방학, 7~8월이면 여름방학
const youthSeason = (x) => { const m = Number(x.open.split(".")[0]); return m === 12 || m <= 2 ? "겨울방학" : m === 7 || m === 8 ? "여름방학" : "방학"; };
// 방학 이름 앞의 해는 개강하는 해 — 2027.01.18 과정은 "2027 겨울방학"이다(2026-12-09 본사 새 포스터 표기. 12-02 에는 학년도로 세어 "2026 겨울방학"이라 썼다)
const youthSeasonLabel = (x) => `${openYear(x)} ${youthSeason(x)}`;
// 문장 안에서는 "2일" 대신 "이틀"
const daysWord = (x) => ({ "2일": "이틀", "3일": "사흘" }[x.weeks] || x.weeks);
// "하루 8시간씩 2일 총 16시간" — 하루 몫이 딱 떨어지지 않으면 총 시간만
const hoursText = (x) => { const n = parseInt(x.weeks, 10); return `${n > 1 && x.hours % n === 0 ? `하루 ${x.hours / n}시간씩 ` : ""}${x.weeks} 총 ${x.hours}시간`; };
const feeMan = (v) => (v % 10000 === 0 ? `${(v / 10000).toLocaleString("ko-KR")}만 원` : fee(v));
// 구조화 데이터(Course.hasCourseInstance) — 일정·수강료가 안내문으로 확정된 청소년 기수만 내보낸다
const youthInstanceLd = (x) => ({
  "@type": "CourseInstance",
  name: `${REGIONS[x.region].name} ${COURSES.youth.name}`,
  courseMode: "onsite",
  startDate: isoDay(schedDate(x.open)),
  endDate: isoDay(closeDate(x)),
  ...(x.hours ? { courseWorkload: `PT${x.hours}H` } : {}),
  location: { "@type": "Place", name: REGIONS[x.region].venue.replace(/\s*\(.*$/, ""), address: { "@type": "PostalAddress", addressLocality: REGIONS[x.region].name, addressCountry: "KR" } },
  // offers.category 는 구글 Course 안내의 값(Free·Partially Free·Subscription·Paid) 가운데 하나로 (검토 지적)
  ...(x.fee != null && !x.feeEst ? { offers: { "@type": "Offer", price: x.fee, priceCurrency: "KRW", category: "Paid" } } : {}),
});
// 모집 안내 칸. 접속 시점에 개강일이 지나 있으면 하단 스크립트가 .lu-open 을 숨기고 .lu-past 를 연다([data-live-until])
//   region 을 주면 그 지역 기수만 — 그 지역에 접수 중인 청소년 기수가 없으면 아무것도 내지 않는다(지역×과정 페이지용)
function youthAdmissionHtml({ alt = false, id = "admission", region = null } = {}) {
  const rows = youthOpenRows().filter((x) => !region || x.region === region);
  const pastNote = `지금 접수 중인 청소년 과정은 없습니다. 다음 방학 과정은 일정이 정해지는 대로 안내드리니, 상담 신청에 자녀 학년과 희망 지역을 남겨 주세요.`;
  if (!rows.length) {
    if (region) return "";
    return `<section class="section${alt ? " alt" : ""}" id="${id}">
  <div class="wrap narrow">
    <h2 class="sec-title">방학 과정 모집 안내</h2>
    <p class="sec-sub">${pastNote}</p>
    <p><a class="btn btn-green" href="#consult">상담 신청 →</a></p>
  </div>
</section>`;
  }
  const blocks = rows.map((x) => {
    const r = REGIONS[x.region];
    return `<div data-live-until="${isoDay(schedDate(x.open))}">
      <div class="lu-open">
        <dl class="info-list">
          <div><dt>일 정</dt><dd>${openYear(x)}.${youthDates(x)} · ${x.weeks}</dd></div>
          ${x.time ? `<div><dt>시 간</dt><dd>매일 ${x.time}${x.hours ? ` (${hoursText(x)})` : ""}</dd></div>` : ""}
          ${x.commute ? `<div><dt>방 식</dt><dd>강의장에 모여 듣는 통학형 과정 · 숙박은 없습니다</dd></div>` : ""}
          <div><dt>대 상</dt><dd>${COURSES.youth.target}${x.quota ? ` · 정원 ${x.quota}명, 정원이 차면 접수를 마감합니다` : ""}</dd></div>
          <div><dt>장 소</dt><dd>${r.name} · ${r.venue}</dd></div>
          <div><dt>수강료</dt><dd>${x.fee != null ? feeMan(x.fee) : feeOf(x)}${x.fee != null && x.sibling ? ` · 형제·자매가 함께 등록하면 ${x.sibling}% 할인(다른 할인과 중복되지 않습니다)` : ""}</dd></div>
          ${x.meal ? `<div><dt>식 사</dt><dd>${x.meal}</dd></div>` : ""}
          ${x.cert ? `<div><dt>수 료</dt><dd>${x.cert} 발급 · 마지막 모듈의 비전 발표까지 마친 학생에게 드립니다</dd></div>` : ""}
          <div><dt>문의·접수</dt><dd><a href="#consult">상담 신청 양식으로 접수해 주세요 →</a></dd></div>
        </dl>
      </div>
      ${fromOpenDay(isoDay(schedDate(x.open)), `<p class="sec-sub lu-past" hidden>${r.name} ${youthSeason(x)} 과정(${x.open}~${x.close})은 개강했습니다. ${pastNote}</p>`)}
    </div>`;
  }).join("\n");
  return `<section class="section${alt ? " alt" : ""}" id="${id}">
  <div class="wrap narrow">
    <h2 class="sec-title">${youthSeasonLabel(rows[0])} 모집 안내</h2>
    <p class="sec-sub">${youthSeason(rows[0]) === "겨울방학" ? `새 학년이 시작되기 전 겨울방학에 ${daysWord(rows[0])} 동안 여는 과정입니다. ` : ""}본사 모집 안내 기준이며, 일정과 수강료는 모집 상황에 따라 바뀔 수 있어 접수 때 다시 확인해 드립니다.</p>
    ${blocks}
  </div>
</section>`;
}

// ------------------------------------------------------------
// 개강일이 되어야 필요한 안내문 — 개강 전 HTML 에는 글을 넣지 않고, 접속 시점에 개강일이 됐으면 그 자리에 끼워 넣는다 (2026-12-22 점검 83번)
//   전에는 hidden 으로 미리 넣어 두어, 글자만 모아 읽는 로봇이 접수 중인 기수를 마감으로 읽을 수 있었다.
//   끼워 넣는 글은 hidden 인 채로 두고, 보이게 하는 일은 지금처럼 하단 스크립트가 한다(그래서 하단 스크립트보다 앞에 있어야 한다). 날짜 셈도 하단 스크립트와 같다.
// ------------------------------------------------------------
const fromOpenDay = (openIso, html) =>
  `<script>(function(s){var n=new Date();if(Date.parse("${openIso}")<=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()))s.insertAdjacentHTML("afterend",${JSON.stringify(html).replace(/</g, "\\u003c")});})(document.currentScript);</script>`;

// ------------------------------------------------------------
// 페이지 날짜 — 파일명 시드 기반, 월 단위로만 변동 (주간 랜덤 회전 없음)
//   dateModified: 이번 달 안의 시드 고정 날짜(1~28일). 아직 오지 않은 날이면 지난달 같은 날.
//   datePublished: 시드로 2026-07-20 ~ 2026-08-31 사이에 분산 고정.
// ------------------------------------------------------------
//   EDITED: 본문을 실제로 고친 페이지는 고친 날을 적는다 — 시드 날짜보다 늦을 때만 쓰인다(2026-12-16)
//   글의 뜻이 달라진 페이지만 적는다. 낱말이나 단추 글자만 바뀐 페이지는 넣지 않는다(2026-12-22 점검 155번 — 12-16 에 일정 줄이 크게 바뀐 홈·사전 안내가 빠져 있었다)
const EDIT_1222 = "2026-12-22"; // 12-22 점검 수정을 배포한 날
// 12-24 본사 최신 목록 반영(대구 HIP 10기 추가, 포항 29기 날짜·금액, 목록에 없는 상주·서울 DCC·이천여주양평·구미 빼기)으로 일정이 바뀐 장
const EDIT_1224 = "2026-12-24";
const EDITED = { "ceo.html": EDIT_1224, "dcc.html": EDIT_1224, "hip.html": EDIT_1224, "daejeon.html": "2026-12-16", "index.html": EDIT_1224, "next-term.html": "2026-12-16", "about.html": EDIT_1222,
  "pohang.html": EDIT_1224, "daegu.html": EDIT_1224, "seoul.html": EDIT_1224, "sangju.html": EDIT_1224, "icheon.html": EDIT_1224, "gumi.html": EDIT_1224 };
//   BORN: 나중에 새로 만든 페이지는 처음 올린 날이 공개일이다 — 시드로 뽑은 2026년 여름 날짜를 쓰지 않는다 (2026-12-16 인천)
const BORN = [[/^incheon[.-]/, "2026-12-16"]];
const bornOn = (file) => (BORN.find(([re]) => re.test(file)) || [])[1] || "";
const SITE_LAUNCH_EPOCH = Date.UTC(2026, 6, 20); // 2026-07-20
const LAUNCH_SPAN_DAYS = 43;                     // ~ 2026-08-31
function seedHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function pageDates(seed) {
  const h = seedHash(String(seed));
  const h2 = seedHash("m:" + String(seed));
  const published = new Date(SITE_LAUNCH_EPOCH + (h % LAUNCH_SPAN_DAYS) * 86400000);
  const nowKst = new Date(Date.now() + 9 * 3600 * 1000);
  const y = nowKst.getUTCFullYear();
  const m = nowKst.getUTCMonth();
  const dayOff = h2 % 28;
  let modified = new Date(Date.UTC(y, m, 1 + dayOff));
  if (modified.getTime() > nowKst.getTime()) modified = new Date(Date.UTC(y, m - 1, 1 + dayOff));
  if (modified.getTime() < published.getTime()) modified = published;
  return {
    dateModified: modified.toISOString().split("T")[0],
    datePublished: published.toISOString().split("T")[0],
  };
}

// ------------------------------------------------------------
// 브레드크럼 — 파일명으로 상위 경로 유도 (호출부에서 crumbs로 직접 넘겨도 됨)
//   guide-*          → 홈 › 리더십 칼럼 › 글
//   {course}.html    → 홈 › 과정 안내 › 과정
//   {region}.html    → 홈 › 지역별 안내 › 지역
//   {region}-{course}→ 홈 › 지역별 안내 › 지역 › 지역 과정
//   그 외(about 등)   → 홈 › 페이지
// ------------------------------------------------------------
function crumbsFor(file, title) {
  const cur = String(title).split(" | ")[0].trim();
  const base = file.replace(/\.html$/, "");
  const t = [{ label: "홈", href: "index.html" }];
  const course = Object.values(COURSES).find((c) => c.slug === base);
  if (base.startsWith("guide-")) {
    t.push({ label: "리더십 칼럼", href: "guide.html" });
  } else if (base.startsWith("topic-")) {
    t.push({ label: "기업 맞춤 교육", href: "corporate.html" });
  } else if (course) {
    t.push({ label: "과정 안내", href: "index.html#courses" });
  } else if (REGIONS[base]) {
    t.push({ label: "지역별 안내", href: "index.html#regions" });
  } else {
    const i = base.lastIndexOf("-");
    const rs = base.slice(0, i);
    const ck = base.slice(i + 1);
    if (i > 0 && REGIONS[rs] && Object.values(COURSES).some((c) => c.slug === ck)) {
      t.push({ label: "지역별 안내", href: "index.html#regions" });
      t.push({ label: REGIONS[rs].name, href: `${rs}.html` });
    }
  }
  t.push({ label: cur });
  return t;
}
const absUrl = (href) => `${BASE_URL}/${href === "index.html" ? "" : href.replace(/^index\.html/, "")}`;
function crumbsHtml(trail) {
  const items = trail
    .map((c, i) => (i === trail.length - 1 ? `<li aria-current="page">${esc(c.label)}</li>` : `<li><a href="${c.href}">${esc(c.label)}</a></li>`))
    .join("");
  return `<nav class="crumbs" aria-label="현재 위치"><div class="wrap"><ol>${items}</ol></div></nav>`;
}
function crumbsJsonld(trail, pageUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: c.href ? absUrl(c.href) : pageUrl,
    })),
  };
}

// ------------------------------------------------------------
// 공통 레이아웃
// ------------------------------------------------------------
// 404는 /a/b/c 같은 하위 주소에서도 뜨므로 상대 경로(style.css·assets/·index.html)가 전부 깨진다 → 루트 기준(/)으로 바꾼다.
//   <base href>를 쓰면 #consult 같은 페이지 안 앵커까지 홈으로 튀어 상담 팝업이 안 열린다 (2026-09-30 점검 A2)
const rootLinks = (html) => html.replace(/(?<![\w-])(href|src)="(?!(?:https?:)?\/\/|\/|#|tel:|mailto:|data:|javascript:)([^"]*)"/g, '$1="/$2"');
// selfPath·headStyle 은 문의 남기기 ask.html 만 쓴다(2026-12-03) — 주소를 /ask 로 두고 noindex 이면서 canonical 은 자기 주소, 그 장에만 <style>.
//   다른 페이지는 둘 다 넘기지 않으므로 출력이 한 글자도 바뀌지 않는다
function page({ file, title, desc, body, hero = "", jsonld = null, crumbs = null, noindex = false, selfPath = null, headStyle = "" }) {
  desc = fitDesc(desc);
  const url = `${BASE_URL}/${selfPath != null ? selfPath : file === "index.html" ? "" : file}`;
  const isHome = file === "index.html";

  // 날짜: 기존 JSON-LD에 실제 발행일(칼럼 Article 등)이 있으면 그 값을 우선
  const dates = pageDates(file);
  const primaryLd = Array.isArray(jsonld) ? jsonld[0] : jsonld; // 배열이면 첫 항목(Article 등)을 날짜 기준으로
  const published = primaryLd && typeof primaryLd.datePublished === "string" ? primaryLd.datePublished : [dates.datePublished, bornOn(file)].sort().pop();
  const modified = [dates.dateModified, published, EDITED[file] || ""].sort().pop();
  const dateLabel = modified.replace(/-/g, ".");

  // JSON-LD: 기존 객체에 날짜 추가(Organization 제외) → 없으면 WebPage 추가, 브레드크럼은 별도 블록
  const datable = !!primaryLd && primaryLd["@type"] !== "Organization";
  const ld = [];
  if (Array.isArray(jsonld)) ld.push({ ...jsonld[0], datePublished: published, dateModified: modified }, ...jsonld.slice(1));
  else if (jsonld) ld.push(datable ? { ...jsonld, datePublished: published, dateModified: modified } : jsonld);
  if (!datable) ld.push({ "@context": "https://schema.org", "@type": "WebPage", name: title, description: desc, url, datePublished: published, dateModified: modified, inLanguage: "ko-KR" });
  const trail = isHome || noindex ? null : crumbs || crumbsFor(file, title);
  if (trail && trail.length > 1) ld.push(crumbsJsonld(trail, url));
  const ldScripts = noindex ? "" : ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n");

  const crumbsBlock = trail && trail.length > 1 ? crumbsHtml(trail) : "";

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? `<meta name="robots" content="noindex,follow">${selfPath != null ? `\n<link rel="canonical" href="${url}">` : ""}` : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE_URL}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta property="article:published_time" content="${published}T00:00:00+09:00">
<meta property="article:modified_time" content="${modified}T00:00:00+09:00">
<meta name="google-site-verification" content="VX3_rCXNNSHvHSQZHKBdGHgiPDfJ0M2wZ6wJtFcq_YU">
<meta name="naver-site-verification" content="dbd104a111caeca5379e2fd4b5e27f55a5eec692">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="style.css?v=${CSS_VER}">
${ldScripts}${headStyle ? `\n<style>${headStyle}</style>` : ""}
</head>
<body>
${PREP && file !== "next-term.html" && file !== "index.html" ? `<div class="prep-bar"><div class="wrap"><a href="next-term.html"><span class="pb-lead">${YEAR_LABEL} 과정은 ${MOST} 개강했습니다 · </span><b>${PREP_LINE}</b> <span class="pb-go">자세히 보기 →</span></a></div></div>` : ""}
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="index.html"><span class="brand-word">카네기<em>코스</em></span><span class="brand-sep" aria-hidden="true"></span><img class="dc-logo" src="assets/dc-logo-black.png" alt="Dale Carnegie" width="900" height="229"></a>
    <nav class="nav">
      <a href="about.html">데일 카네기 소개</a>
      <a href="index.html#courses">과정 안내</a>
      <a href="index.html#schedule">개강 일정</a>
      <a href="index.html#regions">지역별 안내</a>
      <a href="reviews.html">수강 후기</a>
      <a href="guide.html">리더십 칼럼</a>
      <a href="corporate.html">기업교육</a>
      <a class="nav-cta" href="#consult">상담 신청</a>
      <details class="mnav">
        <summary aria-label="메뉴 열기">☰</summary>
        <div class="mnav-list">
          <a href="about.html">데일 카네기 소개</a>
          <a href="index.html#courses">과정 안내</a>
          <a href="index.html#schedule">개강 일정</a>
          <a href="index.html#regions">지역별 안내</a>
          <a href="reviews.html">수강 후기</a>
          <a href="guide.html">리더십 칼럼</a>
          <a href="corporate.html">기업교육</a>
          ${PREP ? `<a href="next-term.html">${NEXT_TERM} 사전 안내</a>` : ""}
          <a href="#consult">상담 신청</a>
        </div>
      </details>
    </nav>
  </div>
</header>
${hero}
<main>
${crumbsBlock}
${body}
</main>
${footer(dateLabel)}
<div class="float-bar">
  <a class="float-tel" href="tel:${PHONE.tel}" aria-label="전화 상담 ${PHONE.display}">전화 상담</a>
  <a class="float-cta" href="#consult">상담 신청</a>
</div>
<script defer src="https://xn--vb0by3y5wigqb.com/t.js" data-site="carnegie"></script>
<script>
(function(){
  var fc = document.querySelector('.float-cta');
  var consult = document.getElementById('consult');
  if(!fc || !consult || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function(en){ fc.classList.toggle('hide', en[0].isIntersecting); }).observe(consult);
})();
(function(){
  // 개강 상태를 접속 시점 기준으로 재계산 — 빌드 이후 개강한 기수가 '접수 중·마감 임박·모집 중'으로 남지 않게
  //   일정표 행(tr[data-open]) · 지역 모집 카드(.offer-card[data-open]) · 홈 과정 카드 집계([data-live-rows]) · 지역 CEO 안내(#ceo-info[data-open])
  //   ⚠ 제목·설명문(검색 결과에 보이는 것)은 여기서 못 바꾼다 — 개강일이 지나면 다시 빌드할 것
  var now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  function stKey(o, c){
    var ot = Date.parse(o), ct = c ? Date.parse(c) : NaN;
    if(isNaN(ot)) return '';
    return (!isNaN(ct) && ct < today) ? 'done' : ot <= today ? 'past' : (ot - today <= 7 * 86400000) ? 'soon' : 'open';
  }
  var L = { open: '접수 중', soon: '마감 임박', past: '개강 완료', done: '종료' };
  var rows = document.querySelectorAll('tr[data-open]');
  for(var i = 0; i < rows.length; i++){
    var tr = rows[i], k = stKey(tr.getAttribute('data-open'), tr.getAttribute('data-close'));
    if(!k) continue;
    tr.className = tr.className.replace(/(^|\\s)st-[a-z]+/g, '').trim() + ' st-' + k;
    var b = tr.querySelector('.st-badge'); if(b) b.textContent = L[k];
    if(k === 'past' || k === 'done'){
      var sec = tr.closest ? tr.closest('.wrap') : null, note = sec ? sec.querySelector('.sched-note') : null;
      if(note) note.hidden = false;
    }
  }
  // 이미 개강한 기수는 접어 두고 버튼으로 펴고 접는다 (2026-10-01 사장님 요청).
  //   모집 중인 기수가 하나도 없는 표는 접지 않는다(빈 표가 된다). JS 가 죽으면 전부 펼쳐진 채로 보인다.
  var tables = document.querySelectorAll('table.sched');
  for(var t = 0; t < tables.length; t++){ (function(tb){
    var trs = tb.querySelectorAll('tbody tr'), old = [], act = 0;
    for(var x = 0; x < trs.length; x++){
      var cn = trs[x].className;
      if(cn.indexOf('st-past') > -1 || cn.indexOf('st-done') > -1) old.push(trs[x]); else act++;
    }
    var wrap = tb.parentNode;
    if(!old.length || !act || !wrap || !wrap.parentNode) return;
    var opened = false, btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'sched-past-btn';
    function set(){
      for(var y = 0; y < old.length; y++) old[y].hidden = !opened;
      btn.textContent = '이미 개강한 기수 ' + old.length + '개 ' + (opened ? '접기' : '보기');
      btn.setAttribute('aria-expanded', opened ? 'true' : 'false');
    }
    btn.onclick = function(){ opened = !opened; set(); };
    set();
    wrap.parentNode.insertBefore(btn, wrap.nextSibling);
  })(tables[t]); }
  var cards = document.querySelectorAll('.offer-card[data-open]'), changed = false;
  for(var j = 0; j < cards.length; j++){
    var card = cards[j], ck = stKey(card.getAttribute('data-open'), card.getAttribute('data-close'));
    if(!ck) continue;
    var head = card.querySelector('.offer-head'), sb = card.querySelector('.st-live');
    if(ck === 'open'){ if(sb) sb.parentNode.removeChild(sb); continue; }
    if(!sb && head){ sb = document.createElement('span'); head.appendChild(sb); }
    if(!sb) continue;
    sb.className = 'offer-badge st-live ' + (ck === 'soon' ? 'soon' : 'past');
    sb.textContent = ck === 'soon' ? '마감 임박' : '개강 완료';
    if(ck !== 'soon' && card.className.indexOf('is-past') < 0){ card.className += ' is-past'; changed = true; }
  }
  var sub = document.querySelector('[data-live-offers]');
  if(sub && changed){
    var all = document.querySelectorAll('.offer-card'), n = 0, kinds = {}, kc = 0, rn = sub.getAttribute('data-live-offers');
    for(var m = 0; m < all.length; m++){
      if(all[m].className.indexOf('is-past') > -1) continue;
      n++;
      var cc = all[m].getAttribute('data-course') || m;
      if(!kinds[cc]){ kinds[cc] = 1; kc++; }
    }
    sub.textContent = !n ? rn + ' 지역에서 지금 접수 중인 기수는 없습니다. 아래 카드는 이미 개강한 기수이며, ' + (sub.getAttribute('data-next-tbd') ? '다음 기수 일정은 모집 상황에 따라 정해집니다.' : '다음 기수는 ${NEXT_TERM}에 예정되어 있습니다.') + ' 개설 소식은 하단 상담 신청을 남겨 주시면 가장 먼저 안내드립니다.'
      : kc > 1 ? rn + '에서는 ' + kc + '개 과정 ' + n + '개 기수가 접수 중입니다. 카드를 누르면 과정별 안내로 이동합니다.'
      : rn + '에서 지금 접수 중인 기수는 ' + n + '개입니다. 접수는 교육 시작 일주일 전까지이며 조기 마감될 수 있습니다.';
  }
  var ci = document.querySelector('#ceo-info[data-open]');
  if(ci){
    var ik = stKey(ci.getAttribute('data-open'), ci.getAttribute('data-close'));
    var pn = ci.querySelector('.past-notice');
    if((ik === 'past' || ik === 'done') && pn && pn.hidden){
      pn.hidden = false;
      var rl = ci.querySelector('.live-recruit'); if(rl) rl.textContent = '안내';
    }
    var ps = ik === 'done' && pn ? pn.querySelector('.pn-state[data-done]') : null;
    if(ps) ps.textContent = ps.getAttribute('data-done');
  }
  // 청소년 모집 안내 칸([data-live-until] = 개강일) — 접속 시점에 개강일이 지났으면 모집 요강(.lu-open)을 접고 '개강했습니다' 안내(.lu-past)를 연다
  var lus = document.querySelectorAll('[data-live-until]');
  for(var u = 0; u < lus.length; u++){
    var lk = stKey(lus[u].getAttribute('data-live-until'), '');
    if(lk !== 'past' && lk !== 'done') continue;
    var lo = lus[u].querySelectorAll('.lu-open'), lp = lus[u].querySelectorAll('.lu-past');
    for(var a1 = 0; a1 < lo.length; a1++) lo[a1].hidden = true;
    for(var a2 = 0; a2 < lp.length; a2++) lp[a2].hidden = false;
  }
  var stats = document.querySelectorAll('[data-live-rows]');
  for(var s = 0; s < stats.length; s++){
    var el = stats[s], raw = el.getAttribute('data-live-rows'), list = raw ? raw.split(';') : [], act = [], names = [], seen = {}, nx = null;
    for(var q = 0; q < list.length; q++){
      var p = list[q].split('|');
      if(p[1] && Date.parse(p[1]) <= today) continue;
      act.push(p);
      if(!seen[p[0]]){ seen[p[0]] = 1; names.push(p[0]); }
      if(p[1] && (!nx || p[1] < nx[1])) nx = p;
    }
    el.textContent = !act.length ? '개강 일정은 문의 시 안내'
      : (el.getAttribute('data-live-kind') === 'ceo' ? '전국 ' + names.length + '개 지역 · ' + act.length + '개 기수 모집 중' : names.join('·') + ' ' + act.length + '개 기수 모집 중')
        + (nx ? ' · 가장 빠른 개강 ' + nx[2] : '');
  }
})();
</script>
</body>
</html>`;
  return { file, lastmod: modified, html: file === "404.html" ? rootLinks(html) : html };
}

// 정보 업데이트 표기는 푸터 맨 아래 줄 (2026-09-17 사용자 지시 — 과외 사이트와 같이 브레드크럼·홈 본문 끝에서 내림)
function footer(dateLabel = "") {
  const regionLinks = Object.entries(REGIONS)
    .map(([slug, r]) => `<a href="${slug}.html">${r.name}</a>`)
    .join("\n");
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <div class="footer-word">카네기<em>코스</em></div>
        <img class="footer-logo" src="assets/dc-logo-white.png" alt="Dale Carnegie" width="900" height="229">
        <p class="footer-logo-cap">데일카네기 공개과정 안내</p>
        <p>Since 1912, 전 세계 90여 개국 900만 명이 수료한 <br>세계 최고의 성인교육 프로그램. <br>대한민국에서는 1992년부터 함께해 왔습니다.</p>
        <a class="btn btn-gold footer-cta" href="#consult">상담 신청하기</a>
        ${PREP ? `<a class="footer-next" href="next-term.html">${NEXT_TERM} 과정 사전 안내 →</a>` : ""}
      </div>
      <div class="footer-branches">
        <h3>지역별 과정 안내</h3>
        <div class="footer-regions">${regionLinks}</div>
      </div>
    </div>
    <p class="footer-fine">데일카네기 공개과정 안내 페이지 · 과정 일정과 수강료는 사정에 따라 변경될 수 있습니다. 문의는 상담 신청 양식을 이용해 주세요.<span class="footer-note">광고전화는 정중히 사절합니다. <span class="footer-indep">데일카네기코리아 공식 홈페이지가 아닌 <span>파트너 운영 페이지입니다.</span></span></span>${dateLabel ? `<span class="footer-date">정보 업데이트 ${dateLabel}</span>` : ""}</p>
  </div>
</footer>`;
}

// ------------------------------------------------------------
// 공용 조각
// ------------------------------------------------------------
const WHY5 = [
  ["역사와 전통", "1912년 이래 100여 년, 전 세계 900만 명 이상의 수료생을 배출한 역사와 전통의 교육"],
  ["글로벌 스탠다드", "미국 Fortune지 선정 500대 기업 중 400개 이상이 선택한 글로벌 스탠다드"],
  ["최상의 교육 수준", "ISO 9001 인증, 250시간 이상 엄격한 과정으로 훈련된 전문 강사진"],
  ["검증된 원칙의 실전 적용", "글로벌 베스트셀러 카네기 인간관계론·스피치론·스트레스론의 핵심을 실전에 적용"],
  ["경영 시너지", "각계각층 리더들의 경험과 노하우 공유를 통한 경영 시너지 효과"],
];

function why5Html() {
  return `<section class="section why">
  <div class="wrap">
    <h2 class="sec-title">탁월한 리더가 카네기를 선택하는 이유</h2>
    <ol class="why-list">
      ${WHY5.map(([t, d], i) => `<li><span class="why-num">0${i + 1}</span><div><strong>${t}</strong><p>${d}</p></div></li>`).join("\n")}
    </ol>
  </div>
</section>`;
}

function scheduleTable(rows, { linkRegion = true, label = "개강 일정표" } = {}) {
  // 접수 중인 기수 먼저 개강일순, 이미 개강한 기수는 아래로 (같은 날짜면 데이터 순서 유지)
  const tr = rows
    .slice().sort(bySchedule)
    .map((r) => {
      const st = schedStatus(r);
      const name = linkRegion ? `<a href="${r.region}.html">${r.name}</a>` : r.name;
      return `<tr class="st-${st.key}" data-open="${isoDay(schedDate(r.open))}" data-close="${isoDay(closeDate(r))}">
        <td class="td-name">${name}</td>
        <td class="td-status"><span class="st-badge">${st.label}</span></td>
        <td>${r.gi ? r.gi + "기" : "-"}</td>
        <td>${r.open ? openLabel(r) : "-"}</td>
        <td>${r.day || "-"}</td>
        <td>${r.weeks || "-"}</td>
        <td class="td-fee">${feeOf(r)}</td>
      </tr>`;
    })
    .join("\n");
  // '개강 완료' 안내문은 늘 넣어 두고, 빌드 시점에 개강한 기수가 없으면 숨긴다 — 접속 시점에 개강한 행이 생기면 하단 스크립트가 연다
  const hasPast = rows.some((r) => !isActive(r));
  // 표에 YEAR_LABEL 묶음 밖의 기수가 이미 개강해 있으면(서울 CEO 104기 2027.01.12 뒤) '해당 과정의 다음 기수는 NEXT_TERM' 이 그 기수에는 맞지 않는다 —
  //   그때는 YEAR_LABEL 과정에 한정해 말한다. 그 전에는 글자가 그대로다 (2026-11-17)
  const noteScope = rows.some((r) => !inBaseYear(r) && !isActive(r)) ? `${YEAR_LABEL} 과정의` : "해당 과정의";
  // 청소년 과정만 든 표(youth.html·<지역>-youth.html)에는 'NEXT_TERM 다음 기수'를 쓰지 않는다 — 다음 방학 일정은 받은 적이 없다 (2026-11-17)
  const onlyYouth = rows.length > 0 && rows.every((r) => r.course === "youth");
  const note = onlyYouth
    ? `‘개강 완료’는 이미 시작한 과정입니다. 다음 방학 과정은 일정이 정해지는 대로 상담으로 안내드립니다. <a href="#consult">상담 신청 →</a>`
    : `‘개강 완료’는 이미 시작한 기수입니다. ${noteScope} 다음 기수는 <strong>${NEXT_TERM}</strong>에 예정되어 있습니다. 일정은 모집 인원과 신청 상황에 따라 바뀔 수 있어 상담 시 안내드립니다. <a href="next-term.html">${NEXT_TERM} 사전 안내 보기 →</a>`;
  // 글자 안내는 표 오른쪽에 무엇이 있는지로 끝맺는다 (09-23 화면 규칙, 11-10 점검 B-5)
  return `<p class="table-hint">← 옆으로 밀면 요일·기간·수강료 칸이 이어집니다</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(label)}"><table class="sched">
    <thead><tr><th>과정</th><th>상태</th><th>기수</th><th>개강</th><th>요일</th><th>기간</th><th>수강료</th></tr></thead>
    <tbody>${tr}</tbody>
  </table></div>
  <p class="table-note sched-note"${hasPast ? "" : " hidden"}>${note}</p>`;
}

// ------------------------------------------------------------
// 개강 지난 과정 안내문 (2026-10-15 사장님 — "이미 개강이 지난 교육들은 내년 상반기에 과정이 예정되어 있다.
//   지금 문의 주시면 나중에 과정에 대해서 안내를 드리겠다"). 빌드 시점에 CEO 기수 중 개강한 것이 있으면 나온다.
//   아직 접수 중인 CEO 기수는 함께 보여 준다(올해 안에 들을 수 있는 길을 먼저 알린다).
// ------------------------------------------------------------
function nextTermBox({ course = "ceo", compact = false } = {}) {
  // 청소년 과정은 방학에 맞춰 열리고 다음 일정을 받은 적이 없다 — 'NEXT_TERM 다음 기수 예정' 상자를 달지 않는다 (2026-11-17, youthAdmissionHtml 이 대신 안내)
  if (course === "youth") return "";
  // '전국 N개 기수 중' 집계는 올해(YEAR_LABEL) 기수만 센다 — 2027.01.12 서울 CEO 104기가 '2026 하반기' 숫자에 섞이지 않게 (11-10 점검 A1-1)
  const all = SCHEDULE.filter((r) => r.course === course);
  const rows = all.filter(inBaseYear);
  const past = rows.filter((r) => !isActive(r));
  if (!past.length) return "";
  const open = all.filter(isActive).sort(byOpen);
  const c = COURSES[course];
  const openText = open.length
    ? `<p class="nt-open"><b>아직 접수 중</b> ${open.map((r) => `<a href="${r.region}.html">${r.name}${r.gi ? " " + r.gi + "기" : ""} (${openLabel(r)} 개강)</a>`).join(" · ")}</p>`
    : "";
  return `<div class="nt-box${compact ? " compact" : ""}" role="note">
  <p class="nt-kicker">${YEAR_LABEL} ${c.name} 안내</p>
  <h2 class="nt-title">개강이 지난 지역은 <em>${NEXT_TERM}</em> 다음 기수가 예정되어 있습니다</h2>
  <p>${YEAR_LABEL} ${josa(c.name, "은", "는")} 전국 ${rows.length}개 기수 중 <b>${past.length}개 기수가 이미 개강</b>해 신규 접수가 마감되었습니다.
  일정은 모집 인원과 신청 상황에 따라 바뀌는 경우가 많아, 지금 문의를 남겨 주시면 <b>상담으로 개별 안내</b>드립니다.</p>
  ${openText}
  <div class="nt-actions"><a class="btn btn-gold" href="#consult">${NEXT_TERM} 사전 안내 신청</a>${compact ? ` <a class="nt-more" href="next-term.html">자세히 보기 →</a>` : ""}</div>
</div>`;
}

// 교육 현장 사진 갤러리 (얼굴 모자이크 처리본)
const GALLERY_IMGS = [
  ["class-001.jpg", "데일카네기 강의 현장 — 강사와 수강생"],
  ["class-006.jpg", "펩톡(Pep Talk) 실습 장면"],
  ["class-007.jpg", "수강생 네트워킹과 조별 실습"],
  ["class-009.jpg", "수강생 발표 실습 장면"],
  ["class-005.jpg", "데일카네기 최고경영자과정 교육장"],
  // class-004(수료증 사진)은 액자에 수강생 실명이 읽혀 뺐다(09-22). 2026-09-29 assets·docs/assets 파일도 지웠다 —
  //   빌드가 assets를 통째로 복사하므로 사람 이름이 읽히는 사진은 assets에 두지 말 것(원본은 ../교육과정사진)
];

function galleryHtml(count = 4, title = "교육 현장") {
  const imgs = GALLERY_IMGS.slice(0, count)
    .map(([f, alt]) => `<figure class="ph"><img src="assets/${f}" alt="${alt}" loading="lazy"><figcaption>${alt}</figcaption></figure>`)
    .join("\n");
  return `<section class="section gallery-sec">
  <div class="wrap">
    <h2 class="sec-title">${title}</h2>
    <p class="sec-sub">실제 교육 현장의 모습입니다. (수강생 얼굴은 개인정보 보호를 위해 처리했습니다)</p>
    <div class="gallery">${imgs}</div>
  </div>
</section>`;
}

function consultSection(preset = {}) {
  // 청소년 과정·캠프 페이지에서 여는 상담 창인가 — 안내 줄과 칸 예시를 학부모에게 맞춘다(칸 이름·시트 열은 그대로)
  const youthPreset = preset.course === "youth" || preset.course === "youth-camp";
  const youthQuota = youthPreset ? (youthOpenRows().find((x) => x.quota) || {}).quota : null;
  const courseOpts = Object.values(COURSES)
    .map((c) => `<option value="${c.name}"${preset.course === c.slug ? " selected" : ""}>${c.name} (${c.code})</option>`)
    .join("") + `<option value="기업 맞춤 교육"${preset.course === "corporate" ? " selected" : ""}>기업 맞춤 교육 (사내·단체)</option>`
    // 2026-10-15: 문의가 많은 두 가지를 따로 받아 시트에서 바로 구분되게 한다
    + `<option value="청소년 리더십·소통 캠프"${preset.course === "youth-camp" ? " selected" : ""}>청소년 리더십·소통 캠프 (방학)</option>`
    + `<option value="${NEXT_TERM} 과정 사전 안내"${preset.course === "next-term" ? " selected" : ""}>${NEXT_TERM} 과정 사전 안내 (대기 문의)</option>`;
  const regionOpts = Object.entries(REGIONS)
    .map(([slug, r]) => `<option value="${r.name}"${preset.region === slug ? " selected" : ""}>${r.name}</option>`)
    .join("");
  // 상담 폼은 페이지 하단 고정 섹션이 아니라 팝업(모달)로 뜬다 — 상담 CTA(a[href$="#consult"]) 클릭 시 열림 (2026-08-24)
  return `<div class="consult-ov" id="consultOv" hidden>
  <div class="consult-box">
  <button type="button" class="consult-x" aria-label="닫기">✕</button>
  <section class="consult" id="consult">
  <div class="wrap consult-grid">
    <div class="consult-copy">
      <h2>상담 신청</h2>
      <p>과정 선택이 고민되시거나 일정·수강료가 궁금하시면 <br>아래 양식으로 남겨 주세요. 확인 후 순차적으로 연락드립니다.</p>
      <ul class="consult-points">
        ${youthPreset
          // 청소년 페이지의 상담 창 — 성인 과정용 안내(개강 일주일 전 마감·서류심사)는 안내문에 없는 말이라 쓰지 않는다 (2026-11-17 검토)
          ? `<li>${youthQuota ? `청소년 과정은 정원 ${youthQuota}명이 차면 접수를 마감합니다` : "청소년 과정은 방학에 맞춰 열리며, 일정이 나오면 먼저 연락드립니다"}</li>
        <li>자녀 학년과 희망 지역을 적어 주시면 맞는 일정을 안내드립니다</li>
        <li>학교 · 기업 단위 단체 캠프 문의도 환영합니다</li>`
          : `<li>접수는 교육 시작일 일주일 전까지 — 조기 마감될 수 있습니다</li>
        <li>모집 절차: 수강신청 → 서류심사 → 결과 개별안내 → 등록완료 (약 1주일)</li>
        <li>기업 단체교육 · 지역 개설 문의도 환영합니다</li>
        ${PREP ? `<li>${NEXT_TERM} 과정 사전 안내 신청도 받습니다 — 일정이 정해지는 대로 먼저 연락드립니다</li>` : ""}`}
      </ul>
    </div>
    <form class="consult-form" id="consultForm" autocomplete="off">
      <div class="form-row two">
        <label><span class="cap">이름 <b>*</b></span><input type="text" name="이름" required placeholder="성함"></label>
        <label><span class="cap">연락처 <b>*</b></span><div style="display:flex;gap:6px"><select name="연락처앞" style="flex:0 0 44px;appearance:none;-webkit-appearance:none;text-align:center;text-align-last:center;padding:0"><option value="010" selected>010</option><option value="011">011</option><option value="016">016</option><option value="017">017</option><option value="018">018</option><option value="019">019</option></select><input type="tel" name="연락처" required placeholder="1234-5678" style="flex:1;min-width:0"></div></label>
      </div>
      <div class="form-row two">
        <label><span class="cap">소속 <b>*</b></span><input type="text" name="소속" required placeholder="${youthPreset ? "예: 자녀 학교 · 학년 (OO중 2학년)" : "예: OO전자 / 자영업"}"></label>
        <label><span class="cap">직급</span><input type="text" name="직급" placeholder="${youthPreset ? "예: 학부모" : "예: 대표 / 팀장"}"></label>
      </div>
      <div class="form-row two">
        <label><span class="cap">문의 과정 <b>*</b></span><select name="관심과정" required><option value="">선택해 주세요</option>${courseOpts}<option value="기타 문의">기타 문의</option></select></label>
        <label><span class="cap">문의 지역 <b>*</b></span><select name="지역" required><option value="">선택해 주세요</option>${regionOpts}<option value="기타/미정">기타/미정</option></select></label>
      </div>
      <div class="form-row">
        <label><span class="cap">문의 내용</span><textarea name="문의내용" rows="5" maxlength="1000" placeholder="문의하시게 된 계기, 관심 있는 교육 주제, 등록·수강 관련 궁금한 점을 자유롭게 남겨 주세요"></textarea></label>
      </div>
      <div class="form-agree">
        <input type="checkbox" id="agree" required checked onclick="if(!this.checked){alert('체크를 해제하시면 상담 신청이 어렵습니다.');this.checked=true;}">
        <label for="agree">개인정보 수집·이용에 동의합니다. <span class="agree-req">(필수)</span></label>
      </div>
      <details class="agree-detail">
        <summary>수집 항목·이용 목적 보기</summary>
        <div>
          <b>수집 항목</b>: 이름, 연락처, 소속, 직급(적은 경우), 문의 과정, 문의 지역, 문의 내용(적은 경우). 신청 일시와 신청한 페이지 주소도 함께 저장됩니다.<br>
          <b>이용 목적</b>: 상담 연락과 과정 일정·수강료·접수 절차 안내<br>
          <b>보관</b>: 접수 내용은 운영자가 관리하는 구글 시트에 저장되고 담당자에게 메일로 전달됩니다. 서비스 서버가 국외에 있을 수 있습니다.<br>
          동의하지 않으실 수 있습니다. 동의하지 않으시면 온라인 상담 신청은 할 수 없고, 전화 상담은 그대로 이용하실 수 있습니다.
        </div>
      </details>
      <button type="submit" class="btn btn-gold form-submit">상담 신청하기</button>
      <p class="form-fine">남겨주신 정보는 상담 목적으로만 사용됩니다.</p>
      <div class="form-done" id="consultDone" hidden>
        <strong>상담 신청이 접수되었습니다.</strong>
        <p>확인 후 순차적으로 연락드리겠습니다. 감사합니다.</p>
      </div>
    </form>
  </div>
  <script>
  (function(){
    var EP = ${JSON.stringify(FORM_ENDPOINT)};
    var form = document.getElementById('consultForm');
    if(!form) return;
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      var f = new FormData(form);
      var name = (f.get('이름')||'').trim(), tel = (function(p,v){v=String(v||'').replace(/\\D/g,'');return v.length===11?v.slice(0,3)+'-'+v.slice(3,7)+'-'+v.slice(7):v.length===10?v.slice(0,3)+'-'+v.slice(3,6)+'-'+v.slice(6):v.length===8?p+'-'+v.slice(0,4)+'-'+v.slice(4):v.length===7?p+'-'+v.slice(0,3)+'-'+v.slice(3):p+'-'+v;})((f.get('연락처앞')||'010'),(f.get('연락처')||'').trim());
      var org = (f.get('소속')||'').trim(), rank = (f.get('직급')||'').trim(), course = f.get('관심과정')||'', region = f.get('지역')||'';
      if(!name || !tel || !org || !course || !region){ alert('필수 항목을 모두 입력해 주세요.'); return; }
      /* 뒷자리가 7자리보다 짧으면 연락할 수 없는 번호가 시트에 들어간다 */
      if(String(f.get('연락처')||'').replace(/\\D/g,'').length < 7){ alert('연락처를 확인해 주세요.'); return; }
      var btn = form.querySelector('.form-submit');
      var origTxt = btn.textContent; btn.disabled = true; btn.textContent = '접수 중...';
      var data = {
        '이름': name, '연락처': tel, '소속': org, '직급': rank,
        /* 구버전 GAS 호환용 — 아직 새 GAS를 배포하기 전이어도 소속이 시트에서 비지 않게 합친 값도 같이 보낸다 */
        '소속직급': (org + (rank ? ' ' + rank : '')),
        '관심과정': f.get('관심과정')||'', '지역': f.get('지역')||'',
        '문의내용': f.get('문의내용')||'',
        '신청일': new Date().toLocaleString('ko-KR'),
        '유입페이지': location.href, '유입페이지제목': document.title,
        '유입경로': document.referrer || '직접입력'
      };
      var qs = Object.keys(data).map(function(k){ return encodeURIComponent(k)+'='+encodeURIComponent(data[k]); }).join('&');
      var settled = false;
      function showDone(){ form.querySelectorAll('.form-row, .form-agree, .agree-detail, .form-submit, .form-fine').forEach(function(el){ el.style.display = 'none'; }); document.getElementById('consultDone').hidden = false; }
      function showFail(){ btn.disabled = false; btn.textContent = origTxt; alert("접수가 전달되지 않았습니다. 인터넷 연결을 확인하고 다시 보내 주세요. 급하시면 화면의 전화 상담 버튼으로 연락 주셔도 됩니다."); }
      function finish(ok){ if(settled) return; settled = true; if(ok) showDone(); else showFail(); }
      if(!EP){ console.warn("FORM_ENDPOINT 미설정 — 데모 모드(시트 기록 없음)"); setTimeout(function(){ finish(true); }, 500); return; }
      /* GAS 는 CORS 헤더가 없어 응답은 못 읽지만, no-cors fetch 는 서버에 닿으면 resolve·못 닿으면 reject 라 "전달됐는지"는 구분된다.
         이미지 요청은 둘을 구분하지 못해 전송 실패도 접수 완료로 보였다 (카네기2와 같은 방식, 2026-09-30). t.js 는 fetch 도 후킹하므로 문의 집계는 그대로. */
      var timer = setTimeout(function(){ finish(false); }, 10000);
      if(window.fetch){ fetch(EP + "?" + qs, { mode: "no-cors", cache: "no-store" }).then(function(){ clearTimeout(timer); finish(true); }, function(){ clearTimeout(timer); finish(false); }); }
      else { var img = new Image(); img.onload = img.onerror = function(){ clearTimeout(timer); finish(true); }; img.src = EP + "?" + qs; }
    });
  })();
  (function(){
    var ov = document.getElementById('consultOv');
    if(!ov) return;
    function open(){ ov.hidden = false; document.body.style.overflow = 'hidden'; }
    function close(){ ov.hidden = true; document.body.style.overflow = ''; }
    document.addEventListener('click', function(e){
      if(!e.target.closest) return;
      var a = e.target.closest('a[href$="#consult"]');
      if(a){ e.preventDefault(); open(); return; }
      if(e.target === ov || e.target.closest('.consult-x')) close();
    });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && !ov.hidden) close(); });
  })();
  </script>
</section>
</div>
</div>`;
}

// ------------------------------------------------------------
// 홈
// ------------------------------------------------------------
function buildIndex() {
  // 대표 과정: CEO(1순위) · DCC(2순위) — 모집 현황을 함께 표시
  const featuredCards = ["ceo", "dcc"]
    .map((k) => {
      const c = COURSES[k];
      const rows = SCHEDULE.filter((x) => x.course === k && isActive(x));
      const regionNames = [...new Set(rows.map((x) => REGIONS[x.region].name))];
      const next = rows.slice().sort(byOpen).find((x) => schedDate(x.open) != null);
      const stat = !rows.length
        ? "개강 일정은 문의 시 안내"
        : k === "ceo"
          ? `전국 ${regionNames.length}개 지역 · ${rows.length}개 기수 모집 중`
          : `${regionNames.join("·")} ${rows.length}개 기수 모집 중`;
      const label = k === "ceo" ? "경영자 · 임원을 위한 대표 과정" : "모든 성인을 위한 원조 프로그램";
      // 집계 문구는 접속 시점에 다시 계산한다 — 기수마다 "지역|개강일(ISO, 미정이면 빈칸)|표기" (하단 스크립트)
      const liveRows = rows.map((x) => `${REGIONS[x.region].name}|${isoDay(schedDate(x.open))}|${openLabel(x)}`).join(";");
      return `<a class="course-card featured" href="${c.slug}.html">
        <span class="course-code">${c.code}</span>
        <p class="course-label">${label}</p>
        <h3>${c.name}</h3>
        <p class="course-tag">${c.tag}</p>
        <p class="course-short">${c.short}</p>
        <span class="course-meta">${c.duration}</span>
        <span class="course-stat" data-live-kind="${k}" data-live-rows="${esc(liveRows)}">${stat}${next ? ` · 가장 빠른 개강 ${openLabel(next)}` : ""}</span>
        <span class="course-more">자세히 보기 →</span>
      </a>`;
    })
    .join("\n");
  const compactCards = ["dcs", "lac", "ltm", "dylp", "hip", "youth"]
    .map((k) => {
      const c = COURSES[k];
      return `<a class="course-card compact" href="${c.slug}.html">
        <span class="course-code">${c.code}</span>
        <h3>${c.name}</h3>
        <p class="course-short">${c.tag}</p>
        <span class="course-meta">${c.duration}</span>
      </a>`;
    })
    .join("\n");

  const regionChips = Object.entries(REGIONS)
    .map(([slug, r]) => `<a class="chip" href="${slug}.html">${r.name}</a>`)
    .join("\n");

  const hero = `<section class="hero">
  <div class="wrap hero-inner">
    <p class="hero-kicker">Since 1912 · Korea 1992 · Transformation Starts Here</p>
    <h1>시대가 변해도 <br>변하지 않는 가치에 집중하라</h1>
    ${PREP
      ? `<p class="hero-sub">전 세계 900만 명이 경험한 데일카네기 트레이닝 — <br>${YEAR_LABEL} 과정은 ${MOST} 개강했고, ${NEXT_TERM} 과정 사전 안내 신청을 받고 있습니다.</p>
    <div class="hero-actions">
      <a class="btn btn-gold" href="next-term.html">${NEXT_TERM} 사전 안내</a>
      <a class="btn btn-line" href="#schedule">${ANY_OPEN ? "올해 남은 일정 보기" : "올해 일정 보기"}</a>
    </div>`
      : `<p class="hero-sub">전 세계 900만 명이 경험한 데일카네기 트레이닝 — <br>${YEAR_LABEL} 전국 공개과정이 여러분을 기다립니다.</p>
    <div class="hero-actions">
      <a class="btn btn-gold" href="#schedule">${YEAR_LABEL} 개강 일정 보기</a>
      <a class="btn btn-line" href="#courses">과정 안내</a>
    </div>`}
  </div>
</section>
<section class="stats">
  <div class="wrap stats-grid">
    <div><strong>900만+</strong><span>전 세계 누적 수료생</span></div>
    <div><strong>90개국</strong><span>30개 이상 언어로 교육</span></div>
    <div><strong>400개+</strong><span>Fortune 500 파트너 기업</span></div>
    <div><strong>연 5,000명</strong><span>국내 연간 수료생</span></div>
  </div>
</section>`;

  const body = `
<section class="section" id="concerns">
  <div class="wrap">
    <h2 class="sec-title">이런 고민으로 찾아오셨나요</h2>
    <p class="sec-sub">교육 이름보다 지금 겪는 문제로 찾는 분이 많습니다. 해당하는 고민을 누르면 원인과 해결 방향을 정리한 글로 이동합니다.</p>
    <div class="chip-grid">${TOPICS.filter((t) => t.home).map((t) => `<a class="chip" href="${t.slug}.html">${t.chip || t.keyword}</a>`).join("\n")}</div>
    <p style="margin-top:22px"><a class="btn btn-green" href="corporate.html">기업 맞춤 교육 안내 →</a> <a href="corporate.html#topics" style="margin-left:14px;font-weight:700;text-decoration:underline">주제별 안내 전체 보기</a></p>
  </div>
</section>

${why5Html()}

<section class="section" id="courses">
  <div class="wrap">
    <h2 class="sec-title">데일카네기 공개과정 라인업</h2>
    <p class="sec-sub">경영자를 위한 최고경영자 코스와 모든 성인을 위한 데일카네기 코스(DCC)가 대표 과정입니다. 세일즈·리더십·프레젠테이션·청소년 과정도 함께 운영합니다.</p>
    <div class="course-grid">${featuredCards}</div>
    <h3 class="sec-title-sm" style="margin-top:36px">그 외 공개과정</h3>
    <div class="course-grid compact">${compactCards}</div>
    ${youthOpenRows().map((x) => `<div data-live-until="${isoDay(schedDate(x.open))}"><p class="sec-sub lu-open" style="margin:22px 0 0"><b>${youthSeasonLabel(x)} 청소년 과정 접수 중</b> · ${REGIONS[x.region].name} ${youthDates(x)}, ${x.variant ? x.variant + " " : ""}${x.weeks}${x.hours ? ` ${x.hours}시간` : ""}. <a href="youth.html#admission">모집 안내 보기 →</a></p></div>`).join("\n    ")}
    <p style="margin-top:22px"><a class="btn btn-green" href="youth-camp.html">청소년 리더십·소통 캠프 →</a> <a href="next-term.html" style="margin-left:14px;font-weight:700;text-decoration:underline">${NEXT_TERM} 과정 사전 안내</a></p>
  </div>
</section>

<section class="section alt" id="schedule">
  <div class="wrap">
    <h2 class="sec-title">${YEAR_LABEL} 개강 일정</h2>
    <p class="sec-sub">과정명을 누르면 해당 지역 안내 페이지로 이동합니다. 접수는 교육 시작 일주일 전까지이며 조기 마감될 수 있습니다.</p>
    ${nextTermBox({ compact: true })}
    ${scheduleTable(SCHEDULE, { label: `${YEAR_LABEL} 전국 개강 일정표` })}
  </div>
</section>

<section class="section" id="regions">
  <div class="wrap">
    <h2 class="sec-title">지역별 과정 안내</h2>
    <p class="sec-sub">서울부터 제주까지, 전국 어디서나 가까운 곳에서 데일카네기를 만나실 수 있습니다.</p>
    <div class="chip-grid">${regionChips}</div>
  </div>
</section>

<section class="section alt about-teaser">
  <div class="wrap teaser-grid">
    <img src="assets/dale.jpg" alt="데일 카네기" class="teaser-photo">
    <div>
      <h2 class="sec-title">데일 카네기, 인간경영의 시작</h2>
      <p>1912년 미국 뉴욕, 데일 카네기는 "성공과 삶의 85%는 인간관계"라는 통찰로 세계 최초의 성인 리더십 교육을 시작했습니다.
      저서 <em>카네기 인간관계론(How to Win Friends and Influence People)</em>은 지금까지도 전 세계 리더들의 필독서로 읽히고 있습니다.</p>
      <p>워렌 버핏은 "데일 카네기 코스에서 배운 인간관계와 커뮤니케이션 스킬은 내가 가진 것 중 가장 중요한 학위였다"고 말했습니다.</p>
      <a class="btn btn-green" href="about.html">데일 카네기 이야기 →</a>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">리더십 칼럼</h2>
    <p class="sec-sub">카네기 인간관계론 원칙부터 발표 불안, 동기부여, CEO 네트워킹까지 — 리더의 고민에 답하는 글들.</p>
    <div class="guide-grid">${GUIDES.slice(0, 6).map(guideCard).join("\n")}</div>
    <p style="margin-top:22px"><a class="btn btn-green" href="guide.html">칼럼 전체 보기 →</a></p>
  </div>
</section>

${galleryHtml(4)}

<section class="section quotes alt">
  <div class="wrap">
    <h2 class="sec-title">수료생들의 이야기</h2>
    <div class="quote-grid">
      <blockquote>"데일 카네기 코스에서 인간관계, 커뮤니케이션 스킬을 체계적으로 배웠다. 그것은 내가 가진 것 중에 가장 중요한 학위였다."<cite>— 워렌 버핏 (버크셔해서웨이 회장)</cite></blockquote>
      <blockquote>"카네기 교육을 받고 난 후 사람들 앞에서 당황하지 않고 자진해서 이야기를 하게 되었고 도전적인 일을 좋아하게 되었다."<cite>— 리 아이아코카 (전 크라이슬러 회장)</cite></blockquote>
      <blockquote>"열정과 인간관계에 관한 현장 교육은 저희 기업을 활기찬 조직으로 바꾸는 데 큰 힘이 되었습니다."<cite>— 박성수 (이랜드그룹 회장)</cite></blockquote>
      <blockquote>"비전을 공유시키는 커뮤니케이션, 인간경영은 사업의 핵심이다. 나는 카네기 코스를 통하여 이러한 기술들을 얻을 수 있었다."<cite>— 손병두 (호암재단 이사장)</cite></blockquote>
    </div>
    <h2 class="sec-title" style="margin-top:52px">수강생 수료 후기</h2>
    <div class="quote-grid">
      ${REVIEWS.slice(0, 4).map((rv) => `<blockquote>"${rv.excerpt}"<cite>— ${rv.author} · <a href="reviews.html">후기 보기</a></cite></blockquote>`).join("\n")}
    </div>
    <p style="margin-top:22px"><a class="btn btn-green" href="reviews.html">수강 후기 전체 보기 →</a></p>
  </div>
</section>

${consultSection()}`;

  return page({
    file: "index.html",
    title: `데일카네기 공개과정 | ${YEAR_LABEL} 전국 개강 일정 안내`,
    desc: PREP
      ? `데일카네기 최고경영자 코스·데일카네기 코스(DCC)·리더십 과정, ${NEXT_TERM} 과정 사전 안내 신청, ${YEAR_LABEL} ${ANY_OPEN ? "남은 개강 일정" : "개강 일정"}, 서울 부산 대구 대전 광주 등 전국 20여 개 지역.`
      // '○○ 과정의 개강 일정'에는 일정(SCHEDULE)에 있는 과정만 적는다 — 2027 상반기에는 리더십·세일즈·프레젠테이션 기수가 없다 (2026-12-09 검토)
      : `데일카네기 ${COURSE_ORDER.filter((k) => SCHEDULE.some((x) => x.course === k)).map((k) => ({ ceo: "최고경영자 코스", dcc: "데일카네기 코스(DCC)", youth: "청소년 과정" })[k] || COURSES[k].name).join("·") || "공개과정"}의 ${YEAR_LABEL} 전국 개강 일정. 서울 부산 대구 대전 광주 등 20여 개 지역 개설.`, // 85자 안 — 넘으면 fitDesc 가 지역 문장을 뗀다
    hero,
    body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "데일카네기코리아 공개과정",
      url: BASE_URL,
      telephone: BRANCH.hq.tel,
      address: { "@type": "PostalAddress", addressLocality: "서울", streetAddress: BRANCH.hq.addr },
    },
  });
}

// ------------------------------------------------------------
// 데일 카네기 소개
// ------------------------------------------------------------
// 연표의 해는 두 카네기 사이트에 이미 적어 둔 것만 쓴다 (2026-12-22 점검 156번)
const ABOUT_YEARS = [
  [1888, "출생"],
  [1912, "뉴욕 YMCA에서 첫 스피치 강좌"],
  [1936, "『인간관계론』"],
  [1948, "『자기관리론』"],
  [1955, "별세"],
  [1992, "한국에서 교육 시작"],
];
function buildAbout() {
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">Dale Carnegie · 1888 – 1955</p>
    <h1>사람을 움직이는 힘, <br>데일 카네기 이야기</h1>
  </div>
</section>`;

  const body = `
<section class="section">
  <div class="wrap teaser-grid">
    <img src="assets/dale-book.jpg" alt="데일 카네기" class="teaser-photo">
    <div>
      <h2 class="sec-title">인간경영 교육의 창시자</h2>
      <p>데일 카네기(Dale Carnegie)는 1912년 미국 뉴욕 YMCA에서 성인 대상 스피치 강좌를 시작하며,
      세계 최초의 체계적인 성인 리더십 교육을 만들었습니다. 그는 "기술이 아니라 사람이 성공의 본질"이라는
      신념 아래 인간관계·커뮤니케이션·자신감·스트레스 관리를 훈련 가능한 역량으로 정립했습니다.</p>
      <p>그의 저서 <em>카네기 인간관계론</em>, <em>카네기 스피치론</em>, <em>카네기 스트레스론(자기관리론)</em>은
      전 세계 수천만 부가 판매되며 지금까지도 리더들의 필독서로 자리하고 있습니다.</p>
      <dl style="display:grid;grid-template-columns:auto 1fr;gap:7px 18px;margin:20px 0 16px;padding:16px 20px;border:1px solid var(--line);border-radius:14px;background:#fff;font-size:15px">
        ${ABOUT_YEARS.map(([y, t]) => `<dt style="font-weight:800;color:var(--green)">${y}년</dt><dd style="margin:0">${t}</dd>`).join("\n        ")}
      </dl>
      <p class="sec-sub" style="margin-bottom:22px">같이 볼 글: <a href="guide-principles.html">인간관계 30가지 원칙</a> · <a href="guide-quotes.html">데일 카네기 명언</a> · <a href="guide-worry.html">걱정을 다루는 법</a> · <a href="guide-books.html">책 읽는 순서</a></p>
      <p>데일카네기 트레이닝은 오늘날 <strong>90여 개국, 30개 이상의 언어</strong>로 진행되며
      <strong>900만 명 이상</strong>의 수료생을 배출했습니다. 미국 Fortune 500대 기업 중 400개 이상이
      임직원 교육 파트너로 데일카네기를 선택하고 있습니다.</p>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">카네기 자기개발 사이클</h2>
    <p class="sec-sub">데일카네기 트레이닝의 교육 방법론 — 지식 전달이 아닌 행동 변화를 만드는 4단계</p>
    <div class="cycle-grid">
      <div><span>1단계</span><strong>결과 Result</strong><p>훈련을 통해 얻어야 할 성과와 목표를 명확하게 설정합니다.</p></div>
      <div><span>2단계</span><strong>태도 Attitude</strong><p>필요를 인식하고 변화를 수용하며 새로운 것을 배우겠다는 확고한 의지를 형성합니다.</p></div>
      <div><span>3단계</span><strong>지식 Knowledge</strong><p>성과가 증명된 근본적이고 체계적인 개념과 원리·원칙을 익힙니다.</p></div>
      <div><span>4단계</span><strong>연습 Practice</strong><p>코치의 코칭을 통해 습득한 지식을 스킬로 만들어 비즈니스 현장에 적용합니다.</p></div>
    </div>
    <div style="max-width:780px;margin-top:34px;display:grid;gap:12px">
      <h3 class="sec-title-sm" style="margin-bottom:0">설명보다 연습이 긴 이유</h3>
      <p>데일카네기 과정에서는 배운 것을 알고만 있는 상태를 <strong>지식의 덫</strong>이라고 부릅니다. 인간관계 원칙 서른 가지를 외웠어도 내일 아침 직원에게 건네는 말이 어제와 같다면 아직 덫 안에 있는 셈입니다. 그래서 수업에서는 설명을 짧게 하고 연습에 가장 긴 시간을 씁니다.</p>
      <p>데일 카네기는 『인간관계론』에 심리학자 윌리엄 제임스의 말을 옮겨 적었습니다. 감정은 마음먹은 대로 바뀌지 않지만 행동은 바꿀 수 있고, 행동이 달라지면 감정도 뒤따라 달라진다는 내용입니다. 자신감이 생기기를 기다리지 않고 발표부터 해 보는 것도 이 때문입니다.</p>
      <p>같은 책에는 알프레드 아들러의 말도 나옵니다. 다른 사람에게 관심이 없는 사람이 살면서 가장 큰 어려움을 겪는다는 이야기입니다. 그래서 수업 초반에는 동기의 이름을 외우고 그 사람의 이야기를 듣는 연습을 합니다.</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <h2 class="sec-title">인간경영리더십 4단계</h2>
    <ol class="step-list">
      <li><strong>우호적인 사람이 되라</strong> — 자신을 이해하고 감정을 조절하는 능력</li>
      <li><strong>협력을 얻어내라</strong> — 타인의 감정을 이해하고 쿠션을 하는 능력</li>
      <li><strong>리더가 되라</strong> — 실수하는 사람을 자산으로 만드는 능력</li>
      <li><strong>감동연설</strong> — 비전을 공유시키고 열정을 불어넣는 커뮤니케이션 능력</li>
    </ol>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">데일카네기코리아, 1992년부터</h2>
    <p class="sec-sub">국내 도입 이래 삼성·현대·LG·KT·SK 등 대기업은 물론 Microsoft·IBM·지멘스·스타벅스·BMW·AUDI 등
    외국계 기업, 서울시청·사법연수원·인사혁신처·행정안전부 등 공공기관 임직원을 대상으로 매년 5,000명 이상의 수료생을 배출하고 있습니다.
    서울대·카이스트·포항공대·고려대 등 국내 대학에서 프로그램의 우수성을 인정받아 학점 및 교양과목으로도 진행되었습니다.</p>
  </div>
</section>

${why5Html()}
${consultSection()}`;

  return page({
    file: "about.html",
    title: "데일 카네기는 누구, 생애와 인간관계론·자기관리론",
    desc: "데일 카네기 1888~1955, 1912년 뉴욕 YMCA 첫 강좌, 인간관계론 1936년, 자기관리론 1948년, 인간관계 30가지 원칙과 명언",
    crumbs: [{ label: "홈", href: "index.html" }, { label: "데일 카네기 소개" }],
    hero,
    body,
  });
}

// ------------------------------------------------------------
// 동문 활동 (CEO 수료자 모임) — ceo.html 전체 표 + 지역 페이지 개별 표시
// ------------------------------------------------------------
const BRANCH_ORDER = ["hq", "gyeonggi", "daegu", "jeonbuk", "busan", "ulsan", "changwon", "gwangju"];

function alumniTags(acts) {
  return `<ul class="alumni-tags">${acts.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`;
}

// ceo.html — 지사별 전체 표
function alumniTableHtml() {
  const rows = BRANCH_ORDER.flatMap((bk) => {
    const list = ALUMNI.filter((a) => a.branch === bk);
    return list.map((a, i) => `<tr>${i === 0 ? `<td class="td-week" rowspan="${list.length}">${esc(BRANCH[bk].label)}</td>` : ""}
      <td class="td-region">${a.region ? `<a href="${a.region}.html">${esc(a.name)}</a>` : esc(a.name)}</td>
      <td>${a.acts.map(esc).join(", ")}</td></tr>`);
  }).join("\n");
  return `<section class="section" id="alumni">
  <div class="wrap">
    <h2 class="sec-title">수료 후에도 이어지는 지역별 동문 활동</h2>
    <p class="sec-sub">12주가 끝나도 만남은 계속됩니다. 지역마다 수료 동문들이 총동문회를 중심으로 골프·산행·독서 같은 정기 모임을 스스로 꾸려 가고 있습니다. 아래는 지사별로 모은 현재 운영 중인 동문 모임입니다.</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="지사별 동문 활동 표"><table class="curri alumni-table">
      <thead><tr><th>지사</th><th>지역</th><th>동문 활동</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p class="sec-sub" style="margin-top:14px">지역명을 누르면 해당 지역 최고경영자 코스 모집 안내로 이동합니다. 표에 없는 지역의 동문 모임은 상담 시 안내드립니다.</p>
  </div>
</section>`;
}

// 지역 페이지 — 해당 지역 활동, 없으면 같은 지사 관할 지역 활동을 참고로 표시
function alumniRegionHtml(slug) {
  const r = REGIONS[slug];
  const mine = ALUMNI.find((a) => a.region === slug);
  if (mine) {
    return `<h3 class="sec-title-sm" style="margin-top:30px">${r.name} 카네기 동문 활동</h3>
    <p class="sec-sub" style="margin-bottom:14px">수료 후 ${r.name} 동문들이 실제 운영하고 있는 모임입니다. 기수를 넘어 선후배 경영자가 함께합니다.</p>
    ${alumniTags(mine.acts)}`;
  }
  const near = ALUMNI.filter((a) => a.branch === r.branch && a.region);
  if (near.length) {
    return `<h3 class="sec-title-sm" style="margin-top:30px">${BRANCH[r.branch].label} 관할 지역 동문 활동</h3>
    <p class="sec-sub" style="margin-bottom:14px">${r.name} 수료 동문은 같은 지사 관할 인근 지역 동문 모임과 함께 활동합니다. 참여 가능한 모임은 상담 시 안내드립니다.</p>
    <div class="alumni-near">${near.map((a) => `<div><strong><a href="${a.region}.html">${esc(a.name)}</a></strong>${alumniTags(a.acts)}</div>`).join("")}</div>`;
  }
  return `<p class="sec-sub" style="margin-top:22px">${r.name} 동문 모임 안내는 상담 시 드리며, 전국 지역별 동문 활동은 <a href="ceo.html#alumni">최고경영자 코스 페이지</a>에서 확인할 수 있습니다.</p>`;
}

// ------------------------------------------------------------
// 최고경영자 코스 보강 섹션 (ceo-content.js)
// ------------------------------------------------------------
function ceoIntroExtra() {
  return `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">경영의 가장 어려운 숙제는 결국 '사람'입니다</h2>
    <p class="sec-sub">매출을 키우는 것도 어렵지만, 사람의 마음을 얻어 조직이 스스로 움직이게 하는 일은 훨씬 어렵습니다. 최고경영자 코스는 관계가 삶의 질을 정하듯 사람을 다루는 리더십이 경영의 성과를 정한다는 생각에서 출발합니다.</p>
    <div class="cycle-grid three">
      ${CC.HARDEST_THREE.map(([t, d], i) => `<div><span>0${i + 1}</span><strong>${t}</strong><p>${d}</p></div>`).join("")}
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">최고경영자 코스의 특징</h2>
      <ul class="check-list">${CC.CEO_FEATURES.map((t) => `<li>${t}</li>`).join("")}</ul>
      <h2 class="sec-title-sm" style="margin-top:30px">과정 핵심 개념 · Five Drivers for Success</h2>
      <ul class="alumni-tags">${CC.FIVE_DRIVERS.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
    <div>
      <h2 class="sec-title-sm">기대 이익</h2>
      <ul class="check-list gold">${CC.CEO_BENEFITS.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
  </div>
</section>`;
}

function ceoFourHtml() {
  return `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">인간경영을 통한 성과경영</h2>
    <p class="sec-sub">경영자가 늘 붙들고 있는 네 가지 질문, 왜(Why)·무엇을(What)·어떻게(How)·성과(Performance). 태도에서 시작해 지식과 연습을 지나 몸에 밴 기술로 남는 순서가 이 과정의 뼈대입니다.</p>
    <div class="cycle-grid">
      ${CC.CEO_FOUR.map((f, i) => `<div><span>0${i + 1} · ${f.k}</span><strong>${f.t}</strong><p>"${f.q}"</p><p class="by">— ${f.by}</p></div>`).join("")}
    </div>
    <h2 class="sec-title-sm" style="margin-top:40px">인간경영리더십 4단계</h2>
    <ol class="step-list">
      ${CC.LEADERSHIP_4.map(([t, d]) => `<li><strong>${t}</strong> — ${d}</li>`).join("")}
    </ol>
    <p class="sec-sub" style="margin-top:18px">지금 나의 리더십은 몇 번째 계단에 서 있을까요?</p>
  </div>
</section>`;
}

function endorsementsHtml() {
  return `<section class="section">
  <div class="wrap">
    <h2 class="sec-title">추천의 글</h2>
    <p class="sec-sub">세계적인 경영자와 국내 각계 리더들이 데일카네기 코스를 이렇게 이야기합니다.</p>
    <div class="quote-grid endorse-grid">
      ${CC.ENDORSEMENTS.map((e) => `<blockquote>"${e.text}"<cite>— ${e.name} (${e.title})</cite></blockquote>`).join("\n")}
    </div>
  </div>
</section>`;
}

function admissionHtml() {
  return `<section class="section alt">
  <div class="wrap narrow">
    <h2 class="sec-title">모집 요강</h2>
    <p class="sec-sub">서울 본원 기준 공통 안내입니다. 지역별 세부 조건은 각 지역 페이지와 상담 시 안내드립니다.</p>
    <dl class="info-list">
      <div><dt>지원 자격</dt><dd>${CC.ADMISSION.eligible}</dd></div>
      <div><dt>강 사</dt><dd>${CC.ADMISSION.instructor}</dd></div>
      <div><dt>교육 자료</dt><dd>${CC.ADMISSION.materials}</dd></div>
      <div><dt>접수 기간</dt><dd>${CC.ADMISSION.deadline}</dd></div>
      <div><dt>모집 절차</dt><dd>${CC.ADMISSION.apply}</dd></div>
      <div><dt>납부 방법</dt><dd>${CC.ADMISSION.pay}</dd></div>
      <div><dt>환불 규정</dt><dd><ul class="refund-list">${CC.ADMISSION.refund.map(([k, v]) => `<li><span>${k}</span> ${v}</li>`).join("")}</ul></dd></div>
      <div><dt>문의·접수</dt><dd><a href="#consult">상담 신청 남기기 →</a></dd></div>
    </dl>
  </div>
</section>`;
}

// 기간은 일정에서 읽는다 — 최고경영자 코스는 12주가 아닌 지역만 괄호에 적는다. 옛 '지역에 따라 13주'·DCC '8~9주'는 지난 일정 기준이었다
//   (2026-12-09 본사 목록: 전북만 16주, DCC 는 8주 — 검토 지적)
const CEO_ODD_WEEKS = [...new Map(SCHEDULE.filter((x) => x.course === "ceo" && /^\d+주$/.test(x.weeks || "") && x.weeks !== "12주").map((x) => [x.region, x.weeks])).entries()];
const DCC_WEEKS = [...new Set(SCHEDULE.filter((x) => x.course === "dcc" && /^\d+주$/.test(x.weeks || "")).map((x) => parseInt(x.weeks, 10)))].sort((p, q) => p - q);
const regionPlain = (g) => REGIONS[g].name.replace(/\((.+)\)$/, " $1"); // "전북(전주)" → "전북 전주"
const FAQ_DUR = {
  ceo: CEO_ODD_WEEKS.length ? `12주(${CEO_ODD_WEEKS.map(([g, w]) => `${josa(regionPlain(g), "은", "는")} ${w}`).join(", ")})` : "12주",
  dcc: !DCC_WEEKS.length ? "8주" : DCC_WEEKS.length === 1 ? `${DCC_WEEKS[0]}주` : `${DCC_WEEKS[0]}~${DCC_WEEKS[DCC_WEEKS.length - 1]}주`,
};
// 두 과정의 차이 문답에 쓰는 수강료 — 본사 금액이 정해진 기수만 센다(feeEst 제외). 어느 한쪽이라도 없으면 그 줄을 뺀다 (2026-12-16)
const feeSpan = (key) => {
  const v = SCHEDULE.filter((x) => x.course === key && x.fee != null && !x.feeEst).map((x) => x.fee);
  if (!v.length) return "";
  const lo = Math.min(...v), hi = Math.max(...v);
  return lo === hi ? feeMan(lo) : `${feeMan(lo).replace(/ 원$/, "")}~${feeMan(hi)}`;
};
const feeSaid = (key) => `${feeSpan(key).includes("~") ? "지역에 따라 " : ""}${feeSpan(key)}`; // 금액이 하나뿐이면 '지역에 따라'를 붙이지 않는다
const FAQ_FEE_LINE = feeSpan("ceo") && feeSpan("dcc")
  ? `<li><strong>수강료</strong>: ${YEAR_LABEL} 기준으로 최고경영자 코스는 ${feeSaid("ceo")}, 데일카네기 코스는 ${feeSaid("dcc")}입니다.</li>` : "";
// only 가 적힌 질문은 그 과정 페이지에만 내보낸다
const faqGroups = (key) => CC.FAQ.map((g) => ({ ...g, items: g.items.filter((it) => !it.only || it.only === key) })).filter((g) => g.items.length);
function faqAnswer(item, key, dur) {
  return item.a
    .replace(/\{DUR\}/g, dur || FAQ_DUR[key] || "8~12주")
    .replace(/\{CEO_DUR\}/g, FAQ_DUR.ceo)
    .replace(/\{DCC_DUR\}/g, FAQ_DUR.dcc)
    .replace(/\{FEE_LINE\}/g, FAQ_FEE_LINE)
    .replace(/\{ALUMNI_LINK\}/g, key === "ceo" ? '<a href="#alumni">지역별 동문 활동</a>' : '<a href="ceo.html#alumni">지역별 동문 활동</a>');
}
function faqHtml(key) {
  return `<section class="section" id="faq">
  <div class="wrap narrow">
    <h2 class="sec-title">자주 묻는 질문</h2>
    <p class="sec-sub">상담에서 가장 많이 받는 질문을 모았습니다. 질문을 누르면 답변이 열립니다.</p>
    ${faqGroups(key).map((g) => `<h3 class="sec-title-sm faq-cat">${g.cat}</h3>${g.lead ? `<p class="sec-sub" style="margin-bottom:14px">${g.lead}</p>` : ""}
    <div class="faq-list">
      ${g.items.map((it) => `<details class="faq-item"><summary>${it.q}</summary><div class="faq-a">${faqAnswer(it, key)}</div></details>`).join("\n")}
    </div>`).join("\n")}
  </div>
</section>`;
}
function faqJsonld(key) {
  // 글 속에서 굵게·링크로 쓴 태그는 빈칸 없이 지운다 — 예전에는 '확인하는 것 입니다'처럼 벌어졌다 (2026-12-16)
  const strip = (h) => h.replace(/<\/?(?:strong|b|em|a|span)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqGroups(key).flatMap((g) => g.items.map((it) => ({
      "@type": "Question", name: it.q,
      acceptedAnswer: { "@type": "Answer", text: strip(faqAnswer(it, key)) },
    }))),
  };
}

// 지역 페이지 — 다섯 가지 변화 + 행동 훈련 3단계
function regionChangesHtml(r, weeks = "12주") {
  return `<section class="section">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">${r.name} 최고경영자 코스에서 만나는 다섯 가지 변화</h2>
      <ol class="step-list">${CC.FIVE_CHANGES.map((t) => `<li>${t}</li>`).join("")}</ol>
      <p class="sec-sub" style="margin-top:14px;margin-bottom:0">수료가 끝이 아닙니다. 총동문회를 통해 배움과 만남이 이어집니다.</p>
    </div>
    <div>
      <h2 class="sec-title-sm">듣고 끝나는 교육이 아니라, 행동이 바뀌는 훈련입니다</h2>
      <p style="margin-bottom:14px">이 과정은 참여하고, 실천하고, 피드백을 받는 ${weeks}를 통해 리더십을 아는 것에서 하는 것으로 옮겨 놓습니다.</p>
      <div class="cycle-grid three action-three">
        ${CC.ACTION_THREE.map(([t, d], i) => `<div><span>0${i + 1}</span><strong>${t}</strong><p>${d}</p></div>`).join("")}
      </div>
      <p class="sec-sub" style="margin-top:16px;margin-bottom:0"><strong>"좀 한가해지면 그때 하지."</strong> 대표에게 그런 때는 잘 오지 않습니다. 바쁘니까 배워야 하고, 책임이 무거우니까 지금 자라야 합니다. 이번 ${weeks}가 다음 10년의 리더십을 바꾸는 갈림길이 될 수 있습니다.</p>
    </div>
  </div>
</section>`;
}

// 지역 페이지 — 핵심 FAQ 3개
function regionFaqHtml(r, weeks = "12주") {
  const picks = CC.FAQ.flatMap((g) => g.items).filter((it) => CC.FAQ_REGION_PICK.includes(it.q));
  return `<section class="section">
  <div class="wrap narrow">
    <h2 class="sec-title-sm">${r.name} 최고경영자 코스, 이런 점이 궁금하셨죠</h2>
    <div class="faq-list">
      ${picks.map((it) => `<details class="faq-item"><summary>${it.q}</summary><div class="faq-a">${faqAnswer(it, "region", weeks)}</div></details>`).join("\n")}
    </div>
    <p class="sec-sub" style="margin-top:16px;margin-bottom:0">더 많은 질문과 답변은 <a href="ceo.html#faq">최고경영자 코스 자주 묻는 질문</a>에서 확인하세요.</p>
  </div>
</section>`;
}

// 광주하남 — 50기 수료생 추천서
function hanamRecoHtml() {
  const h = CC.HANAM_RECO;
  return `<section class="section alt">
  <div class="wrap">
    <p class="hero-kicker" style="color:var(--gold)">광주하남 수료생 추천서</p>
    <h2 class="sec-title">"${h.headline}"</h2>
    <p class="sec-sub">${h.sub}. 앞 기수 수료생이 다음 기수에게 남긴 글입니다.</p>
    <ul class="check-list gold" style="margin-bottom:34px">${h.intro.map((t) => `<li>${t}</li>`).join("")}</ul>
    <div class="two-col">
      <div>
        <h3 class="sec-title-sm">교육 구성</h3>
        <ul class="check-list">${h.structure.map(([t, d]) => `<li><strong>${t}</strong>${d ? ` — ${d}` : ""}</li>`).join("")}</ul>
        <h3 class="sec-title-sm" style="margin-top:26px">교육 내용</h3>
        <ul class="check-list">${h.content.map(([t, d]) => `<li><strong>${t}</strong>${d ? ` — ${d}` : ""}</li>`).join("")}</ul>
      </div>
      <div>
        <h3 class="sec-title-sm">데일카네기를 추천하는 이유</h3>
        <ol class="step-list">${h.reasons.map(([t, d]) => `<li><strong>${t}</strong><br><span style="color:var(--muted);font-size:14px">${d}</span></li>`).join("")}</ol>
      </div>
    </div>
    <div class="cycle-grid" style="margin-top:34px">${h.values.map(([t, d]) => `<div><strong>${t}</strong><p>${d}</p></div>`).join("")}</div>
    <blockquote class="reco-close">"${h.closing}"<cite>— ${h.author}</cite></blockquote>
  </div>
</section>`;
}

// ------------------------------------------------------------
// 과정별 상세 콘텐츠
// ------------------------------------------------------------
const DETAIL = {
  ceo: {
    intro: `일을 잘하는 전문가로서 경영자는 많이 있습니다. 하지만 직원들의 열렬한 협력을 이끌어내어 탁월한 성과를 꾸준히 창출하는 CEO는 그리 많지 않습니다.
    오늘날 하이테크(High-Tech) 시대에는 하이터치(High-Touch), 즉 사람의 마음을 이해하고 움직일 수 있는 감성 리더십이 더욱 절실합니다.
    수많은 리더들이 자신의 삶으로 검증한 최고의 교육, 사업 성과 향상의 변화를 경험하고, 최고 수준의 네트워킹을 할 수 있는 데일카네기 최고경영자 과정에 참여하세요.`,
    goals: ["삶에 대한 방향성 정립과 균형", "자신을 이해하고 감정을 조절하는 능력", "타인의 감정을 이해하고 공감하며 이끄는 능력", "태도를 변화시키고 실수를 학습으로 전환시키는 능력", "비전을 공유하고 영감을 주는 커뮤니케이션 능력", "유연한 사고와 태도"],
    targets: ["국내외 공·사기업 CEO, 기업 및 기관의 임원", "정부 및 주요기관의 공무원, 기관장, 단체장", "전문직(학계·언론·금융·법조계·문화예술 등) 및 사회 각 분야의 오피니언 리더"],
    curriculum: [
      ["1주", "성공의 기초 · 비전 설정"], ["2주", "이름 기억법 · 용기 개발"], ["3주", "인간관계 증진 · 자신감 증진"],
      ["4주", "열정 공약 · 성취 인식"], ["5주", "걱정·스트레스 극복 · 설득력 개발"], ["6주", "명확한 의사전달 · 새로운 자아발견"],
      ["7주", "우호적인 인간관계 형성 · 열렬한 협력을 얻는 법"], ["8주", "칭찬을 통한 동기부여 · 열정 개발"],
      ["9주", "열렬한 협력 창출 · 유연성 개발"], ["10주", "건설적인 의견 제시 · 스트레스 관리"],
      ["11주", "리더십 개발 · 타인 감동 리더십"], ["12주", "혁신적인 성과 및 비전 재설정"],
    ].map((row, i) => [...row, CC.CEO_WEEKLY[i]]),
    curriculumSub: "12주 과정 기준입니다. 일주일에 한 번 모여 두 세션씩, 모두 24개 세션을 진행합니다. 수업에서 정한 약속을 회사와 집에서 실천하고, 몇 주 뒤 수업에서 그 결과를 발표합니다.",
    extra: `<section class="section alt"><div class="wrap">
      <h2 class="sec-title">최고경영자과정 특전</h2>
      <div class="perk-grid">
        <div><span>01</span><strong>Certification</strong><p>전 세계 90개국에서 동일하게 인정받는 美 데일카네기 본사 공인 수료증 수여</p></div>
        <div><span>02</span><strong>Graduate · Assistant</strong><p>코스 수료 후 차기 프로그램에 코치로 활동 가능 &amp; 코치 수료증 발급</p></div>
        <div><span>03</span><strong>Carnegie Club</strong><p>한국카네기클럽 정회원 — 전국 30,000명 동문과 조찬포럼·트레킹·골프·독서·문화활동·사회봉사·세미나 등 교류</p></div>
        <div><span>04</span><strong>美 센트럴 미주리 대학교 MBA 자격</strong><p>본 코스 수료 후 카네기 최고경영자 리더십 세미나(CEO TLA)와 HIP 스피치 과정을 수료하면 美 미주리 대학교가 수여하는 '데일카네기 MBA코스' 수료증 발급</p></div>
      </div>
    </div></section>`,
  },
  dcc: {
    intro: `본질은 시대가 변해도 변하지 않습니다. 110년이 넘는 역사 동안 전 세계 900만 명의 삶을 바꾼 데일카네기 대표 프로그램,
    데일카네기 코스에서 삶과 비즈니스의 혁신적인 변화를 경험할 수 있습니다. 매주 도전적인 과제를 수행하며 내면의 자신감을 키워 나가고,
    삶과 일에서 주체성을 높이며 성취의 단단한 기반을 다질 수 있습니다.`,
    goals: ["자신감 증진을 통한 일과 삶에서의 주도적인 태도", "개인적·업무적 관계에서 보다 큰 영향력", "관계와 신뢰를 통한 긍정적 리더십", "다양한 상황에서의 효과적인 커뮤니케이션", "급변하는 비즈니스 환경에 유연하게 대처하는 힘"],
    targets: ["일과 삶의 터닝 포인트가 필요한 분", "일과 삶에서 Breakthrough가 필요한 분", "개인적·업무적 관계에서 보다 큰 영향력을 갖추고 싶은 분", "권위가 아닌 신뢰를 기초로 한 긍정적 리더십을 개발하고 싶은 분", "급변하는 비즈니스 환경에서도 유연하게 대처하고 싶은 분"],
    curriculum: [
      ["1주", "오리엔테이션 · 성공의 기초"], ["2주", "이름 기억법 · 비전 설정"], ["3주", "인간관계 증진 · 자신감 증진"],
      ["4주", "걱정·스트레스 극복 · 인간관계 증진과 동기부여"], ["5주", "명확한 의사전달 · 새로운 자아발견"],
      ["6주", "건설적인 의견 제시 · 열렬한 협력을 얻는 법"], ["7주", "스트레스 관리 · 유연성 개발"],
      ["8주", "칭찬을 통한 동기부여 · 타인 감동 리더십 · 리더십 개발 · 혁신적인 성과와 비전 재설정"],
    ],
    extra: `<section class="section alt"><div class="wrap">
      <h2 class="sec-title">관계의 시작부터 리더십까지</h2>
      <div class="cycle-grid three">
        <div><strong>관계 증진</strong><p>성공과 삶의 85%는 인간관계입니다. 나의 개인적·업무적 관계를 되돌아보고 관계의 질을 증진해 보세요.</p></div>
        <div><strong>협력 창출</strong><p>우리 혼자 성과와 목표를 달성할 수 없습니다. 다른 사람들의 열렬한 협력을 이끌어내는 역량을 높여 보세요.</p></div>
        <div><strong>리더십 발휘</strong><p>리더십은 직책에서 오지 않습니다. 굳건한 신뢰를 바탕으로 긍정적 영향력을 끼치는 리더십을 개발해 보세요.</p></div>
      </div>
    </div></section>`,
  },
  dcs: {
    intro: `AI는 설명을 대신합니다. 하지만 선택은 여전히 '사람'이 만듭니다. 이제 세일즈는 감이 아닌, 검증된 관계·신뢰·영향력의 시스템으로 움직입니다.
    데일카네기 세일즈 코스는 고객의 선택을 바꾸는 대화력·설득력·관계 구축력을 구조화하여 실제 매출과 장기 성과로 연결되는 세일즈 경쟁력을 완성합니다.`,
    goals: ["조직의 매출 구조가 '개인 의존형'에서 '시스템형'으로 전환", "성과 관리가 '결과 보고'에서 '예측 가능한 운영'으로 전환", "팀원 코칭이 쉬워지고 성과 편차 감소", "재구매·업셀링·추천 증가로 현장 성과 즉시 체감"],
    targets: ["팀의 세일즈 방식을 '제품 설명형'에서 '가치 중심형'으로 전환하고 싶은 세일즈 리더·매니저", "설득력 있는 대화 구조와 질문 체계를 갖추고 싶은 분", "지속적인 매출·재구매·추천을 만드는 팀 문화를 만들고 싶은 매니저", "영업 현장에서 자신감·표현력·질문 스킬을 확실히 향상시키고 싶은 실무자·리더"],
    curriculum: [
      ["1일차", "Unlocking Customer Impact — 고객 선택 구조, 가치 중심 세일즈, 성과 데이터 분석, 매출 전략 설계"],
      ["2일차", "Leading High-Impact Teams — 팀 세일즈 성과 리더십, 코칭 시스템, 성과 관리 체계, 세일즈 스킬 마스터"],
    ],
    extra: "",
  },
  lac: {
    intro: `AI가 일을 대신하는 시대, 사람은 리더의 '결정과 방향'에서 동기를 느낍니다. 지금, 성과를 만드는 리더의 핵심은 기술이 아니라
    '사람을 움직이는 힘'입니다. 리더십 어드밴티지 코스에서 팀원의 잠재력을 끌어내고, 팀을 이끌어 목표를 달성하는 방법에 대한 답을 찾아보세요.`,
    goals: ["지시형 리더 → 신뢰와 실행을 만드는 리더", "감정소모 리더 → 감정조절 & 영향력 리더", "혼자 뛰는 리더 → 팀을 성과로 움직이는 리더", "바쁜 리더 → 우선순위가 명확한 리더", "불안한 리더 → 자기확신이 있는 리더"],
    targets: ["실무는 잘하지만 리더 역할이 점점 버거워지는 분", "MZ세대와 소통·동기부여가 어려운 분", "열심히는 하는데 팀 성과가 잘 안 나는 분", "리더로서 나만의 기준과 방향이 필요한 분", "좋은 사람 아니라, 성과 만드는 리더가 되고 싶은 분"],
    curriculum: [
      ["Session 1", "AI시대, 방향 설정 리더십 (I-Leadership) — 리더의 핵심 역할, 영향력 구조, 리더십 위치 진단, 핵심가치·비전"],
      ["Session 2", "감성(EI) 리더십 (YOU-Leadership) — 팀원이 반응하는 언어, 심리적 안전감·신뢰 형성, 동기부여 구조"],
      ["Session 3", "성과를 만드는 실행 리더십 (WE-Leadership) — 실행 구조, 목표·역할·피드백 설계, 공식대화, 실수 처리법"],
      ["Session 4", "회복탄력성 리더십 — 번아웃 예방·관리, 인게이지먼트, DEI·포용적 리더십, 리더 성장 로드맵"],
    ],
    extra: "",
  },
  ltm: {
    intro: `회사는 대표가 인큐베이팅하고, 팀은 매니저가 인큐베이팅합니다. 조직의 크기는 달라도, 팀이 흔들리지 않고 성장하기 위해 필요한 것은
    결국 명확한 프로세스입니다. 매니저 리더십 과정은 팀의 비전·목표·역할·회의·피드백까지 팀을 구성하는 핵심 운영 프로세스를
    직접 설계하도록 돕는 실행형 인큐베이팅 과정입니다.`,
    goals: ["지시하는 리더 → 신뢰와 실행을 만드는 리더", "감정 소모가 큰 리더 → 감정조절과 영향력을 갖춘 리더", "혼자 뛰는 리더 → 팀을 성과로 움직이는 리더", "과정 종료 시 '팀을 인큐베이팅하는 운영 구조'를 매뉴얼화해서 가져갈 수 있음"],
    targets: ["회사를 직접 성장시켜야 하는 스타트업 대표", "팀이라는 '작은 회사'를 운영하는 팀 매니저", "외국계·중견기업 팀을 이끄는 리더", "팀의 비전·역할·피드백 체계를 제대로 세우고 싶은 리더"],
    curriculum: [
      ["Day 1", "팀을 인큐베이팅하는 운영 프로세스의 시작 — 팀 비전·방향 설정, 리딩 스타일 진단, 역할·책임 구조 설계"],
      ["Day 2", "프로세스와 피플 스킬의 통합 — 성과 관리 방법론, 커뮤니케이션 구조, 갈등을 줄이는 대화 기준, 동기부여 환경 설계"],
      ["Day 3", "실행력 프로세스와 성과 구조 만들기 — 목표·회의·피드백 프로세스 설계, 위임 프로세스, 변화 관리, 우리 팀의 성장 구조 완성"],
    ],
    extra: "",
  },
  dylp: {
    intro: `높은 성과를 낸 실무자가 준비 없이 바로 팀 리더의 역할을 맡는 경우가 많습니다. 그러나 좋은 실무역량이 탁월한 리더십을 담보하지는 못합니다.
    실무자에게 필요한 역량과 리더에게 요구되는 역량은 다릅니다. 신임리더 리더십 과정은 탁월한 실무자였던 신임리더의 리더십을 증진하기 위한 과정입니다.`,
    goals: ["리더에게 필요한 역량을 갖출 수 있습니다", "팀원들에게 롤모델이 되는 리더가 될 수 있습니다", "강점과 약점 인식을 통해 나만의 리더십 스타일을 갖출 수 있습니다", "신뢰 기반의 긍정적인 리더십을 발휘할 수 있습니다", "업무몰입도가 높은 팀을 구축할 수 있습니다"],
    targets: ["신임리더 또는 핵심인재", "좋은 모델이 되는 리더가 되고 싶으신 분", "자신만의 리더십 스타일을 갖추고 싶으신 분", "인게이지먼트 수준이 높은 팀을 만들고 싶으신 분"],
    curriculum: [
      ["1일차", "효과적인 리더십의 기초 · 다양성의 이해 · 성과 창출을 위한 관계형성 · 리더십의 성장기회 포착 (Leadership Impact Plan 작성)"],
      ["2일차", "리더의 자기인식 증진 · 리더의 자기 통제력 · 균형잡힌 커뮤니케이션 · 지속적인 실천과 성장"],
    ],
    extra: "",
  },
  hip: {
    intro: `비즈니스 미팅의 목표가 설득이든, 판매든, 영감을 주는 것이든 프레젠테이션은 경쟁자와의 차별점을 보여줄 수 있는 중요한 요소입니다.
    프레젠테이션은 연단에서만 하는 것이 아닙니다. 나의 의견을 전달하는 모든 상황이 프레젠테이션입니다.
    다양한 상황을 가정하여 연습과 코칭을 반복함으로써 어떠한 상황에서도 능숙하고 탁월한 프레젠테이션 스킬을 개발합니다.`,
    goals: ["체계적인 구조로 전문적인 프레젠테이션", "아이디어를 청중이 쉽게 이해하도록 전달", "청중을 설득하는 프레젠테이션", "내용·음성·제스처의 효과적 활용", "어떤 상황에서도 전문가적 태도를 잃지 않는 프레젠터"],
    targets: ["프레젠테이션 스킬이 필요하신 분", "프레젠테이션을 통해 전문성을 전달하고 싶으신 분", "논리적으로 자신의 아이디어를 전달하고 싶으신 분", "어떤 상황에서도 전문가적인 태도를 유지하고 싶으신 분"],
    curriculum: [
      ["S1~S4", "긍정적인 첫인상 창출 · 신뢰 형성 · 복잡한 정보를 쉽게 전달 · 더욱 강렬한 임팩트"],
      ["S5~S7", "타인을 행동하도록 동기부여 · 중압감을 받는 상황에서의 질의응답 · 변화를 받아들이도록 제안"],
    ],
    extra: "",
  },
  tla: {
    intro: `조직 내 개개인에게 차별화된 경쟁력을 요구하는 현재의 경영환경에서는 더 이상 최고경영자만 리더십을 필요로 하는 것이 아닙니다.
    리더십 어드밴티지 세미나는 참가자의 리더십을 증진하고 조직에서 원하는 성과를 낼 수 있도록 돕는 임원·팀장급 세미나입니다.`,
    goals: ["자신의 리더십 강점 개발 스킬", "타인의 리더십 잠재력을 이끌어내는 멘토링 스킬", "조직 내 비전과 미션을 공유하고 임파워먼트 시키는 스킬", "조직 내 직원들을 리더로 성장시키는 코칭 스킬"],
    targets: ["휴먼사이드 리더십이 필요한 임원", "사업부장 · 부문장 · 팀장 이상급 임직원"],
    curriculum: [
      ["1", "리더십 개관 — 리더십의 가치 인식, 변화와 위기를 기회로 전환, 나의 리더십 장단점과 목표"],
      ["2", "자기경영 — 가치관 설정, 자긍심과 리더십, 강점 발견, 리더로서의 비전 수립"],
      ["3", "신뢰경영 — 차이 존중, 공감적 경청, 장점 발견과 잠재력, 실수를 통한 학습과 성장"],
      ["4", "조직경영 — 비전·미션 공유, 권한 부여, 코칭 스킬, 팀 인게이지먼트"],
    ],
    extra: "",
  },
  youth: {
    // 2026-11-17 본사 안내문(카네기 청소년 리더십 과정 · 2일 총 16시간 · 8개 모듈 · 초6~고1)에 맞춰 다시 씀.
    //   예전 3일(Yourself·Others·Us) 구성과 '초·중·고' 대상은 옛 자료다. 안내문 문장을 그대로 옮기지 않는다(모듈 이름만 같다).
    //   학교 장면 표와 공동체역량 칸은 youth-camp.html 에 둔다(두 페이지 문장이 겹치지 않게)
    intro: `카네기 청소년 리더십 과정은 성인 데일카네기 코스의 원칙을 초등 6학년부터 고등 1학년까지의 학교생활에 맞춰 옮긴 방학 집중 과정입니다.
    이틀 동안 8개 모듈을 직접 말하고 발표하며 익힙니다. 기업과 공공기관이 임직원 자녀를 위해 도입해 온 프로그램이기도 합니다.`,
    goals: ["타인에 끌려가는 삶이 아닌 자신의 삶의 방향과 비전 설정", "사람을 사랑하고 이해하는 우호적 인간관계 형성", "긍정적 자아정체성 형성을 통한 자신감 증진", "걱정·스트레스를 조절하여 긍정적 에너지로 전환", "명확하고 영향력 있는 커뮤니케이션 스킬 함양", "학교와 가정에서 선한 영향력을 발휘하는 리더십 함양"],
    targets: ["초등 6학년부터 고등 1학년까지의 학생", "발표나 토론 시간에 아는 것을 말로 꺼내기 어려운 학생", "모둠 과제에서 역할을 나누고 의견을 맞추는 일이 부담스러운 학생", "새 학년, 새 학교에서 친구 관계를 다시 시작하는 학생", "스스로 목표를 세우고 지켜 보고 싶은 학생"],
    curriculum: [
      // 모듈 이름만 안내문과 같다. 설명은 안내문 '배우는 것' 칸을 옮기지 않고 새로 썼다(검토 지적 — 낱말 한두 개만 바꾼 꼴이면 안 된다).
      //   두 번째 사이트(content-courses.js)의 모듈 설명과도 다른 문장이다
      ["1일차 · M1", "성공의 기초 — 성공의 다섯 요소 알아보기 · 처음 만난 자리에서 나를 소개하는 연습"],
      ["1일차 · M2", "비전 설정·용기 개발 — 앞으로의 내 모습 그려 보기 · 용기를 내 친구들 앞에서 밝히기"],
      ["1일차 · M3", "인간관계 증진 — 사람을 대하는 카네기 원칙 · 새로 만난 친구 이름을 외우는 페깅(Pegging) 기억법"],
      ["1일차 · M4", "성취 인식 — 지금까지 이룬 일 돌아보기 · 그 일을 말로 꺼내 자신감으로 바꾸기"],
      ["2일차 · M5", "걱정·스트레스 극복 — 걱정이 공부와 친구 사이를 어떻게 흔드는지 알기 · 걱정을 줄이는 방법 익히기"],
      ["2일차 · M6", "새로운 자아발견 — 틀에 갇히지 않고 나를 드러내기 · 듣는 사람이 움직이게 말하기"],
      ["2일차 · M7", "칭찬 파워 — 친구의 좋은 점을 찾아 진심으로 말해 주기 · 칭찬으로 서로 의욕 북돋우기"],
      ["2일차 · M8", "비전 재설정·수료식 — 배운 것 가운데 실천할 일 고르기 · 친구들 앞에서 다짐 밝히기"],
    ],
    // 2026-10-15 사장님 — 청소년 과정·리더십 소통 캠프 문의가 많아 보강. 캠프 상세는 youth-camp.html (문장이 겹치지 않게 따로 썼다)
    extra: `<section class="section alt"><div class="wrap">
      <h2 class="sec-title">이틀을 이렇게 나눕니다</h2>
      <div class="cycle-grid three">
        <div><span>DAY 1 · Leader in YOURSELF</span><strong>첫날은 나 자신</strong><p>자기 자신에게 집중하는 하루입니다. 목표를 정하고, 자기소개로 처음 앞에 서 보고, 그동안 이룬 일을 말로 꺼내 봅니다. M1~M4 네 모듈입니다.</p></div>
        <div><span>DAY 2 · Leader in OTHERS</span><strong>둘째 날은 다른 사람</strong><p>사람들 속의 나를 다루는 하루입니다. 불안을 가라앉히고, 생각을 숨기지 않고 말하고, 친구의 좋은 점을 알아봐 주는 연습이 M5~M8 네 모듈로 이어집니다.</p></div>
        <div><span>COMPLETE</span><strong>수료</strong><p>둘째 날 마지막 모듈에서 실천할 일을 친구들 앞에서 밝히면, 미국 본사 인증 공식 수료증을 받습니다.</p></div>
      </div>
    </div></section>
    ${youthAdmissionHtml()}
    <section class="section alt"><div class="wrap">
      <h2 class="sec-title">왜 청소년 시기에 카네기인가</h2>
      <div class="cycle-grid">
        <div><span>01</span><strong>말하는 힘</strong><p>수행평가·면접·토론처럼 생각을 말로 꺼내야 하는 순간이 점점 늘어납니다. 사람들 앞에서 말하는 경험은 일찍 쌓을수록 편해집니다.</p></div>
        <div><span>02</span><strong>관계의 기술</strong><p>성공과 삶의 85%는 인간관계라는 카네기의 원칙은 교실에서도 같습니다. 먼저 인사하고, 들어 주고, 칭찬하는 법을 배웁니다.</p></div>
        <div><span>03</span><strong>스스로 세운 목표</strong><p>부모가 정해 준 목표가 아니라 자신이 정한 비전이 있을 때 아이는 스스로 움직입니다.</p></div>
        <div><span>04</span><strong>마음 다루기</strong><p>시험·친구 문제로 생기는 걱정과 스트레스를 알아차리고 긍정적인 에너지로 바꾸는 법을 익힙니다.</p></div>
      </div>
    </div></section>
    <section class="section"><div class="wrap">
      <div class="nt-box">
        <p class="nt-kicker">부모님을 위한 안내</p>
        <h2 class="nt-title">배운 것이 <em>학교 어디에서</em> 쓰일까요</h2>
        <p>리더십·소통 캠프 안내에서 모듈마다 수행평가, 모둠 과제, 발표와 토론, 새 학년 친구 관계 가운데 어느 장면에 쓰이는지 보실 수 있습니다.
        학교·학원·기업 단위의 단체 캠프도 열 수 있습니다. 단체 캠프의 일정과 장소는 신청 인원에 따라 정해지므로 상담 때 안내드립니다.</p>
        <div class="nt-actions"><a class="btn btn-gold" href="#consult">상담 신청</a> <a class="nt-more" href="youth-camp.html">학교 장면으로 보기 →</a></div>
      </div>
    </div></section>
    <section class="section alt"><div class="wrap narrow">
      <h2 class="sec-title">부모님이 자주 묻는 질문</h2>
      <div class="faq-list">
        <details class="faq-item"><summary>몇 학년부터 참여할 수 있나요?</summary><div class="faq-a"><p>초등 6학년부터 고등 1학년까지 참여할 수 있습니다. 상담 때 자녀 학년을 알려 주시면 과정이 맞는지 함께 살펴 드립니다.</p></div></details>
        <details class="faq-item"><summary>말수가 적은 아이인데 적응할 수 있을까요?</summary><div class="faq-a"><p>카네기 수업은 잘한 점을 먼저 찾아 주는 칭찬 중심으로 진행됩니다. 짧은 발표부터 차근차근 시작하기 때문에 처음에 수줍어하던 학생도 금세 참여하게 됩니다.</p></div></details>
        <details class="faq-item"><summary>교육비와 일정은 어떻게 알 수 있나요?</summary><div class="faq-a"><p>${youthOpenRows().length
          ? `${youthOpenRows().map((x) => `${youthSeasonLabel(x)} 과정은 ${REGIONS[x.region].name}에서 ${youthDatesLong(x)} ${daysWord(x)} 동안 열리며${x.fee != null ? ` 수강료는 ${feeMan(x.fee)}입니다` : " 수강료는 상담 때 안내드립니다"}.`).join(" ")} 시간과 장소, 정원은 이 페이지의 모집 안내에 있습니다. 다른 지역이나 단체 과정은 모집 상황에 따라 일정·장소·교육비가 정해져, 상담 신청을 남겨 주시면 개별로 안내드립니다.`
          : `청소년 과정은 지역과 모집 상황에 따라 일정·장소·교육비가 정해집니다. 상담 신청을 남겨 주시면 개별로 안내드립니다.`}</p></div></details>
        <details class="faq-item"><summary>수료증이 나오나요?</summary><div class="faq-a"><p>나옵니다. 둘째 날 마지막 모듈의 비전 발표까지 마치면 데일카네기 미국 본사 인증 공식 수료증을 받습니다.</p></div></details>
      </div>
    </div></section>`,
  },
};

function buildCourse(key) {
  const c = COURSES[key];
  const d = DETAIL[key];
  const rows = SCHEDULE.filter((r) => r.course === key);
  const hero = `<section class="hero hero-course">
  <div class="wrap hero-inner">
    <p class="hero-kicker">${c.code} · ${esc(c.eng)}</p>
    <h1>${c.name}</h1>
    <p class="hero-sub">${c.tag}</p>
  </div>
</section>`;

  const ntBox = nextTermBox({ course: key });
  const body = `
${ntBox ? `<section class="section nt-sec"><div class="wrap narrow">${ntBox}</div></section>` : ""}
<section class="section">
  <div class="wrap narrow">
    <p class="lead">${d.intro}</p>
    <div class="fact-row">
      <div><span>기간</span><strong>${c.duration}</strong></div>
      <div><span>대상</span><strong>${c.target}</strong></div>
    </div>${key === "dcc" ? `
    <h2 class="sec-title-sm" style="margin-top:34px">다섯 영역을 훈련합니다</h2>
    <dl class="info-list">
      ${CC.DCC_FIVE.map(([t, p]) => `<div><dt>${t}</dt><dd>${p}</dd></div>`).join("\n      ")}
    </dl>
    <p class="sec-sub" style="margin-top:14px;margin-bottom:0">데일카네기 코스는 한 사람이 달라지면 팀 안에 신뢰가 생기고, 그 신뢰가 일의 성과로 이어진다고 봅니다.</p>` : ""}
  </div>
</section>

${key === "ceo" ? ceoIntroExtra() : ""}

<section class="section alt">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">이런 분께 추천합니다</h2>
      <ul class="check-list">${d.targets.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
    <div>
      <h2 class="sec-title-sm">이 과정을 들으면 이렇게 달라집니다</h2>
      <ul class="check-list gold">${d.goals.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <h2 class="sec-title">커리큘럼</h2>${d.curriculumSub ? `
    <p class="sec-sub">${d.curriculumSub}</p>` : ""}
    <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(c.name)} 커리큘럼 표"><table class="curri"${d.curriculum[0][2] ? ' style="min-width:0"' : ""}>
      <thead><tr><th>구분</th><th>교육 내용</th></tr></thead>
      <tbody>${d.curriculum.map(([w, t, act]) => `<tr><td class="td-week">${w}</td><td>${act ? `<strong>${t}</strong> <span class="dd-note">${act}</span>` : t}</td></tr>`).join("")}</tbody>
    </table></div>
  </div>
</section>

${key === "ceo" ? ceoFourHtml() : ""}

${d.extra}

${key === "ceo" ? endorsementsHtml() : ""}

${key === "ceo" ? alumniTableHtml() : ""}

${rows.length ? `<section class="section">
  <div class="wrap">
    <h2 class="sec-title">${YEAR_LABEL} 개강 일정</h2>
    ${scheduleTable(rows, { label: `${c.name} 개강 일정표` })}
    ${key === "ceo" ? `<p class="sec-sub" style="margin-top:16px">이 외 지역별 상세 안내는 <a href="index.html#regions">지역별 안내</a>에서 확인하세요.</p>` : ""}
  </div>
</section>` : `<section class="section"><div class="wrap"><h2 class="sec-title">개강 일정</h2><p class="sec-sub">현재 모집 중인 기수 일정은 문의 시 안내드립니다.${PREP ? ` ${NEXT_TERM} 과정은 <a href="next-term.html">사전 안내 신청</a>을 받고 있습니다.` : ""}</p></div></section>`}

${key === "ceo" ? admissionHtml() : ""}

${key === "ceo" || key === "dcc" ? faqHtml(key) : ""}

${COMBO_COURSES.includes(key) ? `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title-sm">지역별 ${c.name} 안내</h2>
    <div class="chip-grid">
      ${Object.keys(REGIONS).map((s) => `<a class="chip" href="${comboFile(s, key)}">${REGIONS[s].name}</a>`).join("\n")}
    </div>
  </div>
</section>` : ""}

${key === "ceo" || key === "dcc" ? `${galleryHtml(4)}
<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title-sm">수강생 수료 후기</h2>
    <div class="quote-grid">
      ${REVIEWS.slice(0, 2).map((rv) => `<blockquote>"${rv.excerpt}"<cite>— ${rv.author}</cite></blockquote>`).join("\n")}
    </div>
    <p style="margin-top:18px"><a class="btn btn-green" href="reviews.html">수강 후기 전체 보기 →</a></p>
  </div>
</section>` : ""}

${consultSection({ course: key })}`;

  return page({
    file: `${c.slug}.html`,
    // 청소년 과정은 이름이 길어 tag 를 붙이면 40자를 넘는다(42자) — 대상·기간으로 짧게 (2026-11-17 검토)
    title: key === "youth" ? `${c.name} | ${youthOpenRows().length ? `${youthSeasonLabel(youthOpenRows()[0])} 초6~고1` : "초6~고1 방학"} 2일 16시간` : `${c.name} | ${c.tag}`,
    // 청소년 과정 설명문은 따로 쓴다 — 검색어를 앞에, 사실을 명사로 끊어서(2026-10-02 규칙). 캠프 페이지(youth-camp.html) 설명문과 겹치지 않게 커리큘럼 쪽 사실을 적는다
    desc: key === "youth"
      ? (youthOpenRows().length
        ? `${c.name}, 초6~고1 방학 2일 16시간 8개 모듈, ${youthOpenRows().map((x) => `${youthSeasonLabel(x)} ${REGIONS[x.region].name} ${x.open} 개강`).join("·")}, 커리큘럼과 모집 안내, 상담 신청.`
        : `${c.name}, 초6~고1 방학 2일 16시간 8개 모듈, 커리큘럼과 참가 대상, 일정은 상담 시 안내.`)
      : `${c.short} — ${c.duration}. ${YEAR_LABEL} 개강 일정과 커리큘럼, 참가 대상 안내.`,
    hero,
    body,
    jsonld: (() => {
      const courseLd = {
        "@context": "https://schema.org",
        "@type": "Course",
        name: c.name,
        description: c.short,
        provider: { "@type": "Organization", name: "데일카네기코리아", telephone: BRANCH.hq.tel },
        ...(key === "youth" && youthOpenRows().length ? { hasCourseInstance: youthOpenRows().map(youthInstanceLd) } : {}),
      };
      return key === "ceo" || key === "dcc" ? [courseLd, faqJsonld(key)] : courseLd;
    })(),
  });
}

// ------------------------------------------------------------
// 지역 페이지
// ------------------------------------------------------------
// 지역 모집 과정 카드 (CEO 우선, 이어서 DCC, 나머지)
const COURSE_ORDER = ["ceo", "dcc", "dcs", "lac", "ltm", "dylp", "hip", "youth", "tla"];
function regionOffersHtml(slug, allRows) {
  const r = REGIONS[slug];
  const rows = allRows.filter(isActive);
  const past = allRows.filter((x) => !isActive(x));
  if (!rows.length) {
    const pastText = past.length
      ? `이미 개강한 기수: ${past.map((x) => `${x.name}${x.gi ? " " + x.gi + "기" : ""}(${openLabel(x)} 개강)`).join(", ")}. `
      : "";
    return `<section class="section" id="offers">
  <div class="wrap narrow">
    <h2 class="sec-title">${r.name} ${allRows.every(inBaseYear) ? YEAR_LABEL + " " : ""}모집 중인 과정</h2>
    <p class="sec-sub">현재 ${r.name} 지역에서 접수 중인 기수가 없습니다. ${pastText}${past.length ? (past.some((x) => !inBaseYear(x) || x.course === "youth") ? "다음 기수 일정은 모집 상황에 따라 정해지며, 개설 소식은" : `다음 기수는 ${NEXT_TERM}에 예정되어 있으며, 개설 소식은`) : "다음 기수 개설 소식은"} 하단 상담 신청을 남겨 주시면 가장 먼저 안내드립니다.
    아래 과정별 안내에서 ${r.name} 과정 소개와 전국 개강 일정을 확인하실 수 있습니다.</p>
  </div>
</section>`;
  }
  const sorted = rows.slice().sort((a, b) => COURSE_ORDER.indexOf(a.course) - COURSE_ORDER.indexOf(b.course) || byOpen(a, b));
  let ceoSeen = false;
  const cards = sorted.map((x) => {
    const c = COURSES[x.course] || { code: x.course.toUpperCase(), name: x.name, slug: x.course };
    const isMainCeo = x.course === "ceo" && !x.variant && !ceoSeen;
    if (isMainCeo) ceoSeen = true;
    const href = isMainCeo ? "#ceo-info" : x.course === "ceo" ? "ceo.html" : COMBO_COURSES.includes(x.course) ? comboFile(slug, x.course) : `${c.slug}.html`;
    const title = x.variant ? `${c.name} · ${x.variant}` : c.name;
    const badge = x.course === "ceo" ? "경영자 과정" : x.course === "dcc" ? "모든 성인 대상" : "";
    const st = schedStatus(x);
    // data-open: 접속 시점에 개강일이 지났으면 하단 스크립트가 '마감 임박'을 '개강 완료'로 바꾼다
    const openIso = isoDay(schedDate(x.open));
    const liveAttr = openIso ? ` data-open="${openIso}" data-close="${isoDay(closeDate(x))}"` : "";
    return `<a class="offer-card${x.course === "ceo" ? " primary" : ""}" href="${href}" data-course="${x.course}"${liveAttr}>
      <div class="offer-head"><span class="course-code">${c.code}</span>${badge ? `<span class="offer-badge">${badge}</span>` : ""}${st.key === "soon" ? `<span class="offer-badge st-live soon">${st.label}</span>` : st.key === "tba" ? `<span class="offer-badge tba">개강 ${x.open}</span>` : ""}</div>
      <h3>${title} ${x.gi ? `<span class="gi">${x.gi}기</span>` : ""}</h3>
      <dl class="offer-meta">
        <div><dt>일정</dt><dd>${periodText(x)}</dd></div>
        <div><dt>요일</dt><dd>${x.day ? (isDayCourse(x) ? "" : "매주 ") + x.day + (x.time ? " " + x.time : "") : "문의 시 안내"}</dd></div>
        <div><dt>수강료</dt><dd>${feeOf(x)}</dd></div>
      </dl>
      <span class="course-more">${isMainCeo ? "모집 안내 보기" : "과정 안내 보기"} →</span>
    </a>`;
  }).join("\n");
  const kinds = [...new Set(sorted.map((x) => x.course))].length;
  // 청소년 과정이 섞인 지역(서울)도 접속 시점 문장에 '다음 기수 NEXT_TERM'을 쓰지 않는다 — 다음 방학 일정은 받은 적이 없다 (2026-12-09 검토)
  const nextTbd = allRows.some((x) => !inBaseYear(x) || x.course === "youth");
  // 다른 해에 열리는 기수(2027.01.12 서울 CEO 104기)가 섞이면 '2026 하반기'를 붙이지 않는다 (11-10 점검 A1-1)
  return `<section class="section" id="offers">
  <div class="wrap">
    <h2 class="sec-title">${r.name} ${rows.every(inBaseYear) ? YEAR_LABEL + " " : ""}모집 중인 과정</h2>
    <p class="sec-sub" data-live-offers="${r.name}"${nextTbd ? ' data-next-tbd="1"' : ""}>${kinds > 1 ? `${r.name}에서는 ${kinds}개 과정 ${sorted.length}개 기수가 접수 중입니다. 카드를 누르면 과정별 안내로 이동합니다.` : `${r.name}에서 현재 접수 중인 기수입니다. 접수는 교육 시작 일주일 전까지이며 조기 마감될 수 있습니다.`}</p>
    <div class="offer-grid">${cards}</div>
  </div>
</section>`;
}

// DCC 개강이 없는 지역: 데일카네기 코스 소개 + 전국 DCC 일정
function dccIntroHtml(slug) {
  const r = REGIONS[slug];
  const b = BRANCH[r.branch];
  const dccRows = SCHEDULE.filter((x) => x.course === "dcc" && isActive(x));
  return `<section class="section alt" id="dcc-intro">
  <div class="wrap narrow">
    <p class="hero-kicker" style="color:var(--gold)">DCC · The Dale Carnegie Course</p>
    <h2 class="sec-title">경영자가 아니어도 참여할 수 있는 데일카네기 코스</h2>
    <p>최고경영자 코스가 경영자와 임원을 위한 과정이라면, 데일카네기 코스(DCC)는 직급과 업종에 관계없이 모든 성인이 참여하는 데일카네기의 원조 프로그램입니다.
    1912년 이래 전 세계 900만 명이 거친 이 과정은 매주 3.5시간, 8주 동안 자신감·인간관계·커뮤니케이션·스트레스 관리·리더십을 실습으로 훈련합니다.
    임직원·가족의 참여나 기업 단위 교육을 고민하시는 ${r.name} 경영자분들께 함께 안내드리는 과정입니다.</p>
    <ul class="check-list" style="margin-top:14px">
      <li>대상: 성과 향상과 리더십 역량 증진을 원하는 모든 성인</li>
      <li>구성: 주 1회(3.5시간) × 8주 — 매주 도전 과제를 수행하며 변화를 체감하는 실습형 과정</li>
      <li>${r.name} 개설: ${dccRows.length ? "현재 공개과정 일정은 아래 지역에서 운영 중이며" : "지금 접수 중인 데일카네기 코스 공개과정 기수는 없으며"}, 기업·단체 단위 ${r.name} 맞춤 개설${b.tbd ? "" : `(${b.label} 관할)`}은 하단 상담 신청이나 전화 상담으로 문의하실 수 있습니다</li>
    </ul>
    ${dccRows.length ? `<h3 class="sec-title-sm" style="margin-top:26px">현재 접수 중인 데일카네기 코스 일정</h3>${scheduleTable(dccRows, { label: "데일카네기 코스 개강 일정표" })}` : ""}
    <p class="sec-sub" style="margin-top:14px"><a href="${comboFile(slug, "dcc")}">${r.name} 데일카네기 코스 안내 →</a> · <a href="dcc.html">DCC 과정 상세(커리큘럼·기대 효과) →</a></p>
  </div>
</section>`;
}

function buildRegion(slug) {
  const r = REGIONS[slug];
  const b = BRANCH[r.branch];
  const rows = SCHEDULE.filter((s) => s.region === slug);
  // 대표 CEO 기수: 정규 CEO 과정(변형 과정 제외) 중 접수 중인 것 우선, 없으면 가장 늦게 개강한 기수(개강 완료 표기).
  //   예전에는 없으면 목록의 첫 기수라, 정규 CEO 기수가 둘인 서울은 104기가 개강(2027.01.12)한 뒤 이미 끝난 103기가 대표로 돌아갔다
  //   (2026-11-17 — 날짜만 바꾼 사본 빌드로 확인. 제목·설명문·CEO 안내 칸이 103기 기준이 됐다).
  //   접수 중인 기수가 없을 때는 모두 개강일이 있는 기수다(일정 미정은 접수 중으로 센다) — 그래도 개강일을 못 읽는 줄은 맨 뒤로 보낸다
  const ceoRows = rows.filter((s) => s.course === "ceo" && !s.variant);
  const mainCeo = ceoRows.find(isActive) || ceoRows.slice().sort((a, b) => (schedDate(b.open) ?? -Infinity) - (schedDate(a.open) ?? -Infinity))[0];
  const mainCeoPast = !!mainCeo && !isActive(mainCeo);
  // 이 지역 최고경영자 코스의 기간 — 전북은 16주다(2026-12-09 본사 목록). 기수가 없는 지역은 기본 12주
  const ceoWeeks = (mainCeo && /^\d+주$/.test(mainCeo.weeks || "") && mainCeo.weeks) || "12주";
  // 대표 기수가 YEAR_LABEL(2026 하반기) 묶음 밖의 기수인가 — 지금은 서울 104기(2027.01.12)뿐이고 그 기수가 NEXT_TERM 기수다.
  //   그런 기수는 제목에 그 기수의 학기 이름을 쓰고, 개강 뒤 안내에서 '다음 기수는 NEXT_TERM 에 예정'이라고 하지 않는다 —
  //   묶음 밖 기수의 그다음 일정은 아직 모른다(일정을 지어 쓰지 않는다). 사전 안내(next-term) 링크 대신 상담 신청으로 잇는다
  const mainCeoOther = !!mainCeo && !inBaseYear(mainCeo);
  const mainCeoTerm = !mainCeoOther ? YEAR_LABEL : NEXT_TERM.startsWith(String(openYear(mainCeo))) ? NEXT_TERM.replace("년", "") : `${openYear(mainCeo)}년`;
  const nextCeoLine = mainCeoOther
    ? `${r.name} 다음 기수 일정은 모집 상황에 따라 정해지며 상담 시 안내드립니다. <a href="#consult">상담 신청 →</a>`
    : `${r.name} 다음 기수는 <strong>${NEXT_TERM}</strong>에 예정되어 있으며, 일정은 모집 상황에 따라 바뀔 수 있어 상담 시 안내드립니다. <a href="next-term.html">사전 안내 보기 →</a>`;
  const nextCeoDesc = mainCeoOther ? "다음 기수 일정은 상담 시 안내" : `다음 기수 ${NEXT_TERM} 예정·사전 안내`;
  // 수료일까지 지난 기수(done)에는 '현재 진행 중'이라 쓰지 않는다 (11-10 점검 A1-4). 접속 시점에 수료일이 지나면 하단 스크립트가 data-done 문장으로 바꾼다
  const mainCeoDone = !!mainCeo && schedStatus(mainCeo).key === "done";
  const PN_RUN = "현재 진행 중인 기수로 신규 접수는 마감되었습니다.";
  const PN_DONE = "이미 교육을 마친 기수로 신규 접수는 마감되었습니다.";

  const courseKinds = [...new Set(rows.map((s) => s.course))];
  const multi = courseKinds.length > 1;
  // '모집' 숫자와 부제는 지금 접수 중인 과정만 센다 (2026-10-22 점검 — 개강·종료한 과정까지 세어 대구·서울이 '4개 과정 모집'으로 나왔다).
  //   빌드 때 정해지는 글이라 개강일이 지나면 다시 빌드할 것
  const activeKinds = [...new Set(rows.filter(isActive).map((s) => s.course))];
  const kindName = (k) => (k === "ceo" ? `최고경영자 코스${mainCeo && mainCeo.gi && !mainCeoPast ? " " + mainCeo.gi + "기" : ""}` : COURSES[k] ? COURSES[k].name : k.toUpperCase());
  const heroTitle = mainCeo && !multi
    ? `${r.name} 데일카네기 <br>최고경영자 코스${mainCeo.gi ? ` <span class="gi">${mainCeo.gi}기</span>` : ""}`
    : multi
      ? `${r.name} 데일카네기 <br>${(rows.some(isActive) ? rows.filter(isActive) : rows).every(inBaseYear) ? YEAR_LABEL + " " : ""}공개과정 <span class="gi">${activeKinds.length ? `${activeKinds.length}개 과정 모집` : "과정 안내"}</span>`
      : `${r.name} 데일카네기 과정 안내`;
  const heroSub = multi
    ? (activeKinds.length ? activeKinds : courseKinds).map(kindName).join(" · ")
    : "관계 증진 · 협력 창출 · 리더십 발휘";
  const hasDcc = courseKinds.includes("dcc");

  const hero = `<section class="hero hero-region">
  <div class="wrap hero-inner">
    <p class="hero-kicker">Since 1992 · ${r.name} 개설 과정 안내</p>
    <h1>${heroTitle}</h1>
    <p class="hero-sub">${heroSub}</p>
  </div>
</section>`;

  // 개강 완료 안내 — 이미 개강했으면 그대로 보이고, 개강 전이면 글을 넣지 않고 개강일부터 접속 시점에 끼워 넣는다(fromOpenDay)
  const ceoOpenIso = mainCeo ? isoDay(schedDate(mainCeo.open)) : "";
  const pastNotice = (attr) => `<p class="past-notice"${attr}><strong>${mainCeo.gi ? mainCeo.gi + "기는 " : ""}${openLabel(mainCeo)} 개강 완료</strong> — <span class="pn-state" data-done="${PN_DONE}">${mainCeoDone ? PN_DONE : PN_RUN}</span> ${nextCeoLine}</p>`;
  const infoRows = mainCeo
    ? `<section class="section alt" id="ceo-info"${ceoOpenIso ? ` data-open="${ceoOpenIso}" data-close="${isoDay(closeDate(mainCeo))}"` : ""}>
  <div class="wrap narrow">
    <h2 class="sec-title">${r.name} 최고경영자 코스 ${mainCeo.gi ? mainCeo.gi + "기" : ""} <span class="live-recruit">${mainCeoPast ? "안내" : "모집 안내"}</span></h2>
    ${mainCeoPast ? pastNotice("") : ceoOpenIso ? fromOpenDay(ceoOpenIso, pastNotice(" hidden")) : ""}
    <dl class="info-list">
      <div><dt>지원 대상</dt><dd>국내외 공·사기업 CEO / 기업 및 기관의 임원, 정부 및 주요기관의 공무원·기관장·단체장, 전문직 및 사회 각 분야의 오피니언 리더</dd></div>
      <div><dt>교육 장소</dt><dd>${r.venue}</dd></div>
      <div><dt>교육 일정</dt><dd>${openYear(mainCeo)}년 ${mainCeo.open} 개강${hasOpenDate(mainCeo) ? "" : " 예정"}${mainCeo.day ? ` · 매주 ${mainCeo.day}요일` : " · 요일은 상담 시 안내"}${mainCeo.time ? " " + mainCeo.time : ""} (${mainCeo.weeks} 과정)</dd></div>
      <div><dt>교 육 비</dt><dd>${feeOf(mainCeo)}${mainCeo.fee != null ? " (1인)" : ""}${mainCeo.includes ? `<br><span class="dd-note">포함: ${mainCeo.includes}</span>` : ""}</dd></div>
      <div><dt>접수 기간</dt><dd>교육 시작일 일주일 전까지 &nbsp;※ 조기 마감될 수 있습니다</dd></div>
      <div><dt>모집 절차</dt><dd>수강신청 → 서류심사 → 결과 개별안내 → 수강료 납부 → 등록완료 (약 1주일 소요)</dd></div>
      <div><dt>문의·접수</dt><dd><a href="#consult">상담 신청 남기기 →</a></dd></div>
    </dl>
  </div>
</section>`
    : "";

  const body = `
${regionOffersHtml(slug, rows)}

${infoRows}

${rows.length > 1 ? `<section class="section">
  <div class="wrap">
    <h2 class="sec-title-sm">${r.name} ${YEAR_LABEL} 개설 과정 한눈에 보기</h2>
    ${scheduleTable(rows.map((x) => ({ ...x })), { linkRegion: false, label: `${r.name} 개강 일정표` })}
  </div>
</section>`
    : ""}

<section class="section${rows.length > 1 ? " alt" : ""}">
  <div class="wrap">
    <h2 class="sec-title-sm">${r.name} 과정별 안내</h2>
    <div class="chip-grid">
      ${COMBO_COURSES.map((k) => `<a class="chip" href="${comboFile(slug, k)}">${r.name} ${COURSES[k].name}</a>`).join("\n")}
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap narrow">
    <h2 class="sec-title">${r.name} CEO 모임 · 경영자 네트워킹을 찾고 계신가요</h2>
    <p>대표의 고민은 회사 안에서 나누기 어렵습니다. 그래서 ${BRANCH[r.branch].tbd ? "최고경영자 코스를 교육이자 경영자 모임으로 찾는 분들이 많습니다." : `${r.name}의 많은 경영자들이 최고경영자 코스를 교육이자 동시에 검증된 경영자 모임으로 선택합니다.`}
    매주 저녁, 같은 지역에서 사업을 이끄는 CEO·임원·전문직 동기들과 ${ceoWeeks}를 함께 통과하며 쌓인 신뢰는 명함 교환식 모임과는 밀도가 다릅니다.</p>
    <ul class="check-list" style="margin-top:14px">${BRANCH[r.branch].tbd ? "" : `
      <li>${r.name} 지역 기수 동기 모임 — 수료 후에도 계속되는 정기 교류</li>`}
      <li>한국카네기클럽 정회원 — 전국 30,000명 경영자 동문 네트워크</li>
      <li>조찬포럼 · 트레킹 · 골프 · 세미나 등 문화활동</li>
    </ul>
    ${alumniRegionHtml(slug)}
    <p class="sec-sub" style="margin-top:16px">관련 글: <a href="guide-ceo-network.html">CEO에게 좋은 모임이 필요한 진짜 이유</a> · <a href="ceo.html#alumni">전국 지역별 동문 활동 보기</a></p>
  </div>
</section>

${hasDcc ? "" : dccIntroHtml(slug)}

${why5Html()}

${regionChangesHtml(r, ceoWeeks)}

<section class="section alt">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">${ceoWeeks}, 이렇게 진행됩니다</h2>
      <ul class="check-list">
        <li>계층별·업종별 전문가들과 유대 관계를 형성하고 혁신적인 목표를 설정합니다.</li>
        <li>인간관계를 증진시키는 검증된 프로세스를 학습합니다.</li>
        <li>스트레스에 영향을 받기 전에 스트레스를 관리합니다.</li>
        <li>논리성·명확성·정확성을 갖춘 커뮤니케이션 능력을 함양합니다.</li>
        <li>윈-윈(Win-Win) 관계를 형성하고 타인의 태도와 행동에 긍정적인 영향을 미칩니다.</li>
      </ul>
    </div>
    <div>
      <h2 class="sec-title-sm">수료 후에도 계속되는 인연</h2>
      <ul class="check-list gold">
        <li>美 데일카네기 본사 공인 수료증 (전 세계 90개국 동일 인정)</li>
        <li>한국카네기클럽 정회원 — 전국 30,000명 동문 네트워크</li>
        <li>조찬포럼·트레킹·골프·세미나 등 문화활동 참여</li>
        <li>차기 과정 코치 활동 기회 &amp; 코치 수료증</li>
      </ul>
    </div>
  </div>
</section>

${slug === "gwangju-hanam" ? hanamRecoHtml() : ""}

${regionFaqHtml(r, ceoWeeks)}

${consultSection({ region: slug })}`;

  const titleGi = mainCeo && mainCeo.gi ? ` ${mainCeo.gi}기` : "";
  return page({
    file: `${slug}.html`,
    // 개설 기수가 없는 지역(천안·아산·세종·청주·전북·포항·목포·여수)은 모집 안내로 쓰지 않는다 (11-10 점검 A2-7)
    title: !mainCeo ? `${r.name} 데일카네기 최고경영자 코스 | 과정 안내·개설 문의` : `${r.name} 데일카네기 최고경영자 코스${titleGi} | ${mainCeoTerm} ${mainCeoPast ? "과정 안내" : "모집 안내"}`,
    desc: !mainCeo ? `${r.name} 데일카네기 최고경영자 코스 안내. 현재 접수 중인 기수 없음, 개설 문의는 온라인 상담 신청. ${r.venue}` : `${r.name} 데일카네기 최고경영자 코스${titleGi} ${mainCeoPast ? "안내" : "모집"}. ${mainCeo ? `${openYear(mainCeo)}년 ${mainCeo.open} 개강${hasOpenDate(mainCeo) ? "" : " 예정"}${mainCeoPast ? `(${mainCeoDone ? "교육 종료" : "진행 중"}, ${nextCeoDesc})` : ""},${mainCeo.day ? ` 매주 ${mainCeo.day}요일` : ""} ${mainCeo.weeks} 과정, 교육비 ${feeOf(mainCeo)}.` : ""} ${r.venue} · 온라인 상담 신청 접수 중`,
    hero,
    body,
    jsonld: mainCeo
      ? {
          "@context": "https://schema.org",
          "@type": "Course",
          name: `${r.name} 데일카네기 최고경영자 코스${titleGi}`,
          description: `관계 증진·협력 창출·리더십 발휘 — ${r.name}에서 열리는 데일카네기 최고경영자 코스`,
          provider: { "@type": "Organization", name: /^데일카네기코리아/.test(b.label) ? b.label : "데일카네기코리아 " + b.label },
        }
      : null,
  });
}

// ------------------------------------------------------------
// 수강 후기 페이지
// ------------------------------------------------------------
function buildReviews() {
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">Graduates' Stories</p>
    <h1>수강생들이 남긴 <br>데일카네기 수료 후기</h1>
    <p class="hero-sub">12주가 끝난 뒤, 수강생들의 삶은 어떻게 달라졌을까요. 수료생들이 남긴 글을 간추려 옮겼습니다.</p>
  </div>
</section>`;

  const articles = REVIEWS.map(
    (rv) => `<article class="review">
      <h2>${rv.title}</h2>
      <p class="review-author">${rv.author}</p>
      <p><strong>${rv.excerpt}</strong></p>
      ${rv.paras.map((p) => `<p>${p}</p>`).join("\n")}
    </article>`
  ).join("\n");

  const body = `
<section class="section">
  <div class="wrap narrow review-list">
    ${articles}
  </div>
</section>

${galleryHtml(6, "교육 현장 스케치")}

${consultSection()}`;

  return page({
    file: "reviews.html",
    title: "데일카네기 수강 후기 | 최고경영자 코스 · 데일카네기 코스 수료생 이야기",
    desc: "데일카네기 최고경영자 코스와 데일카네기 코스를 수료한 수강생들의 후기를 간추린 모음. 12주 과정에서 얻은 자신감·열정·인간관계의 변화를 확인하세요.",
    hero,
    body,
  });
}

// ------------------------------------------------------------
// 리더십 칼럼 (guide.html 목차 + 개별 글)
// ------------------------------------------------------------
function guideCard(g) {
  return `<a class="guide-card" href="${g.slug}.html">
    <h3>${g.title}</h3>
    <p>${g.desc}</p>
    <span class="guide-more">읽어보기 →</span>
  </a>`;
}

function buildGuideIndex() {
  const refs = GUIDES_REF;
  const cols = GUIDES_COL;
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">Leadership Column</p>
    <h1>리더십 칼럼</h1>
    <p class="hero-sub">데일 카네기의 원칙과, 리더들이 현장에서 마주하는 고민에 대한 글들입니다.</p>
  </div>
</section>`;
  const body = `
<section class="section">
  <div class="wrap">
    <h2 class="sec-title">데일 카네기의 원칙</h2>
    <div class="guide-grid">${refs.map(guideCard).join("\n")}</div>
  </div>
</section>
<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">리더의 고민에 답하다</h2>
    <p class="sec-sub">발표 불안부터 위임, 동기부여, CEO 네트워킹까지 — 과정별 전문 칼럼입니다.</p>
    <div class="guide-grid">${cols.map(guideCard).join("\n")}</div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <h2 class="sec-title">교육을 했는데 왜 달라지지 않을까</h2>
    <p class="sec-sub">팀장 교육, 피드백 교육, 성과관리 교육을 하고도 조직이 그대로인 이유를 다룬 글입니다. 기업교육 담당자와 경영자를 위해 썼습니다.</p>
    <div class="guide-grid">${GUIDES_INHOUSE.map(guideCard).join("\n")}</div>
    <p style="margin-top:22px"><a class="btn btn-green" href="corporate.html">기업 맞춤 교육 안내 →</a></p>
  </div>
</section>
${consultSection()}`;
  return page({
    file: "guide.html",
    title: "리더십 칼럼 | 카네기 인간관계론·리더십·스피치·동기부여",
    desc: "카네기 인간관계론 30원칙, 데일 카네기 명언, 발표 불안 극복, 신임 팀장 가이드, 직원 동기부여, CEO 네트워킹 등 리더를 위한 칼럼 모음.",
    hero,
    body,
  });
}

function buildGuideArticle(g) {
  const c = COURSES[g.course];
  const others = GUIDES.filter((x) => x.slug !== g.slug && x.course === g.course).slice(0, 2);
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">리더십 칼럼</p>
    <h1>${g.title}</h1>
  </div>
</section>`;
  const body = `
<section class="section">
  <div class="wrap narrow guide-body">
    ${g.body}
    <div class="guide-cta">
      <span>이 주제를 훈련으로 바꾸고 싶다면</span>
      <a class="btn btn-green" href="${c.slug}.html">${c.name} 알아보기 →</a>
    </div>
    ${others.length ? `<p class="sec-sub" style="margin-top:26px">함께 읽으면 좋은 글:
      ${others.map((o) => `<a href="${o.slug}.html">${o.title}</a>`).join(" · ")} · <a href="guide.html">칼럼 전체 보기</a></p>` : `<p class="sec-sub" style="margin-top:26px"><a href="guide.html">칼럼 전체 보기 →</a></p>`}
  </div>
</section>
${consultSection({ course: g.course })}`;
  return page({
    file: `${g.slug}.html`,
    title: g.metaTitle,
    desc: g.desc,
    hero,
    body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: g.desc,
      datePublished: g.date,
      author: { "@type": "Organization", name: "카네기코스" },
    },
  });
}

// ------------------------------------------------------------
// 지역 × 과정 조합 페이지 (SEO 확장)
// ------------------------------------------------------------
const COMBO_COURSES = ["dcc", "dcs", "lac", "ltm", "dylp", "hip", "youth"];
// 과정별 검색 키워드 보조 문구 (title/desc용)
const COMBO_KW = {
  dcc: "성인 리더십 · 자신감 · 커뮤니케이션 교육",
  dcs: "세일즈 교육 · 영업 역량 강화 과정",
  lac: "리더십 교육 · 팀장 리더십 과정",
  ltm: "매니저 리더십 · 중간관리자 교육",
  dylp: "신임리더 · 예비 관리자 교육",
  hip: "프레젠테이션 교육 · 스피치 과정",
  youth: "청소년 리더십 캠프 · 인성 교육",
};

function comboFile(regionSlug, courseKey) {
  return `${regionSlug}-${courseKey}.html`;
}

function buildCombo(regionSlug, courseKey) {
  const r = REGIONS[regionSlug];
  const c = COURSES[courseKey];
  const d = DETAIL[courseKey];
  const localRows = SCHEDULE.filter((s) => s.region === regionSlug && s.course === courseKey);
  const allRows = SCHEDULE.filter((s) => s.course === courseKey);

  const hero = `<section class="hero hero-course">
  <div class="wrap hero-inner">
    <p class="hero-kicker">${r.name} · ${c.code} · ${esc(c.eng)}</p>
    <h1>${r.name} ${c.name}</h1>
    <p class="hero-sub">${c.tag}</p>
  </div>
</section>`;

  const scheduleBlock = localRows.length
    ? `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">${r.name} ${YEAR_LABEL} 개강 일정</h2>
    ${scheduleTable(localRows, { linkRegion: false, label: `${r.name} ${c.name} 개강 일정표` })}
    <p class="sec-sub" style="margin-top:14px">교육 장소: ${r.venue}</p>
  </div>
</section>`
    : `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">${r.name} 개강 일정</h2>
    <p class="sec-sub">${r.name} 지역의 ${c.name} 개강 일정은 준비 중입니다. 아래 전국 일정을 참고하시거나,
    하단 상담 신청을 남겨 주시면 ${r.name} 인근 개설 소식과 참여 가능한 가까운 일정을 안내드립니다.
    기업·단체 대상 지역 맞춤 개설 문의도 가능합니다.${PREP && courseKey !== "youth" ? ` ${NEXT_TERM} 과정은 <a href="next-term.html">사전 안내 신청</a>을 받고 있습니다.` : ""}</p>
    ${allRows.length ? scheduleTable(allRows, { label: `${c.name} 전국 개강 일정표` }) : ""}
    ${courseKey === "youth" && youthOpenRows().length ? `<p class="sec-sub" style="margin-top:14px">수업 시간과 정원, 식사, 수료증 같은 모집 요강은 <a href="youth.html#admission">${c.name} 모집 안내</a>에서 보실 수 있습니다.</p>` : ""}
  </div>
</section>`;

  const otherCourses = COMBO_COURSES.filter((k) => k !== courseKey)
    .map((k) => `<a class="chip" href="${comboFile(regionSlug, k)}">${r.name} ${COURSES[k].name}</a>`)
    .join("\n");
  const otherRegions = Object.keys(REGIONS)
    .filter((s) => s !== regionSlug)
    .map((s) => `<a class="chip" href="${comboFile(s, courseKey)}">${REGIONS[s].name}</a>`)
    .join("\n");

  const body = `
<section class="section">
  <div class="wrap narrow">
    <p class="lead">${r.name}에서 ${josa(c.name, "을", "를")} 찾고 계신가요? ${d.intro}</p>
    <div class="fact-row">
      <div><span>기간</span><strong>${c.duration}</strong></div>
      <div><span>대상</span><strong>${c.target}</strong></div>
    </div>
  </div>
</section>

${scheduleBlock}
${courseKey === "youth" ? youthAdmissionHtml({ region: regionSlug }) : ""}

<section class="section">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">이런 분께 추천합니다</h2>
      <ul class="check-list">${d.targets.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
    <div>
      <h2 class="sec-title-sm">이 과정을 들으면 이렇게 달라집니다</h2>
      <ul class="check-list gold">${d.goals.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">커리큘럼</h2>
    <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(c.name)} 커리큘럼 표"><table class="curri">
      <thead><tr><th>구분</th><th>교육 내용</th></tr></thead>
      <tbody>${d.curriculum.map(([w, t]) => `<tr><td class="td-week">${w}</td><td>${t}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="sec-sub" style="margin-top:14px">과정 전체 안내는 <a href="${c.slug}.html">${c.name} 상세 페이지</a>에서 확인하세요.${courseKey === "youth" ? ` 방학 집중 캠프는 <a href="youth-camp.html">청소년 리더십·소통 캠프</a>에서 안내합니다.` : ""}</p>
  </div>
</section>

${why5Html()}

<section class="section">
  <div class="wrap">
    <h2 class="sec-title-sm">${r.name}의 다른 과정</h2>
    <div class="chip-grid" style="margin-bottom:34px">${otherCourses}
      <a class="chip" href="${regionSlug}.html">${r.name} 최고경영자 코스</a></div>
    <h2 class="sec-title-sm">다른 지역의 ${c.name}</h2>
    <div class="chip-grid">${otherRegions}</div>
  </div>
</section>

${consultSection({ course: courseKey, region: regionSlug })}`;

  return page({
    file: comboFile(regionSlug, courseKey),
    // 청소년 과정은 이름이 길어 지역 이름을 두 번 쓰면 40자를 넘는다 — 뒤쪽은 지역 없이 (2026-11-17 검토)
    title: courseKey === "youth" ? `${r.name} ${c.name} | 청소년 리더십 캠프` : `${r.name} ${c.name} | ${r.name} ${COMBO_KW[courseKey]}`,
    // 과정 소개 문구(c.short)는 길어서 검색 결과에서 잘렸다 — 기간과 볼 수 있는 것만 짧게 (2026-10-02)
    // 청소년 과정은 따로 쓴다 — '과정, 2일 집중 과정' 되풀이·괄호 나열·'2026 하반기'(겨울방학 과정인데) 를 피하고,
    //   그 지역에 접수 중인 기수가 있으면 날짜·수강료를, 다른 지역에만 있으면 그 지역 일정을 적는다(개강 뒤 재빌드에서 빠진다)
    desc: courseKey === "youth"
      ? (() => {
        const mine = youthOpenRows().filter((x) => x.region === regionSlug), other = youthOpenRows().filter((x) => x.region !== regionSlug);
        if (mine.length) return `${r.name} ${c.name}, 초6~고1 ${youthSeason(mine[0])} ${mine[0].open}~${mine[0].close} 2일 16시간${mine[0].fee != null ? `, 수강료 ${feeMan(mine[0].fee)}` : ""}, 커리큘럼과 상담 신청.`;
        return `${r.name} ${c.name}, 초6~고1 방학 2일 16시간, ${r.name} 개설 문의${other.length ? `와 ${REGIONS[other[0].region].name} ${other[0].open} 일정` : ""}, 커리큘럼, 상담 신청.`;
      })()
      : `${r.name} ${c.name}, ${c.duration}. ${localRows.length ? `${YEAR_LABEL} ${r.name} 개강 일정과 수강료,` : `${r.name} 개설 일정과`} 커리큘럼, 온라인 상담 신청.`,
    hero,
    body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "Course",
      name: `${r.name} ${c.name}`,
      description: `${r.name} ${COMBO_KW[courseKey]} — ${c.short}`,
      provider: { "@type": "Organization", name: "데일카네기 공개과정" },
    },
  });
}

// ------------------------------------------------------------
// CSS
// ------------------------------------------------------------
const CSS = `/* 데일카네기 공개과정 — 생성 파일 (build.js 실행으로 재생성) */
/* 개강 지난 과정·캠프 안내 상자 (2026-10-15) */
.nt-sec{padding-bottom:0}
.nt-box{background:#fffaf0;border:1.5px solid var(--gold);border-radius:16px;padding:24px 26px;margin:0 0 24px}
.nt-box.compact{padding:18px 22px}
.nt-kicker{font-size:13px;font-weight:800;color:var(--gold);letter-spacing:.04em;margin-bottom:6px}
.nt-title{font-size:21px;line-height:1.4;margin-bottom:10px;color:var(--green-dark)}
.nt-box.compact .nt-title{font-size:18px}
.nt-title em{font-style:normal;color:var(--green)}
.nt-box p{font-size:15px;color:#33403a;text-align:left}
.nt-open{margin-top:10px;font-size:14px!important}
.nt-open b{color:var(--green);margin-right:6px}
.nt-open a{text-decoration:underline}
.nt-actions{margin-top:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px}
.nt-more{font-weight:700;text-decoration:underline}
@media(max-width:560px){.nt-box{padding:20px 18px}.nt-title{font-size:18px}}

:root{
  --green:#0c3b2e; --green-2:#0f4a3a; --green-dark:#08281f;
  --gold:#c6a15b; --gold-soft:#e7d3a9; --gold-pale:#f4ead3;
  --ink:#1b2420; --muted:#5c6a63; --paper:#f8f6f1; --line:#e4e0d6; --white:#fff;
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:"Malgun Gothic","맑은 고딕","Pretendard Variable",Pretendard,-apple-system,sans-serif;color:var(--ink);background:var(--white);line-height:1.65;word-break:keep-all;overflow-wrap:break-word}
h1,h2,h3{text-wrap:balance}
p,li,dd{text-wrap:pretty}
@media(max-width:640px){.hero h1 br,.hero-sub br,.consult-copy p br,.footer-brand p br{display:none}}
img{max-width:100%;display:block}
a{color:inherit;text-decoration:none}
.wrap{max-width:1080px;margin:0 auto;padding:0 22px}
.narrow{max-width:860px}

/* header */
.site-header{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.header-inner{display:flex;align-items:center;justify-content:space-between;height:64px;gap:16px}
.brand-word{font-size:21px;font-weight:900;letter-spacing:-.02em;color:var(--green)}
.brand-word em{font-style:normal;color:var(--gold)}
.nav{display:flex;align-items:center;gap:22px;font-size:15px;font-weight:600}
.nav a:hover{color:var(--green)}
.nav-cta{background:var(--green);color:#fff!important;padding:9px 16px;border-radius:999px;font-size:14px}
.nav-cta:hover{background:var(--green-2)}
.mnav{display:none;position:relative}
.mnav summary{list-style:none;cursor:pointer;font-size:22px;line-height:1;padding:6px 4px;color:var(--green);user-select:none}
.mnav summary::-webkit-details-marker{display:none}
.mnav-list{position:absolute;right:0;top:calc(100% + 10px);background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 40px rgba(12,59,46,.16);min-width:190px;padding:8px;display:grid;z-index:70}
.mnav-list a{padding:11px 16px;border-radius:9px;font-size:15px;font-weight:700}
.mnav-list a:hover{background:var(--paper);color:var(--green)}
.mnav-list a:last-child{background:var(--green);color:#fff;text-align:center;margin-top:4px}
@media(max-width:760px){
  .nav{gap:10px}
  .nav>a:not(.nav-cta){display:none}
  .nav-cta{font-size:13.5px;padding:8px 14px}
  .mnav{display:block}
}

/* hero */
.hero{background:linear-gradient(135deg,var(--green-dark) 0%,var(--green) 55%,var(--green-2) 100%);color:#fff;position:relative;overflow:hidden}
.hero::after{content:"";position:absolute;right:-120px;top:-120px;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(198,161,91,.28),transparent 65%)}
.hero-inner{padding:88px 22px 84px;position:relative;z-index:1}
.hero-sm .hero-inner,.hero-course .hero-inner,.hero-region .hero-inner{padding:66px 22px 60px}
.hero-kicker{color:var(--gold-soft);font-weight:700;letter-spacing:.14em;text-transform:uppercase;font-size:13px;margin-bottom:16px}
.hero h1{font-size:clamp(30px,5vw,52px);line-height:1.22;font-weight:800;letter-spacing:-.02em}
.hero h1 .gi{color:var(--gold);}
.hero-sub{margin-top:18px;font-size:clamp(15px,2vw,19px);color:#dfe9e2}
.hero-actions{margin-top:32px;display:flex;gap:12px;flex-wrap:wrap}

/* buttons */
.btn{display:inline-block;padding:13px 26px;border-radius:999px;font-weight:700;font-size:15px;transition:.15s}
.btn-gold{background:var(--gold);color:var(--green-dark)}
.btn-gold:hover{background:var(--gold-soft)}
.btn-line{border:1.5px solid rgba(255,255,255,.55);color:#fff}
.btn-line:hover{border-color:#fff;background:rgba(255,255,255,.08)}
.btn-green{background:var(--green);color:#fff}
.btn-green:hover{background:var(--green-2)}

/* stats */
.stats{background:var(--green-dark);color:#fff;border-top:1px solid rgba(255,255,255,.08)}
.stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;padding:28px 22px}
.stats-grid div{text-align:center}
.stats-grid strong{display:block;font-size:clamp(20px,3vw,30px);color:var(--gold);font-weight:800}
.stats-grid span{font-size:13px;color:#c9d6cf}
@media(max-width:700px){.stats-grid{grid-template-columns:repeat(2,1fr)}}

/* sections */
.section{padding:72px 0}
.section.alt{background:var(--paper)}
.sec-title{font-size:clamp(23px,3.4vw,32px);font-weight:800;letter-spacing:-.01em;margin-bottom:14px}
.sec-title-sm{font-size:20px;font-weight:800;margin-bottom:16px}
.sec-sub{color:var(--muted);margin-bottom:28px;max-width:720px}
.sec-sub a{color:var(--green);font-weight:700;text-decoration:underline}
.lead{font-size:17px;color:#33403a;margin-bottom:28px}
.lead a{color:var(--green);font-weight:700;text-decoration:underline}
/* 청소년 모집 안내 — 접속 시점에 개강일이 지나면 스크립트가 .lu-open 을 숨기고 .lu-past 를 연다 (2026-11-17) */
.lu-open[hidden],.lu-past[hidden]{display:none}

/* breadcrumbs · 업데이트 표기 */
.crumbs{font-size:13px;color:var(--muted);padding:14px 0 0}
.crumbs .wrap{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 16px}
.crumbs ol{list-style:none;display:flex;flex-wrap:wrap;align-items:center;margin:0;padding:0}
.crumbs li+li::before{content:"›";margin:0 7px;color:#a7b0ab}
.crumbs a{color:var(--muted)}
.crumbs a:hover{color:var(--green);text-decoration:underline;text-underline-offset:3px}
.crumbs [aria-current]{color:var(--ink);font-weight:600}

/* why */
.why-list{list-style:none;display:grid;gap:12px;margin-top:26px}
.why-list li{display:flex;gap:18px;align-items:flex-start;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:18px 22px}
.section.alt .why-list li{background:#fff}
.why-num{font-weight:800;color:var(--gold);font-size:20px;line-height:1.5;min-width:36px}
.why-list strong{font-size:16px}
.why-list p{color:var(--muted);font-size:14.5px;margin-top:2px}

/* course cards */
.course-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}
@media(max-width:760px){.course-grid{grid-template-columns:1fr}}
.course-card{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:16px;padding:26px;background:#fff;transition:.15s;position:relative}
.course-card:hover{border-color:var(--gold);box-shadow:0 10px 30px rgba(12,59,46,.08);transform:translateY(-2px)}
.course-code{font-size:12px;font-weight:800;letter-spacing:.12em;color:var(--gold);border:1px solid var(--gold-soft);border-radius:999px;padding:3px 10px;width:fit-content}
.course-card h3{font-size:19px;font-weight:800}
.course-tag{font-size:14px;color:var(--green);font-weight:700}
.course-short{font-size:14px;color:var(--muted);flex:1}
.course-meta{font-size:13px;color:#8a948e}
.course-more{font-size:14px;font-weight:700;color:var(--green)}
.course-card.featured{border-width:2px;border-color:var(--gold-soft);background:linear-gradient(180deg,#fffdf8 0%,#fff 60%)}
.course-card.featured h3{font-size:22px}
.course-label{font-size:12.5px;font-weight:800;color:var(--green);letter-spacing:.04em}
.course-stat{font-size:13.5px;font-weight:700;color:var(--green-dark);background:var(--gold-pale);border-radius:8px;padding:7px 10px;width:fit-content}
.course-grid.compact{grid-template-columns:repeat(3,1fr);gap:12px}
@media(max-width:900px){.course-grid.compact{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.course-grid.compact{grid-template-columns:1fr}}
.course-card.compact{padding:18px 20px;gap:6px}
.course-card.compact h3{font-size:16px}
.course-card.compact .course-short{font-size:13px}
/* 지역 모집 과정 카드 */
.offer-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
@media(max-width:900px){.offer-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.offer-grid{grid-template-columns:1fr}}
.offer-card{display:flex;flex-direction:column;gap:10px;border:1px solid var(--line);border-radius:16px;padding:22px;background:#fff;transition:.15s}
.offer-card:hover{border-color:var(--gold);box-shadow:0 10px 30px rgba(12,59,46,.08);transform:translateY(-2px)}
.offer-card.primary{border:2px solid var(--gold-soft);background:linear-gradient(180deg,#fffdf8 0%,#fff 60%)}
.offer-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.offer-badge{font-size:12px;font-weight:700;color:var(--green);background:#eef4f0;border-radius:999px;padding:3px 10px}
.offer-card h3{font-size:17.5px;font-weight:800;line-height:1.35}
.offer-card h3 .gi{color:var(--gold)}
.offer-meta{display:grid;gap:4px;font-size:14px;flex:1}
.offer-meta>div{display:grid;grid-template-columns:52px 1fr}
.offer-meta dt{color:#8a948e;font-weight:700}
.offer-meta dd{color:var(--ink)}

/* floating cta */
/* 우하단 [전화 상담][상담 신청] — 전화 버튼은 이 플로팅 하나만 (2026-09-17). 상담 신청만 #consult가 보이면 숨고(opacity) 자리는 유지 */
.float-bar{position:fixed;right:16px;bottom:18px;z-index:60;display:flex;align-items:center;gap:8px}
.float-cta,.float-tel{font-weight:800;font-size:15px;padding:13px 22px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.28);transition:.2s;white-space:nowrap}
.float-cta{background:var(--gold);color:var(--green-dark)}
.float-tel{background:var(--green);color:#fff}
.float-tel:hover{background:var(--green-2)}
@media(max-width:400px){.float-bar{right:12px;bottom:14px}.float-cta,.float-tel{font-size:14.5px;padding:12px 18px}}
.float-cta:hover{background:var(--gold-soft)}
.float-cta.hide{opacity:0;pointer-events:none;transform:translateY(8px)}

/* schedule table */
.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:#fff;-webkit-overflow-scrolling:touch}
/* 옆으로 넘치는 표 — 가장자리 신호 (2026-09-23)
   덮개 두 장은 내용과 함께 움직이고(local), 그림자 두 장은 상자에 붙어 있다(scroll).
   왼쪽 끝이면 덮개가 그림자를 덮어 안 보이고, 밀면 드러난다. JS 없음, 미디어쿼리 없음.
   넘칠 게 없는 표는 두 겹이 겹친 채라 아무 표시도 안 한다 — 그래서 표마다 손볼 필요가 없다.
   ⚠ 그림자를 radial-gradient(farthest-side …) 로 쓰지 말 것 — 표가 세로로 길면
     세로 가장자리 쪽 알파가 0 에 가까워져 표 위쪽에서 안 보인다(실측). */
.table-wrap{
  overscroll-behavior-x:contain;
  background:
    linear-gradient(to right,#fff 55%,rgba(255,255,255,0)) left center/34px 100% no-repeat local,
    linear-gradient(to left, #fff 55%,rgba(255,255,255,0)) right center/34px 100% no-repeat local,
    linear-gradient(to right,rgba(17,24,20,.17),rgba(17,24,20,0)) left center/20px 100% no-repeat scroll,
    linear-gradient(to left, rgba(17,24,20,.17),rgba(17,24,20,0)) right center/20px 100% no-repeat scroll,
    #fff;
}
.table-wrap:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@media(max-width:680px){
  .table-wrap{position:relative}
  .table-hint{display:block!important}
}
.table-hint{display:none;font-size:12px;color:var(--muted);margin:0 0 8px;text-align:right}
table{width:100%;border-collapse:collapse;font-size:14.5px;min-width:640px}
thead th{background:var(--green);color:#fff;font-weight:700;padding:12px 14px;text-align:left;white-space:nowrap}
tbody td{padding:11px 14px;border-top:1px solid var(--line);white-space:nowrap}
tbody tr:nth-child(even){background:#fbfaf7}
tbody tr:hover{background:var(--gold-pale)}
.td-name a{font-weight:700;color:var(--green);text-decoration:underline;text-underline-offset:3px}
/* 탭 영역 — 일정표 과정 이름 칸(껍데기 47px / 눌리는 곳 20px) — 홈에만 25개 (2026-09-23)
   껍데기 안에 inline <a> 하나만 있으면 눌리는 곳이 글자줄뿐이라 손가락으로 놓치기 쉽다.
   ::after 를 껍데기 전체에 깔아 어디를 눌러도 링크가 열리게 한다. 보이는 건 그대로다.
   ⚠ :has() 를 쓰지 말 것 — 지원 안 되는 브라우저에서 껍데기에 position 이 안 걸려
     ::after 가 훨씬 큰 조상 기준으로 퍼지고, 엉뚱한 자리의 클릭을 먹는다. */
td.td-name{position:relative}
.td-name>a::after{content:"";position:absolute;inset:0}
.td-name>a:focus-visible{outline:2px solid var(--green);outline-offset:2px}
.td-fee{font-weight:700}
.td-status{padding-right:8px}
.st-badge{display:inline-block;font-size:12px;font-weight:800;line-height:1;padding:6px 9px;border-radius:999px;background:#eef4f0;color:var(--green);white-space:nowrap}
tr.st-soon .st-badge{background:#fff1e6;color:#b4500f}
tr.st-past .st-badge,tr.st-done .st-badge{background:#ecebe8;color:#7a7a7a}
tr.st-tba .st-badge{background:#f1f3f2;color:#555}
tr.st-past td,tr.st-done td{color:var(--muted)}
tr.st-past .td-name a,tr.st-done .td-name a{color:var(--muted)}
.table-note{font-size:13px;color:var(--muted);margin:10px 2px 0}
.past-notice{background:#f5f4f1;border-left:4px solid #b9b5ad;border-radius:8px;padding:12px 16px;margin:0 0 18px;font-size:14.5px;color:#444}
.past-notice strong{color:#222}
.offer-badge.soon{background:#fff1e6;color:#b4500f}
.offer-badge.tba{background:#f1f3f2;color:#555}
.offer-badge.past{background:#ecebe8;color:#7a7a7a}
.offer-card.is-past h3,.offer-card.is-past .offer-meta dd{color:var(--muted)}
.table-note[hidden],.past-notice[hidden]{display:none}
/* 이미 개강한 기수 접기 (2026-10-01) — 버튼은 page() 하단 스크립트가 붙인다 */
.sched tr[hidden]{display:none}
.sched-past-btn{display:block;margin:14px auto 0;padding:9px 20px;border:1px solid var(--line);border-radius:999px;background:#fff;font:inherit;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer}
.sched-past-btn:hover{color:var(--green);border-color:var(--green)}
.curri tbody td{white-space:normal}
.td-week{font-weight:800;color:var(--green);white-space:nowrap}

/* chips */
.chip-grid{display:flex;flex-wrap:wrap;gap:10px}
.chip{border:1px solid var(--line);border-radius:999px;padding:9px 18px;font-weight:700;font-size:14.5px;background:#fff;transition:.15s}
.chip:hover{background:var(--green);color:#fff;border-color:var(--green)}

/* alumni (동문 활동) */
.alumni-tags{list-style:none;display:flex;flex-wrap:wrap;gap:8px}
.alumni-tags li{border:1px solid var(--line);border-radius:999px;padding:7px 14px;font-size:14px;font-weight:700;background:#fff;color:var(--green)}
.alumni-near{display:grid;gap:14px}
.alumni-near>div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.alumni-near strong{display:block;margin-bottom:8px;font-size:15px}
.alumni-near strong a{color:var(--green);text-decoration:underline;text-underline-offset:3px}
.alumni-table td.td-region{font-weight:800;white-space:nowrap}
.alumni-table td.td-region a{color:var(--green);text-decoration:underline;text-underline-offset:3px}
.alumni-table td.td-week{vertical-align:top}

/* brand logo (Dale Carnegie 공식 로고 — 흑/백 원형 그대로 사용) */
.brand{display:flex;align-items:center;gap:12px}
.brand-sep{width:1px;height:22px;background:var(--line)}
.dc-logo{height:22px;width:auto;display:block}
.footer-logo{height:30px;width:auto;display:block;margin:2px 0 6px}
.footer-logo-cap{font-size:12.5px;color:#8fa199;margin-bottom:14px}
@media(max-width:560px){.dc-logo{height:18px}.brand{gap:9px}}

/* 브랜드 가이드: 본문 양끝 정렬, 강의 사진 흑백 */
/* 양쪽 정렬은 한글에서 단어 사이가 벌어져 어색함(2026-09-08 사용자 지시) → 왼쪽 정렬 */
.lead,.narrow p,.faq-a p,.faq-a li,.endorse-grid blockquote,.why-list p,.cycle-grid p{text-align:left}
.gallery img{filter:grayscale(1)}

/* endorsements */
.endorse-grid blockquote{border-left-color:var(--green)}
.cycle-grid .by{margin-top:8px;font-size:13px;color:var(--green);font-weight:700;text-align:right}

/* admission */
.refund-list{list-style:none;display:grid;gap:6px}
.refund-list li{font-size:14.5px}
.refund-list span{display:inline-block;min-width:150px;font-weight:700;color:var(--green)}
.dd-note{display:block;margin-top:6px;font-size:13.5px;color:var(--muted)}

/* faq */
.faq-cat{margin-top:34px}
.faq-list{display:grid;gap:10px}
.faq-item{background:#fff;border:1px solid var(--line);border-radius:12px;padding:0 20px}
.section.alt .faq-item{background:#fff}
.faq-item summary{cursor:pointer;list-style:none;padding:16px 28px 16px 0;font-weight:800;font-size:15.5px;position:relative}
.faq-item summary::-webkit-details-marker{display:none}
.faq-item summary::after{content:"+";position:absolute;right:0;top:14px;font-size:20px;color:var(--gold);font-weight:800}
.faq-item[open] summary::after{content:"–"}
.faq-a{padding:0 0 18px;font-size:15px;color:#33403a}
.faq-a p{margin-bottom:10px}
.faq-a ul,.faq-a ol{margin:0 0 12px 20px;display:grid;gap:6px}
.faq-a strong{color:var(--green)}

/* region extras */
.action-three>div{padding:16px}
.action-three strong{font-size:15px}
.reco-close{margin-top:30px;background:#fff;border:1px solid var(--line);border-left:4px solid var(--gold);border-radius:12px;padding:22px;font-size:15.5px}
.reco-close cite{display:block;margin-top:10px;font-style:normal;font-weight:700;color:var(--green);font-size:13.5px}

/* teaser / about */
.teaser-grid{display:grid;grid-template-columns:300px 1fr;gap:44px;align-items:center}
@media(max-width:760px){.teaser-grid{grid-template-columns:1fr}}
.teaser-photo{border-radius:16px;box-shadow:0 14px 40px rgba(12,59,46,.18);width:100%;object-fit:cover;max-height:420px}
.teaser-grid p{margin-bottom:14px;color:#33403a}
.teaser-grid em{font-style:normal;font-weight:700;color:var(--green)}

/* cycle / perks */
.cycle-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.cycle-grid.three{grid-template-columns:repeat(3,1fr)}
@media(max-width:860px){.cycle-grid,.cycle-grid.three{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.cycle-grid,.cycle-grid.three{grid-template-columns:1fr}}
.cycle-grid>div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:22px}
.section:not(.alt) .cycle-grid>div{background:var(--paper)}
.cycle-grid span{font-size:12px;font-weight:800;color:var(--gold);letter-spacing:.1em}
.cycle-grid strong{display:block;font-size:17px;margin:6px 0 8px}
.cycle-grid p{font-size:14px;color:var(--muted)}
.perk-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
@media(max-width:700px){.perk-grid{grid-template-columns:1fr}}
.perk-grid>div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:24px}
.perk-grid span{font-weight:800;color:var(--gold);font-size:18px}
.perk-grid strong{display:block;margin:6px 0 8px;font-size:16px}
.perk-grid p{font-size:14px;color:var(--muted)}

/* lists */
.step-list{list-style:none;counter-reset:step;display:grid;gap:10px;max-width:760px}
.step-list li{counter-increment:step;background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:16px 20px 16px 62px;position:relative}
.step-list li::before{content:counter(step);position:absolute;left:18px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:50%;background:var(--green);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:14px}
.check-list{list-style:none;display:grid;gap:10px}
.check-list li{padding-left:30px;position:relative;font-size:15px}
.check-list li::before{content:"✓";position:absolute;left:0;top:0;font-weight:800;color:var(--green)}
.check-list.gold li::before{color:var(--gold)}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:44px}
@media(max-width:760px){.two-col{grid-template-columns:1fr}}

/* fact row */
.fact-row{display:grid;grid-template-columns:1fr 1fr;gap:16px}
@media(max-width:600px){.fact-row{grid-template-columns:1fr}}
.fact-row>div{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:16px 20px}
.fact-row span{display:block;font-size:12.5px;font-weight:800;color:var(--gold);letter-spacing:.08em;margin-bottom:4px}
.fact-row strong{font-size:15.5px}

/* info list (region) */
.info-list{display:grid;gap:0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff}
.info-list>div{display:grid;grid-template-columns:130px 1fr;border-top:1px solid var(--line)}
.info-list>div:first-child{border-top:none}
.info-list dt{background:var(--paper);padding:15px 18px;font-weight:800;color:var(--green);font-size:14.5px}
.info-list dd{padding:15px 18px;font-size:15px}
.info-list dd a{color:var(--green);font-weight:800;text-decoration:underline;text-underline-offset:3px}
@media(max-width:560px){.info-list>div{grid-template-columns:1fr}.info-list dt{padding-bottom:4px}.info-list dd{padding-top:4px}}

/* quotes */
.quote-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}
@media(max-width:760px){.quote-grid{grid-template-columns:1fr}}
.quote-grid blockquote{background:var(--paper);border:1px solid var(--line);border-left:4px solid var(--gold);border-radius:12px;padding:22px;font-size:15px;color:#33403a}
.quote-grid cite{display:block;margin-top:12px;font-style:normal;font-weight:700;color:var(--green);font-size:13.5px}

/* gallery */
.gallery{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
@media(max-width:640px){.gallery{grid-template-columns:1fr}}
.ph{margin:0;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#fff}
.ph img{width:100%;height:280px;object-fit:cover;display:block;transition:.25s}
.ph:hover img{transform:scale(1.02)}
.ph figcaption{padding:10px 16px;font-size:13px;color:var(--muted)}
.quote-grid cite a{color:var(--gold);text-decoration:underline;text-underline-offset:3px}

/* guide */
.guide-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
@media(max-width:720px){.guide-grid{grid-template-columns:1fr}}
.guide-card{display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:24px;transition:.15s}
.section:not(.alt) .guide-card{background:var(--paper)}
.guide-card:hover{border-color:var(--gold);box-shadow:0 10px 26px rgba(12,59,46,.08);transform:translateY(-2px)}
.guide-card h3{font-size:17px;font-weight:800;color:var(--green)}
.guide-card p{font-size:14px;color:var(--muted);flex:1}
.guide-more{font-size:13.5px;font-weight:700;color:var(--gold)}
.guide-body p{margin-bottom:16px;font-size:15.5px;color:#2c3833}
.guide-body .lead{font-size:17px}
.guide-body h2{margin-top:34px}
.guide-body .step-list,.guide-body .check-list{margin-bottom:18px}
.guide-body .quote-grid{margin-bottom:18px}
.guide-body a:not(.btn){color:var(--green);font-weight:700;text-decoration:underline;text-underline-offset:3px}
.guide-cta{margin-top:30px;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:22px 26px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.guide-cta span{font-weight:800;font-size:16px}

/* reviews */
.review-list{display:grid;gap:26px}
.review{background:var(--paper);border:1px solid var(--line);border-left:4px solid var(--gold);border-radius:14px;padding:30px 32px}
.review h2{font-size:20px;font-weight:800;margin-bottom:6px;color:var(--green)}
.review-author{font-size:13.5px;font-weight:700;color:var(--gold);margin-bottom:16px}
.review p{margin-bottom:12px;font-size:15px;color:#33403a}
.review p:last-child{margin-bottom:0}

/* consult form */
.consult{background:linear-gradient(135deg,var(--green-dark),var(--green));color:#fff;padding:72px 0}
.consult-grid{display:grid;grid-template-columns:1fr 1.15fr;gap:48px;align-items:start}
@media(max-width:820px){.consult-grid{grid-template-columns:1fr;gap:32px}}
.consult-ov{position:fixed;inset:0;z-index:200;background:rgba(10,16,26,.62);display:flex;align-items:center;justify-content:center;padding:16px}
.consult-ov[hidden]{display:none}
.consult-box{position:relative;width:100%;max-width:640px;max-height:92vh;overflow-y:auto;border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.4)}
.consult-x{position:absolute;top:10px;right:10px;z-index:2;width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:16px;cursor:pointer;line-height:1}
.consult-x:hover{background:rgba(255,255,255,.32)}
.consult-ov .consult{padding:36px 0 30px;border-radius:20px}
.consult-ov .consult-grid{grid-template-columns:1fr;gap:24px}
.consult-copy h2{font-size:clamp(24px,3.4vw,32px);font-weight:800;margin-bottom:14px}
.consult-copy>p{color:#dfe9e2;margin-bottom:22px}
.consult-points{list-style:none;display:grid;gap:10px}
.consult-points li{padding-left:26px;position:relative;font-size:14.5px;color:#c9d6cf}
.consult-points li::before{content:"—";position:absolute;left:0;color:var(--gold)}
.consult-form{background:#fff;border-radius:18px;padding:28px;color:var(--ink);box-shadow:0 18px 50px rgba(0,0,0,.25)}
.form-row{display:grid;gap:14px;margin-bottom:14px}
.form-row.two{grid-template-columns:1fr 1fr}
@media(max-width:560px){.form-row.two{grid-template-columns:1fr}}
.consult-form label{display:grid;gap:6px;font-size:13.5px;font-weight:700;color:#3a463f}
.consult-form label .cap b{color:#c0392b;font-weight:inherit}
.consult-form input,.consult-form select,.consult-form textarea{width:100%;border:1.5px solid var(--line);border-radius:10px;padding:11px 13px;font-size:15px;font-family:inherit;background:#fbfaf7;color:var(--ink)}
.consult-form input:focus,.consult-form select:focus,.consult-form textarea:focus{outline:none;border-color:var(--gold);background:#fff}
.consult-form textarea{resize:vertical}
.form-agree{display:flex;align-items:flex-start;gap:8px;margin:2px 0 8px}
.consult-form .form-agree input[type=checkbox]{width:16px;height:16px;min-width:16px;flex:0 0 auto;margin-top:3px;padding:0;border:0;border-radius:3px;background:none;accent-color:var(--green)}
.consult-form .form-agree label{display:inline;font-size:13.5px;font-weight:700;color:#3a463f;line-height:1.5}
.form-agree .agree-req{color:#8a948e;font-weight:400}
.agree-detail{margin:0 0 16px;font-size:12px;color:#6b776f;line-height:1.6}
.agree-detail summary{cursor:pointer;color:var(--green);font-weight:700}
.agree-detail>div{margin-top:6px;padding:10px 12px;background:#f8f6f1;border:1px solid var(--line);border-radius:8px}
.form-submit{width:100%;border:none;cursor:pointer;font-size:16px;padding:15px}
.form-submit:disabled{opacity:.6;cursor:default}
.form-fine{margin-top:12px;font-size:12.5px;color:#8a948e;text-align:center}
.form-done{text-align:center;padding:34px 10px}
.form-done strong{display:block;font-size:19px;color:var(--green);margin-bottom:8px}
.form-done p{color:var(--muted);font-size:14.5px}

/* footer */
.site-footer{background:#0a231b;color:#b9c6bf;padding:56px 0 36px;font-size:14px}
.footer-grid{display:grid;grid-template-columns:1fr 1.4fr;gap:44px}
@media(max-width:820px){.footer-grid{grid-template-columns:1fr}}
.footer-word{font-size:20px;font-weight:900;letter-spacing:-.02em;color:#fff;margin-bottom:16px}
.footer-word em{font-style:normal;color:var(--gold)}
.footer-branches h3{color:#fff;font-size:15px;margin-bottom:14px}
.footer-regions{display:flex;flex-wrap:wrap;gap:8px 6px}
.footer-regions a{border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:5px 13px;font-size:12.5px;color:#c9d6cf;transition:.15s}
.footer-regions a:hover{border-color:var(--gold);color:var(--gold)}
.footer-cta{margin-top:6px;font-size:14px;padding:11px 22px}
.footer-next{display:inline-block;margin:12px 0 0 2px;color:var(--gold);font-weight:700;font-size:14px;text-decoration:underline;text-underline-offset:3px}
/* 맨 위 사전 안내 띠 (2026-10-22) — 스크롤하면 위로 사라지고 헤더만 붙는다 */
.prep-bar{background:var(--green-dark);color:#fff;font-size:13.5px;line-height:1.45}
.prep-bar a{display:block;padding:9px 0;text-align:center}
.prep-bar b{color:var(--gold);font-weight:700}
.prep-bar .pb-go{margin-left:10px;color:#dfe9e2;text-decoration:underline;text-underline-offset:3px}
.prep-bar a:hover .pb-go{color:#fff}
@media(max-width:640px){.prep-bar .pb-lead{display:none}.prep-bar{font-size:13px}.prep-bar .pb-go{margin-left:6px}}
.footer-fine{margin-top:34px;padding-top:18px;border-top:1px solid rgba(255,255,255,.1);color:#71837a;font-size:12.5px}
.footer-date,.footer-note{display:block;margin-top:6px}
/* 공식 홈페이지 오인 방지 안내(브랜드가이드, 2026-12-24) — 전 페이지 푸터 맨 아래 글줄, '광고전화는…' 문장 바로 뒤(.footer-indep). 지우지 말 것. 글씨는 맨 아래 글줄 그대로다 */
.footer-indep span{white-space:nowrap} /* 좁은 화면에서 뒷부분이 중간에 끊기지 않게 통째로 내린다 */
/* 이 안내로 맨 아래 둘째 줄이 길어져, 태블릿 폭(761px~800px대)에서는 줄 끝이 우하단 플로팅 버튼 밑으로 들어간다(실측).
   900px 이하에서는 모바일 구간과 같은 아래 여백으로 피한다. 760px 이하는 아래 모바일 구간이 같은 값을 다시 준다
   (min-width:761px 로 끊으면 760.x px 같은 소수 폭이 두 구간 사이로 빠진다) */
@media(max-width:900px){.site-footer{padding-bottom:76px}}
/* 복사 방지(전역 user-select:none·이미지 끌기 막기, 우클릭·F12·드래그·선택 막는 스크립트)는 2026-09-29 해제 —
   과외 4곳(09-15)과 같은 처리. 손님이 일정·연락처를 복사하지 못하는 부작용 때문. 다시 넣지 말 것 */
/* ============================================================
   모바일 여백 리듬 (2026-09-23)
   ⚠ 이 블록은 CSS 문자열 맨 끝에 둔다 — 앞에 있는 더 좁은 미디어쿼리
     (400·560·600·640·680·700·720·760·820·860·900px)를 소스 순서로 이겨야 한다.
   데스크톱(≥761px)은 이 블록 밖이라 지금 그대로다.
   다시 조일 일이 생기면 :root 의 숫자만 고치면 272장에 다 먹는다.
   ============================================================ */
:root{--sec-y:72px;--head-y:28px;--grid-g:18px;--card-p:26px;--row-y:16px}

@media(max-width:760px){
  :root{
    --sec-y:48px;    /* 섹션 상하 — 하한 40px */
    --head-y:18px;   /* 섹션 머리 → 본문 */
    --grid-g:12px;   /* 카드 격자 사이 */
    --card-p:20px;   /* 카드 안쪽 */
    --row-y:13px;    /* 접이식 줄 상하 — 하한 12px(탭 44px 유지) */
  }

  /* 히어로 — 헤더가 sticky 라 위 여백을 줄여도 가려지지 않는다 */
  .hero-inner{padding:56px 22px 52px}
  .hero-sub{margin-top:14px}
  .stats-grid{padding:20px 22px;gap:12px}

  /* 섹션 껍데기 */
  .section{padding:var(--sec-y) 0}
  .consult{padding:var(--sec-y) 0}
  .sec-title{margin-bottom:10px}
  .sec-sub{margin-bottom:var(--head-y)}
  .sec-title-sm{margin-bottom:12px}

  /* 격자 사이 */
  .course-grid,.guide-grid,.quote-grid,.offer-grid,.cycle-grid,.gallery{gap:var(--grid-g)}
  .teaser-grid{gap:22px}
  .consult-grid{gap:26px}
  .footer-grid{gap:26px}

  /* 카드 안쪽 */
  .course-card{padding:var(--card-p)}
  .guide-card{padding:var(--card-p)}
  .consult-form{padding:22px}

  /* 접이식 질문 — summary 는 눌러야 하므로 44px 밑으로 내리지 않는다(실측 49px) */
  .faq-cat{margin-top:24px}
  .faq-item summary{padding:var(--row-y) 28px var(--row-y) 0}
  .faq-a{padding-bottom:14px}
  .sec-title-sm{margin-bottom:10px}
  tbody th,tbody td{padding:9px 11px}   /* 일정표 칸 — 가로도 같이 좁아진다 */
  .chip{padding:8px 15px}               /* 알약 40px 유지(44px 기준 아래로 더 내리지 말 것) */
  .footer-regions{gap:6px 5px}

  /* 푸터 — ⚠ 아래 여백은 플로팅 버튼(높이 약 44px + bottom 18px)을 피하는 값이다.
     지금 36px 은 그 버튼에 '정보 업데이트' 줄이 가려지는 값이라 같이 늘린다. */
  .site-footer{padding:40px 0 76px}
  .footer-word{margin-bottom:12px}
  .footer-branches h3{margin-bottom:10px}
  .footer-fine{margin-top:22px;padding-top:14px}
}

@media(max-width:560px){
  :root{--sec-y:42px;--head-y:16px;--grid-g:10px;--card-p:18px;--row-y:12px}
}
`;

// ------------------------------------------------------------
// 생성 실행
// ------------------------------------------------------------
// ------------------------------------------------------------
// 기업 맞춤 교육 허브 + 검색어별 주제 페이지 (2026-09)
//   원칙: 과정을 설명하지 않고 조직이 겪는 문제 → 원인 → 해결 방향 순서로 쓴다.
// ------------------------------------------------------------
const TOPIC_GROUPS = [...new Set(TOPICS.map((t) => t.group))];
function topicChips(group) {
  return TOPICS.filter((t) => t.group === group).map((t) => `<a class="chip" href="${t.slug}.html">${t.keyword}</a>`).join("\n");
}

const CORP_MOMENTS = [
  ["조직 개편 직후", "부서가 합쳐지거나 나뉘면 협업과 소통이 한동안 막힙니다. 개편의 이유를 다시 설명하고 역할 경계를 정하는 리더십이 필요한 시기입니다."],
  ["리더가 바뀌었을 때", "새 임원, 새 팀장이 오면 비전을 다시 세우고 실행으로 옮겨야 합니다. 임원 워크숍이나 조직문화 정비를 찾게 되는 때입니다."],
  ["성과가 떨어졌을 때", "성과관리를 하는데 KPI가 그대로라면 리더의 코칭과 피드백, 목표관리 방식을 봐야 합니다. 교육 문의가 많은 상황입니다."],
  ["사람을 키워야 할 때", "승진자, 신임 팀장, 차세대 리더를 세워야 하는데 조직 안에 그것을 가르칠 사람이 없을 때입니다."],
];

const CORP_FAQ = [
  ["인원이 몇 명이어야 진행할 수 있나요?", "정해진 최소 인원은 없습니다. 팀장 8명 워크숍부터 전 직원 대상 과정까지 진행하며, 인원과 대상에 따라 구성이 달라지므로 상담에서 먼저 상황을 여쭙습니다."],
  ["4시간짜리, 하루짜리 특강도 되나요?", "됩니다. 다만 4시간이든 16시간이든 시간부터 정하지 않고, 어떤 변화가 필요한지를 먼저 봅니다. 그에 맞는 시간과 회차를 제안드립니다."],
  ["과정 목록이 따로 있나요?", "홈페이지에 보이는 과정은 큰 분류입니다. 실제로는 리더십·코칭·소통·세일즈·프레젠테이션·사고력 등 150여 개 모듈을 조직 상황에 맞춰 조합합니다. 그래서 같은 이름의 교육이라도 회사마다 내용이 다릅니다."],
  ["비용은 어떻게 산정되나요?", "대상 인원, 시간, 회차, 사전 진단 범위에 따라 달라집니다. 상담 후 구성안과 함께 견적을 드립니다."],
  ["서울 외 지역도 가능한가요?", "전국 지사가 있어 지방 사업장에서도 진행합니다. 지역 상황은 문의 시 함께 안내드립니다."],
];

function buildCorporate() {
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">Corporate Training · 기업 맞춤 교육</p>
    <h1>교육 과정을 팔지 않습니다.<br>조직의 문제부터 봅니다.</h1>
    <p class="hero-sub">팀장 교육, 성과관리, 코칭·피드백, 조직문화, 변화 리더십, 세일즈까지. <br>데일카네기 기업교육은 사전 진단으로 시작해 회사마다 다르게 설계합니다.</p>
    <div class="hero-actions">
      <a class="btn btn-gold" href="#consult">기업교육 상담 신청</a>
      <a class="btn btn-line" href="#topics">주제별 안내 보기</a>
    </div>
  </div>
</section>`;
  const body = `
<section class="section">
  <div class="wrap">
    <h2 class="sec-title">기업이 교육을 찾는 순간은 정해져 있습니다</h2>
    <p class="sec-sub">교육 담당자가 "리더십 교육"을 검색하는 일은 생각보다 드뭅니다. 대부분 조직에 무슨 일이 생겼을 때, 그 문제의 이름으로 찾습니다.</p>
    <div class="perk-grid">
      ${CORP_MOMENTS.map(([t, d], i) => `<div><span>0${i + 1}</span><strong>${t}</strong><p>${d}</p></div>`).join("\n")}
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">카탈로그에서 고르지 않고, 진단에서 설계합니다</h2>
    <p class="sec-sub">"하루 과정 해 주세요"라는 요청을 그대로 받지 않습니다. 회사가 처음 말하는 교육명은 대개 증상의 이름이고, 원인은 들여다봐야 나오기 때문입니다.</p>
    <div class="two-col" style="margin-top:26px">
      <div>
        <h3 class="sec-title-sm">교육이 아니라 하나의 과정입니다</h3>
        <p>데일카네기는 구성원의 역량 개발을 한 번의 행사가 아니라 여정으로 봅니다. 진단으로 시작해 현업 적용과 점검까지 이어지는 다섯 단계를 회사의 성과 목표에 맞춰 짭니다. 4시간 특강도 하고 16시간 과정도 하지만, 시간부터 정하지는 않습니다.</p>
        <ol class="step-list" style="margin-top:16px">
          <li><strong>사전 진단</strong> — 담당자·리더·구성원 인터뷰로 반복되는 문제와 그 원인을 나눕니다.</li>
          <li><strong>설계</strong> — 진단 결과에 맞춰 모듈을 조합합니다. 교육으로 풀리지 않는 제도 문제는 따로 짚어 드립니다.</li>
          <li><strong>훈련</strong> — 강의보다 실습과 코칭 중심으로 진행합니다.</li>
          <li><strong>현업 적용</strong> — 회차 사이에 실제 팀에서 해 보는 과제를 둡니다.</li>
          <li><strong>점검</strong> — 무엇이 달라졌는지 확인하고 다음 단계를 정합니다.</li>
        </ol>
      </div>
      <div>
        <h3 class="sec-title-sm">150여 개 모듈, 110년 넘는 사례</h3>
        <p>홈페이지에 보이는 과정은 큰 분류일 뿐입니다. 실제로는 리더십·코칭·피드백·소통·세일즈·프레젠테이션·비판적 사고 등 150여 개 모듈을 조직 상황에 맞춰 조합합니다. 컨설턴트 한 사람의 경험이 아니라 1912년부터 90여 개국에서 쌓인 기업교육 사례가 설계의 바탕입니다.</p>
        <h3 class="sec-title-sm" style="margin-top:26px">다룰 수 있는 영역</h3>
        <ul class="check-list">
          <li>리더십 · 신임 팀장 · 승진자 · 임원 워크숍</li>
          <li>성과관리 · 목표관리 · 코칭 · 피드백 · 1:1 면담</li>
          <li>협업 · 소통 · 갈등 관리 · 세대 차이</li>
          <li>조직문화 · 비전과 핵심가치 · 변화관리</li>
          <li>세일즈 · 고객 관계 · 협상 · 비판적 사고</li>
          <li>프레젠테이션 · 보고 · 자신감 · 스트레스 관리</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="section" id="topics">
  <div class="wrap">
    <h2 class="sec-title">주제별 안내</h2>
    <p class="sec-sub">지금 조직에서 겪는 문제를 골라 보십시오. 각 페이지에 원인, 교육으로 풀리는 것과 아닌 것, 관련 글을 정리했습니다.</p>
    ${TOPIC_GROUPS.map((g) => `<h3 class="sec-title-sm" style="margin-top:28px">${g}</h3><div class="chip-grid">${topicChips(g)}</div>`).join("\n")}
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">교육 담당자들이 상담에서 자주 하는 말</h2>
    <p class="sec-sub">"교육은 했는데 달라진 게 없어요." 그 이유를 사례로 정리한 글입니다.</p>
    <div class="guide-grid">${GUIDES_INHOUSE.slice(0, 6).map(guideCard).join("\n")}</div>
    <p style="margin-top:22px"><a class="btn btn-green" href="guide.html">칼럼 전체 보기 →</a></p>
  </div>
</section>

<section class="section" id="faq">
  <div class="wrap narrow">
    <h2 class="sec-title">기업교육 진행 방식</h2>
    <div class="faq-list">
      ${CORP_FAQ.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><div class="faq-a"><p>${a}</p></div></details>`).join("\n")}
    </div>
    <p class="sec-sub" style="margin-top:26px">공개과정(최고경영자 코스, 데일카네기 코스 등)은 <a href="index.html#courses">과정 안내</a>에서, 지역별 일정은 <a href="index.html#schedule">개강 일정</a>에서 보실 수 있습니다.</p>
  </div>
</section>
${consultSection({ course: "corporate" })}`;
  return page({
    file: "corporate.html",
    title: "기업 맞춤 교육 | 팀장 교육·성과관리·코칭·조직문화·세일즈 사내교육 안내",
    desc: "데일카네기 기업교육은 과정 카탈로그가 아니라 사전 진단에서 시작합니다. 팀장 교육, 성과관리·코칭·피드백, 협업·소통, 조직문화·변화관리, 세일즈까지 150여 개 모듈로 회사마다 다르게 설계합니다.",
    hero,
    body,
    jsonld: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      datePublished: "2026-09-05",
      mainEntity: CORP_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  });
}

function buildTopic(t) {
  const related = (t.guides || []).map((s) => GUIDES.find((g) => g.slug === s)).filter(Boolean);
  const courses = (t.courses || []).map((k) => COURSES[k]).filter(Boolean);
  const siblings = TOPICS.filter((x) => x.group === t.group && x.slug !== t.slug);
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">기업 맞춤 교육 · ${t.group}</p>
    <h1>${t.h1 || t.keyword}</h1>
    ${t.sub ? `<p class="hero-sub">${t.sub}</p>` : ""}
  </div>
</section>`;
  const body = `
<section class="section">
  <div class="wrap narrow guide-body">
    <p class="lead">${t.lead}</p>
    ${t.signs && t.signs.length ? `<h2 class="sec-title-sm">이런 상황이라면</h2>
    <ul class="check-list">${t.signs.map((s) => `<li>${s}</li>`).join("")}</ul>` : ""}
    ${t.sections.map((s) => `<h2 class="sec-title-sm">${s.h}</h2>${s.p}`).join("\n")}
    ${t.faq && t.faq.length ? `<h2 class="sec-title-sm">자주 묻는 질문</h2>
    <div class="faq-list">${t.faq.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><div class="faq-a"><p>${a}</p></div></details>`).join("")}</div>` : ""}
    ${courses.length ? `<div class="guide-cta">
      <span>관련 공개과정</span>
      ${courses.map((c) => `<a class="btn btn-green" href="${c.slug}.html">${c.name} →</a>`).join(" ")}
    </div>` : ""}
    <p class="sec-sub" style="margin-top:26px">사내 단체교육으로 진행하려면 <a href="corporate.html">기업 맞춤 교육 안내</a>를 보시거나 아래 상담 신청을 이용하십시오.</p>
  </div>
</section>
${related.length ? `<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title-sm">함께 읽으면 좋은 글</h2>
    <div class="guide-grid">${related.map(guideCard).join("\n")}</div>
  </div>
</section>` : ""}
${siblings.length ? `<section class="section">
  <div class="wrap">
    <h2 class="sec-title-sm">${t.group} 관련 주제</h2>
    <div class="chip-grid">${siblings.map((x) => `<a class="chip" href="${x.slug}.html">${x.keyword}</a>`).join("\n")}</div>
  </div>
</section>` : ""}
${consultSection({ course: t.courses && t.courses.length === 1 ? t.courses[0] : "corporate" })}`;
  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "Article",
    headline: t.h1 || t.keyword,
    description: t.desc,
    datePublished: t.date || "2026-09-05",
    author: { "@type": "Organization", name: "카네기코스" },
  }];
  if (t.faq && t.faq.length) jsonld.push({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  });
  return page({ file: `${t.slug}.html`, title: t.metaTitle, desc: t.desc, hero, body, jsonld });
}

// 없는 주소 — GitHub Pages 는 docs/404.html 이 있으면 기본 영문 404 대신 이 페이지를 낸다 (2026-09-30 점검 A2)
//   noindex · 사이트맵 제외 · 공통 레이아웃(헤더·푸터·플로팅 바·t.js) · 홈·일정·상담 링크. 링크는 page()가 루트 기준으로 바꾼다.
function build404() {
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">404</p>
    <h1>페이지를 찾을 수 없습니다</h1>
    <p class="hero-sub">주소가 잘못 입력되었거나, 일정이 끝나 내려간 페이지입니다.</p>
    <div class="hero-actions">
      <a class="btn btn-gold" href="index.html">홈으로</a>
      <a class="btn btn-line" href="index.html#schedule">개강 일정</a>
      <a class="btn btn-line" href="#consult">상담 신청</a>
    </div>
  </div>
</section>`;
  const body = `
<section class="section">
  <div class="wrap">
    <h2 class="sec-title-sm">주요 안내</h2>
    <div class="chip-grid">
      <a class="chip" href="index.html#courses">과정 안내</a>
      <a class="chip" href="index.html#schedule">${YEAR_LABEL} 개강 일정</a>
      <a class="chip" href="about.html">데일 카네기 소개</a>
      <a class="chip" href="reviews.html">수강 후기</a>
      <a class="chip" href="guide.html">리더십 칼럼</a>
      <a class="chip" href="corporate.html">기업교육</a>
    </div>
  </div>
</section>
<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title-sm">지역별 과정 안내</h2>
    <div class="chip-grid">${Object.entries(REGIONS).map(([slug, r]) => `<a class="chip" href="${slug}.html">${r.name}</a>`).join("\n")}</div>
  </div>
</section>
${consultSection()}`;
  return page({ file: "404.html", title: "페이지를 찾을 수 없습니다 | 카네기코스", desc: "요청하신 주소의 페이지가 없습니다. 데일카네기 공개과정의 개강 일정과 과정 안내는 홈에서 볼 수 있습니다.", hero, body, noindex: true });
}

// 문의 남기기 ask.html — 주소 https://leadershipcourse.co.kr/ask (2026-12-03 사장님: 전화를 못 받았을 때 이 주소를 문자로 보낸다)
//   상담 폼은 consultSection() 그대로(칸 name·id·검사·GAS 전송·완료 화면·t.js 집계 같음) — 다만 이 장에서는 팝업이 아니라 처음부터 펼쳐 둔다:
//   팝업 껍데기(consult-ov·consult-box·닫기 단추)를 벗기면 팝업 스크립트가 consultOv 를 못 찾아 그냥 끝나고, #consult 링크는 이 폼으로 내려온다.
//   폼 위 안내(상담 신청·접수 안내 목록)는 두 줄 인사로 바꾸고, 동의 안내의 전화 권유 꼬리만 이 장에서 뺀다. 전송 실패 알림 문장은 공용 코드라 그대로.
//   전화 버튼(.float-bar 안 tel:)·사전 안내 띠는 이 장의 <style> 로만 숨긴다(공용 style.css 는 그대로 — 고치면 전 페이지 해시가 바뀐다).
//   noindex · canonical 자기 주소 · 사이트맵·RSS 에 넣지 않는다(pages 목록 밖에서 따로 쓴다). 다른 페이지에서 링크하지 않는다.
function buildAsk() {
  const swap = (s, from, to) => {
    const hit = from instanceof RegExp ? from.test(s) : s.includes(from);
    if (!hit) throw new Error(`ask.html: 상담 폼 틀에서 바꿀 자리를 찾지 못했습니다 — ${String(from).slice(0, 60)}`);
    return s.replace(from, to);
  };
  let form = consultSection();
  form = swap(form, `<div class="consult-ov" id="consultOv" hidden>\n  <div class="consult-box">\n  <button type="button" class="consult-x" aria-label="닫기">✕</button>\n`, `<div class="ask-page">\n  <div class="ask-box">\n`);
  form = swap(form, /<div class="consult-copy">[\s\S]*?<\/ul>\s*<\/div>/, `<div class="consult-copy">
      <h1>전화를 받지 못해 죄송합니다</h1>
      <p>여기에 남겨 주시면 확인하는 대로 연락드리겠습니다.</p>
    </div>`);
  form = swap(form, "동의하지 않으시면 온라인 상담 신청은 할 수 없고, 전화 상담은 그대로 이용하실 수 있습니다.", "동의하지 않으시면 온라인 상담 신청은 할 수 없습니다.");
  const headStyle = [
    ".float-bar,.prep-bar{display:none!important}",
    ".ask-page .consult{padding:30px 0 52px}",
    ".ask-page .consult-grid{grid-template-columns:1fr;gap:18px;max-width:640px}",
    ".ask-page .consult-copy h1{font-size:clamp(22px,3vw,28px);font-weight:800;line-height:1.35;margin-bottom:6px}",
    ".ask-page .consult-copy>p{margin-bottom:0}",
    "@media(max-width:640px){.ask-page .consult{padding:18px 0 34px}.ask-page .consult-grid{gap:14px}.ask-page .consult-form{padding:18px}}",
  ].join("");
  return page({
    file: "ask.html",
    selfPath: "ask",
    title: "문의 남기기 | 카네기코스",
    desc: "전화를 받지 못해 죄송합니다. 여기에 남겨 주시면 확인하는 대로 연락드리겠습니다.",
    body: form,
    noindex: true,
    headStyle,
  });
}

// ------------------------------------------------------------
// 다음 기수 사전 안내 페이지 next-term.html (2026-10-15 사장님 — CEO 과정 문의가 많은데 올해 기수는 대부분 개강)
//   ⚠ 카네기 일정은 모집 인원·신청 상황에 따라 자주 바뀐다(같은 날 사장님) — 내년 개강일·교육비를 단정하지 말고
//      "예정 · 변동될 수 있음 · 정확한 일정은 상담 시 안내"로 쓴다. 확정되지 않은 날짜·금액을 쓰지 말 것
// ------------------------------------------------------------
const plainFaq = (items) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() } })),
});
const faqListHtml = (items) => `<div class="faq-list">
      ${items.map(([q, a]) => `<details class="faq-item"><summary>${q}</summary><div class="faq-a"><p>${a}</p></div></details>`).join("\n")}
    </div>`;

function buildNextTerm() {
  // 이 페이지의 지난 기수 칸은 "YEAR_LABEL 이미 개강한 과정"이고 "같은 지역의 다음 기수는 NEXT_TERM 에 예정"이라고 말한다 —
  //   YEAR_LABEL 묶음 밖 기수(서울 CEO 104기 2027.01.12)는 개강한 뒤에도 이 칸에 싣지 않는다 (2026-11-17)
  //   청소년 과정도 넣지 않는다 — 이 칸은 '같은 지역의 다음 기수는 NEXT_TERM'이라고 말하는데 다음 방학 일정은 받은 적이 없다 (2026-12-09 검토)
  const past = SCHEDULE.filter((r) => !isActive(r) && inBaseYear(r) && r.course !== "youth");
  const open = SCHEDULE.filter(isActive);
  const ceoAll = SCHEDULE.filter((r) => r.course === "ceo" && inBaseYear(r)); // 올해 기수만 센다 (11-10 점검 A1-1)
  const ceoPast = ceoAll.filter((r) => !isActive(r));
  // 새 학기 일정이 막 들어와 개강한 기수가 하나도 없을 때(2026-12 — 2027 상반기)는 '대부분 개강'·'이미 개강한 과정' 문장이 틀린 말이 된다.
  //   그때는 '지금 기수는 접수 중, 시기가 안 맞으면 NEXT_TERM 을 미리 신청'으로 말하고 개강한 과정 칸은 내지 않는다 (2026-12-09)
  const none = !past.length;
  const hero = `<section class="hero hero-sm">
  <div class="wrap hero-inner">
    <p class="hero-kicker">${none ? `${YEAR_LABEL} 접수 중 · 그다음 기수 안내` : `${YEAR_LABEL} 개강 완료 과정 · 다음 기수 안내`}</p>
    <h1>${NEXT_TERM} <br>데일카네기 과정 사전 안내</h1>
    <p class="hero-sub">${none
    ? `${YEAR_LABEL} 기수는 지금 접수하고 있습니다. 시기나 요일이 맞지 않으면 ${NEXT_TERM} 기수를 미리 신청해 두실 수 있습니다. 일정이 정해지는 대로 먼저 안내드립니다.`
    : `올해 개강이 지난 과정은 ${NEXT_TERM}에 다음 기수가 예정되어 있습니다. 지금 문의를 남겨 주시면 일정이 정해지는 대로 가장 먼저 안내드립니다.`}</p>
    <div class="hero-actions"><a class="btn btn-gold" href="#consult">사전 안내 신청하기</a></div>
  </div>
</section>`;

  const faq = [
    [`${NEXT_TERM}에는 언제 개강하나요?`, `개강일은 지역마다 다르고, 모집 인원과 신청 상황에 따라 정해지거나 바뀌는 경우가 많습니다. 그래서 정확한 일정은 상담 때 개별로 안내드리고 있습니다. 사전 안내를 신청해 두시면 원하시는 지역 일정이 정해지는 대로 먼저 연락드립니다.`],
    [`지금 진행 중인 기수에 들어갈 수는 없나요?`, `이미 개강한 기수는 신규 접수가 마감되었습니다. 최고경영자 코스는 12주 동안 같은 동기들과 함께 과정을 밟아 가는 교육이라 첫 주부터 시작하는 것이 원칙입니다. 빨리 시작하고 싶으시면 접수 중인 다른 지역 기수가 있는지 상담 때 함께 확인해 드립니다.`],
    [`사전 안내 신청에 비용이나 의무가 있나요?`, `없습니다. 일정·장소·교육비 안내를 받아 보시고, 그때 수강 여부를 정하시면 됩니다.`],
    [`다음 기수도 교육비가 같은가요?`, `교육비는 지역과 기수별 모집 요강에 따라 정해지므로 상담 때 안내드립니다. ${YEAR_LABEL} 지역별 교육비는 <a href="ceo.html">최고경영자 코스</a> 개강 일정표에서 참고하실 수 있습니다.`],
    [`회사에서 여러 명이 함께 듣거나 사내에 개설할 수 있나요?`, `가능합니다. 공개과정 기수를 기다리지 않고 회사·단체 일정에 맞춰 여는 맞춤 교육도 운영합니다. <a href="corporate.html">기업 맞춤 교육 안내</a>를 참고해 주세요.`],
  ];

  const body = `
<section class="section">
  <div class="wrap narrow">
    <p class="lead">${YEAR_LABEL} 데일카네기 공개과정은 ${new Date(Math.min(...SCHEDULE.map((r) => schedDate(r.open)).filter((t) => t != null))).getUTCMonth() + 1}월부터 전국에서 차례로 개강합니다. ${ceoPast.length ? `특히 최고경영자 코스는 ${ceoAll.length}개 기수 중 <b>${ceoPast.length}개 기수</b>가 이미 시작되어 신규 접수가 마감되었습니다.` : `최고경영자 코스 ${ceoAll.length}개 기수는 아직 개강 전이라 지금 접수할 수 있습니다.`}
    ${none ? "그다음 기수는" : "개강이 지난 과정은"} <b>${NEXT_TERM}</b>에 ${none ? "" : "다음 기수가 "}예정되어 있습니다.</p>
    <p class="past-notice"><strong>일정은 모집 상황에 따라 달라질 수 있습니다.</strong> 카네기 과정은 지역별 모집 인원과 신청 현황에 따라 개강일·요일·장소가 정해지거나 바뀌는 경우가 많습니다. 정확한 일정은 상담 때 개별로 안내드립니다.</p>
    <div class="fact-row">
      <div><span>다음 기수</span><strong>${NEXT_TERM} 지역별 개강 예정</strong></div>
      <div><span>지금 할 일</span><strong>사전 안내 신청 → 상담 시 일정 안내</strong></div>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">사전 안내는 이렇게 진행됩니다</h2>
    <div class="cycle-grid three">
      <div><span>STEP 1</span><strong>지금 문의 남기기</strong><p>상담 신청에서 문의 과정을 ‘${NEXT_TERM} 과정 사전 안내’로, 희망 지역을 골라 남겨 주세요.</p></div>
      <div><span>STEP 2</span><strong>상담으로 일정 안내</strong><p>희망 지역의 모집 상황에 맞춰 개강 예정일·요일·교육비를 담당자가 연락드려 안내합니다.</p></div>
      <div><span>STEP 3</span><strong>수강신청 · 등록</strong><p>수강신청 → 서류심사 → 결과 개별안내 → 등록완료 순으로 진행됩니다(약 1주일).</p></div>
    </div>
    <p style="margin-top:22px"><a class="btn btn-green" href="#consult">${NEXT_TERM} 사전 안내 신청 →</a></p>
  </div>
</section>

${open.length ? `<section class="section">
  <div class="wrap">
    <h2 class="sec-title">${none ? "지금" : "아직"} 접수 중인 과정</h2>
    <p class="sec-sub">${none ? "" : "개강이 지난 지역의 "}다음 기수까지 기다리기 어려우시면 아래 기수를 먼저 확인해 보세요. 접수는 교육 시작 일주일 전까지이며, 모집 상황에 따라 조기 마감되거나 일정이 바뀔 수 있습니다.</p>
    ${scheduleTable(open, { label: "접수 중인 과정" })}
  </div>
</section>` : ""}

${none ? "" : `<section class="section${open.length ? " alt" : ""}">
  <div class="wrap">
    <h2 class="sec-title">${YEAR_LABEL} 이미 개강한 과정</h2>
    <p class="sec-sub">아래 기수는 이미 개강했거나 수료를 마쳐 신규 접수가 마감되었습니다. 같은 지역의 다음 기수는 ${NEXT_TERM}에 예정되어 있습니다. 과정명을 누르면 지역 안내로 이동합니다.</p>
    ${scheduleTable(past, { label: `${YEAR_LABEL} 개강 완료 과정` })}
  </div>
</section>`}

<section class="section${none ? " alt" : ""}">
  <div class="wrap narrow">
    <h2 class="sec-title">기다리시는 동안 살펴보세요</h2>
    <div class="chip-grid">
      <a class="chip" href="ceo.html">최고경영자 코스 커리큘럼</a>
      <a class="chip" href="dcc.html">데일카네기 코스(DCC)</a>
      <a class="chip" href="reviews.html">수료생 후기</a>
      <a class="chip" href="ceo.html#alumni">지역별 동문 활동</a>
      <a class="chip" href="guide-ceo-network.html">CEO에게 좋은 모임이 필요한 이유</a>
      <a class="chip" href="youth-camp.html">청소년 리더십·소통 캠프</a>
    </div>
  </div>
</section>

<section class="section${none ? "" : " alt"}" id="faq">
  <div class="wrap narrow">
    <h2 class="sec-title">자주 묻는 질문</h2>
    ${faqListHtml(faq)}
  </div>
</section>

${consultSection({ course: "next-term" })}`;

  return page({
    file: "next-term.html",
    title: `${NEXT_TERM} 데일카네기 최고경영자 과정 사전 안내 | 다음 기수`,
    desc: `데일카네기 최고경영자 과정 ${NEXT_TERM} 기수 사전 안내 신청, 지역별 일정·교육비 상담, ${YEAR_LABEL} ${open.length && past.length ? "접수 중인 기수와 개강한 기수" : open.length ? "접수 중인 기수" : "개강한 기수"}.`,
    hero,
    body,
    crumbs: [{ label: "홈", href: "index.html" }, { label: "개강 일정", href: "index.html#schedule" }, { label: `${NEXT_TERM} 사전 안내` }],
    jsonld: [{ "@context": "https://schema.org", "@type": "WebPage", name: `${NEXT_TERM} 데일카네기 과정 사전 안내`, url: `${BASE_URL}/next-term.html`, inLanguage: "ko-KR" }, plainFaq(faq)],
  });
}

// ------------------------------------------------------------
// 청소년 리더십·소통 캠프 youth-camp.html (2026-10-15 사장님 — 청소년 과정·리더십·소통 캠프 문의가 많다)
//   카네기 청소년 리더십 과정(방학 2일 집중)을 부모님 눈높이로 안내하는 페이지 — 학교 장면 표·공동체역량 칸은 이 페이지에만 있다.
//   2026-11-17 본사 안내문(초6~고1, 2일 총 16시간, 77만 원)에 맞춰 다시 쓰고, 2026-12-09 새 모집 안내(2027 겨울방학 서울 01.18~01.19, 통학형)를 반영. 3일 흐름·'초·중·고'는 옛 자료.
//   ⚠ 공개 과정의 날짜·장소·수강료는 data.js SCHEDULE 의 youth 줄(안내문 값)만 쓴다. 단체 캠프와 다른 지역 일정은 지어내지 말고 "상담 시 안내"로 쓸 것
//   ⚠ 안내문 문장을 그대로 옮기지 않는다(모듈 이름·학교 장면 낱말만 같다) — 본사·지사가 다른 채널에 그대로 쓰는 자료다
// ------------------------------------------------------------
// 모듈마다 학교의 어느 장면에서 쓰이는지 (안내문 3면 '학교에서는' 칸)
const YOUTH_SCHOOL = [
  ["1일차", "M1 성공의 기초", "새 학년 목표를 세울 때"],
  ["1일차", "M2 비전 설정·용기 개발", "진로 활동을 하고 진로 발표를 준비할 때"],
  ["1일차", "M3 인간관계 증진", "새 반에서 친구를 사귈 때"],
  ["1일차", "M4 성취 인식", "수행평가를 돌아보고 내 강점을 말할 때"],
  ["2일차", "M5 걱정·스트레스 극복", "시험과 발표를 앞두고 불안할 때"],
  ["2일차", "M6 새로운 자아발견", "토론에서 내 의견을 말할 때"],
  ["2일차", "M7 칭찬 파워", "빠지는 사람 없이 모두가 참여하는 모둠을 만들 때"],
  ["2일차", "M8 비전 재설정·수료식", "다짐을 발표하고 실천 습관으로 이어 갈 때"],
];
// 학생부종합전형 공동체역량 4개 항목과 이어지는 모듈 (안내문 3면 — 출처와 '학생부는 교사가 학교 안에서 관찰해 작성' 단서를 반드시 함께 싣는다)
const YOUTH_COMMUNITY = [
  //   항목 이름 넷과 모듈 짝은 안내문 그대로, 설명은 새로 쓴 문장이다(안내문 설명을 옮기지 않는다)
  ["협업과 소통능력", "M3 · M6", "서로 다른 생각을 꺼내 놓고 하나의 결과물로 모아 가는 힘"],
  ["나눔과 배려", "M3 · M7", "내 말보다 상대 사정을 먼저 살피고 잘한 점을 알아봐 주는 힘"],
  ["성실성과 규칙준수", "M1 · M5", "정한 목표를 끝까지 가져가고, 걱정이 생겨도 제자리로 돌아오는 힘"],
  ["리더십", "M7 · M8", "친구의 좋은 점을 말해 주고 함께 갈 방향을 보여 주는 힘"],
];
function youthCampFaq() {
  const open = youthOpenRows();
  return [
    ["내성적이고 발표를 무서워하는 아이도 괜찮을까요?", "오히려 그런 친구들을 위한 과정입니다. 처음에는 자기소개처럼 짧고 쉬운 발표부터 시작하고, 발표가 끝날 때마다 잘한 점을 먼저 찾아 칭찬하는 방식으로 진행합니다. 작은 성공을 여러 번 겪으면서 ‘말해도 괜찮구나’를 몸으로 익히게 됩니다."],
    ["몇 학년이 함께 수업을 듣나요?", open.some((x) => x.quota)
      ? `초등 6학년부터 고등 1학년까지가 대상이고, ${open.filter((x) => x.quota).map((x) => `${youthSeasonLabel(x)} 과정의 정원은 ${x.quota}명`).join(", ")}입니다. 반 편성은 신청 인원에 따라 정해지므로 상담 때 자녀 학년을 알려 주시면 함께 안내드립니다.`
      : "초등 6학년부터 고등 1학년까지가 대상입니다. 반 편성은 신청 인원에 따라 정해지므로 상담 때 자녀 학년을 알려 주시면 함께 안내드립니다."],
    ["일정·장소·수강료는 어떻게 되나요?", open.length
      ? `${open.map((x) => `${youthSeasonLabel(x)} 과정은 ${youthDatesLong(x)} ${daysWord(x)}${x.time ? `, 매일 ${x.time}에` : ""} ${REGIONS[x.region].name} ${REGIONS[x.region].venue.replace(/\s*\(.*$/, "")}에서 열립니다.${x.fee != null ? ` 수강료는 ${feeMan(x.fee)}입니다.` : ""}${x.meal ? ` 점심은 ${daysWord(x)} 모두 제공됩니다.` : ""}${x.quota ? ` 정원 ${x.quota}명이 차면 접수를 마감합니다.` : ""}`).join(" ")} 그 밖의 지역과 단체 캠프는 신청 인원에 따라 일정과 장소가 정해져 상담 때 안내드립니다.`
      : "방학 공개 과정의 일정과 장소, 수강료는 모집이 시작될 때 정해집니다. 지금은 접수 중인 과정이 없어, 상담 신청에서 ‘청소년 리더십·소통 캠프’를 고르고 자녀 학년과 희망 지역을 남겨 주시면 일정이 나오는 대로 안내드립니다."],
    // 이름이 '캠프'라 숙박을 묻는다 — 통학형(data.js commute)으로 확정된 기수가 접수 중일 때만 답한다 (2026-12-09 본사 새 모집 안내)
    ...(open.some((x) => x.commute) ? [["캠프면 자고 오는 건가요?", `자고 오지 않습니다. ${open.filter((x) => x.commute).map((x) => `${youthSeasonLabel(x)} 과정은 아침에 강의장으로 와서 저녁에 집으로 돌아가는 통학형${x.hours ? `이고, 수업은 ${hoursText(x)}입니다` : "입니다"}`).join(". ")}. 부모님은 첫날과 둘째 날 시작 시각에 맞춰 보내 주시면 됩니다.`]] : []),
    ["수료증이 나오나요?", "네. 이틀을 모두 참여하고 마지막 시간의 비전 발표를 마친 학생은 미국 본사가 인증한 데일카네기 공식 수료증을 받습니다."],
    ["학교·학원·회사 단위로 캠프를 열 수 있나요?", "가능합니다. 청소년 데일카네기 교육은 기업과 공공기관이 임직원 자녀를 위해 도입해 온 프로그램이며, 학교·단체 일정에 맞춘 단체 캠프도 상담으로 설계합니다."],
    ["성인 데일카네기 과정과 무엇이 같고 무엇이 다른가요?", "자신감·인간관계·커뮤니케이션·리더십이라는 원칙은 성인 과정과 같습니다. 다만 학교생활·친구 관계·가족·진로처럼 청소년의 일상에서 바로 써먹을 수 있는 장면으로 바꾸어 다룹니다."],
  ];
}

function buildYouthCamp() {
  const c = COURSES.youth;
  const d = DETAIL.youth;
  // 접수 중인 청소년 기수(2026-12-09 기준 서울 01.18~01.19) — 있으면 날짜·수강료를 보여 주고, 개강 뒤 빌드에서는 '상담 시 안내'로 돌아간다
  const youthOpen = youthOpenRows();
  const YOUTH_CAMP_FAQ = youthCampFaq();
  const hero = `<section class="hero hero-course">
  <div class="wrap hero-inner">
    <p class="hero-kicker">YOUTH CAMP · ${esc(c.eng)}</p>
    <h1>청소년 리더십·소통 캠프</h1>
    <p class="hero-sub">자신감 · 소통 · 리더십. 이틀 동안 직접 말하고, 듣고, 이끌어 보는 ${esc(c.name)}</p>
    <div class="hero-actions"><a class="btn btn-gold" href="#consult">캠프 상담 신청</a><a class="btn btn-line" href="youth.html">과정 소개 · 8개 모듈</a></div>
  </div>
</section>`;

  const body = `
<section class="section">
  <div class="wrap narrow">
    <p class="lead">요즘 부모님들의 문의는 비슷합니다. “아는 건 많은데 사람들 앞에서는 말을 못 해요.” “친구 관계 때문에 자주 힘들어해요.” “반장이 됐는데 어떻게 이끌어야 할지 몰라요.”
    청소년 리더십·소통 캠프는 1912년부터 이어 온 데일카네기 원칙으로, 이런 고민을 <b>설명이 아니라 연습</b>으로 풀어 가는 방학 집중 과정입니다. 정식 이름은 ${esc(c.name)}입니다.</p>
    <div class="fact-row">
      <div><span>기간</span><strong>${c.duration}</strong></div>
      <div><span>대상</span><strong>${c.target}</strong></div>
    </div>
    ${youthOpen.map((x) => `<div data-live-until="${isoDay(schedDate(x.open))}"><p class="lead lu-open" style="margin-top:18px"><b>다가오는 일정</b> ${REGIONS[x.region].name} ${youthDates(x)} ${x.weeks}${x.fee != null ? `, 수강료 ${feeMan(x.fee)}` : ""}. <a href="#admission">모집 안내 보기 →</a></p></div>`).join("\n    ")}
  </div>
</section>

${youthAdmissionHtml()}

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">이런 고민이 있는 가정에 권합니다</h2>
    <div class="cycle-grid">
      <div><span>발표</span><strong>발표 시간이 두려운 아이</strong><p>수행평가·조별 발표 때마다 긴장해서 아는 것도 말하지 못합니다.</p></div>
      <div><span>관계</span><strong>친구 관계가 어려운 아이</strong><p>먼저 다가가기 어렵거나, 작은 갈등에도 쉽게 상처받습니다.</p></div>
      <div><span>방향</span><strong>목표가 흐릿한 아이</strong><p>공부는 하는데 왜 하는지 모르고, 스스로 정한 목표가 없습니다.</p></div>
      <div><span>리더</span><strong>리더 역할이 처음인 아이</strong><p>반장·학생회·동아리 대표를 맡았지만 친구들을 이끄는 법을 모릅니다.</p></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <h2 class="sec-title">캠프의 세 가지 축</h2>
    <div class="cycle-grid three">
      <div><span>01 · LEADERSHIP</span><strong>리더십</strong><p>남에게 끌려가지 않고 스스로 비전을 세우는 것에서 시작해, 칭찬으로 친구들의 마음을 움직이는 데까지 나아갑니다.</p></div>
      <div><span>02 · COMMUNICATION</span><strong>소통 · 커뮤니케이션</strong><p>상대의 말을 끝까지 듣는 경청, 내 생각을 숨기지 않고 분명하게 전하는 법을 친구들과 함께 연습합니다.</p></div>
      <div><span>03 · CONFIDENCE</span><strong>자신감 · 발표</strong><p>이틀 동안 여러 번 앞에 나와 말합니다. 짧은 자기소개에서 시작해 마지막 모듈에서는 자신의 비전을 발표합니다.</p></div>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">이틀 동안 배우는 것, 학교에서 쓰이는 곳</h2>
    <p class="sec-sub">첫날은 나 자신을, 둘째 날은 다른 사람과의 관계를 다룹니다. 여덟 모듈은 저마다 학교생활의 한 장면과 이어집니다.</p>
    <p class="table-hint">← 옆으로 밀면 학교 장면 칸이 이어집니다</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="청소년 리더십·소통 캠프 모듈과 학교 장면 표"><table class="curri">
      <thead><tr><th>구분</th><th>모듈</th><th>학교에서는</th></tr></thead>
      <tbody>
        ${YOUTH_SCHOOL.map(([day, m, where]) => `<tr><td class="td-week">${day}</td><td>${m}</td><td>${where}</td></tr>`).join("\n        ")}
      </tbody>
    </table></div>
    <p class="sec-sub" style="margin-top:14px">모듈마다 무엇을 배우는지는 <a href="youth.html">${esc(c.name)} 소개</a>의 커리큘럼에 있습니다.</p>
  </div>
</section>

<section class="section">
  <div class="wrap two-col">
    <div>
      <h2 class="sec-title-sm">카네기식 수업은 이렇게 다릅니다</h2>
      <ul class="check-list">
        <li>듣는 시간보다 직접 말하고 해 보는 시간이 깁니다</li>
        <li>지적보다 잘한 점을 먼저 찾아 주는 칭찬 중심 피드백</li>
        <li>작은 성공 경험을 여러 번 쌓아 자신감을 만듭니다</li>
        <li>배운 원칙을 집·학교에서 써 보는 실천 과제</li>
      </ul>
    </div>
    <div>
      <h2 class="sec-title-sm">캠프를 마치면 이렇게 달라집니다</h2>
      <ul class="check-list gold">${d.goals.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">입시에서 말하는 공동체역량과 맞닿아 있습니다</h2>
    <p class="sec-sub">다섯 대학이 함께 연구해 내놓은 학생부종합전형 공통 평가 요소(2022)에서 공동체역량은 네 항목으로 나뉩니다. 이 과정의 모듈은 그 네 항목과 같은 방향의 힘을 기릅니다.</p>
    <div class="cycle-grid">
      ${YOUTH_COMMUNITY.map(([t, m, p]) => `<div><span>${m}</span><strong>${t}</strong><p>${p}</p></div>`).join("\n      ")}
    </div>
    <p class="table-note">공동체역량 네 항목은 건국대·경희대·연세대·중앙대·한국외대 공동연구 「학생부종합전형 공통 평가요소 및 평가항목」(2022)에 따른 것입니다. 학생부는 선생님이 학교 안에서 직접 관찰한 내용으로 작성하므로, 과정에서 익힌 것을 학교생활에서 써 보는 일이 중요합니다.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <h2 class="sec-title">학년마다 와닿는 지점이 다릅니다</h2>
    <div class="cycle-grid three">
      <div><span>초등 6학년</span><strong>표현하는 즐거움</strong><p>친구들 앞에서 말하는 경험을 놀이처럼 즐기고, 칭찬과 인사 같은 관계의 기본을 몸에 익힙니다.</p></div>
      <div><span>중학생</span><strong>관계와 자기 이해</strong><p>친구 관계와 감정이 복잡해지는 시기, 경청과 감정 조절, 긍정적인 자아상을 다지는 데 힘을 줍니다.</p></div>
      <div><span>고등 1학년</span><strong>비전과 리더십</strong><p>진로 목표를 스스로 정리하고, 발표와 토론, 학생회 활동에 필요한 설득력과 리더십을 키웁니다.</p></div>
    </div>
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title">이런 형태로 운영합니다</h2>
    <div class="perk-grid">
      <div><span>01</span><strong>방학 공개 과정</strong><p>방학에 개인 신청으로 참여하는 2일 집중 과정입니다. ${youthOpen.length ? `${youthOpen.map((x) => `${youthSeasonLabel(x)}에는 ${REGIONS[x.region].name}에서 ${youthDates(x)}에 열립니다`).join(", ")}.` : "다음 방학 과정은 일정이 정해지는 대로 상담으로 안내드립니다."}</p></div>
      <div><span>02</span><strong>기업·공공기관 임직원 자녀 캠프</strong><p>기업과 공공기관이 임직원 복지로 도입해 온 형태입니다. 기관 일정과 인원에 맞춰 개설합니다.</p></div>
      <div><span>03</span><strong>학교·학원·단체 맞춤 캠프</strong><p>학생회·동아리·학급 단위로 리더십·소통 캠프를 열 수 있습니다. 대상 학년과 목표에 맞춰 상담으로 설계합니다.</p></div>
      <div><span>04</span><strong>다른 지역은 상담으로</strong><p>공개 과정이 열리지 않는 지역과 단체 캠프는 신청 인원에 따라 일정·장소가 정해집니다. 자녀 학년과 희망 지역을 남겨 주시면 상담으로 안내드립니다.</p></div>
    </div>
    <p style="margin-top:22px"><a class="btn btn-green" href="#consult">캠프 상담 신청 →</a></p>
  </div>
</section>

<section class="section" id="faq">
  <div class="wrap narrow">
    <h2 class="sec-title">학부모님이 자주 묻는 질문</h2>
    ${faqListHtml(YOUTH_CAMP_FAQ)}
  </div>
</section>

<section class="section alt">
  <div class="wrap">
    <h2 class="sec-title-sm">지역별 청소년 과정 안내</h2>
    <div class="chip-grid">
      ${Object.keys(REGIONS).map((s) => `<a class="chip" href="${comboFile(s, "youth")}">${REGIONS[s].name}</a>`).join("\n")}
    </div>
  </div>
</section>

${consultSection({ course: "youth-camp" })}`;

  return page({
    file: "youth-camp.html",
    // 접수 중인 기수가 있으면 그 방학 이름을 앞세운다(개강 뒤 재빌드에서 빠진다). 과정 정식 이름은 youth.html 제목에 있다 (2026-12-09)
    title: youthOpen.length ? `청소년 리더십·소통 캠프 | ${youthSeasonLabel(youthOpen[0])} ${REGIONS[youthOpen[0].region].name} ${youthOpen[0].weeks} 과정` : `청소년 리더십·소통 캠프 | ${c.name} 방학 2일`,
    // 설명문은 검색어를 앞에, 사실을 명사로 끊어서 (2026-10-02 규칙). 접수 중인 기수가 있으면 날짜·수강료를 적는다 — 개강 뒤 재빌드에서 빠진다
    desc: youthOpen.length
      ? `청소년 리더십·소통 캠프, 발표·모둠 과제·친구 관계 연습, ${youthOpen.map((x) => `${youthSeason(x)} ${x.open}~${x.close} ${REGIONS[x.region].name}`).join("·")}, 초6~고1${youthOpen[0].fee != null ? `, 수강료 ${feeMan(youthOpen[0].fee)}` : ""}, 상담 신청.`
      : "청소년 리더십·소통 캠프, 발표·모둠 과제·친구 관계 연습, 초6~고1 방학 2일 과정, 수료증 발급, 일정은 상담 시 안내.",
    hero,
    body,
    crumbs: [{ label: "홈", href: "index.html" }, { label: "과정 안내", href: "index.html#courses" }, { label: c.name, href: "youth.html" }, { label: "리더십·소통 캠프" }],
    jsonld: [{
      "@context": "https://schema.org",
      "@type": "Course",
      name: "청소년 리더십·소통 캠프",
      description: "자신감·소통·리더십을 이틀 동안 직접 연습하는 데일카네기 청소년 방학 집중 과정",
      provider: { "@type": "Organization", name: "데일카네기코리아", telephone: BRANCH.hq.tel },
    }, plainFaq(YOUTH_CAMP_FAQ)],
  });
}

const pages = [];
pages.push(buildIndex());
pages.push(buildCorporate());
for (const t of TOPICS) pages.push(buildTopic(t));
pages.push(buildAbout());
pages.push(buildNextTerm());
pages.push(buildYouthCamp());
pages.push(buildReviews());
pages.push(buildGuideIndex());
for (const g of GUIDES) pages.push(buildGuideArticle(g));
for (const k of Object.keys(COURSES)) pages.push(buildCourse(k));
for (const slug of Object.keys(REGIONS)) pages.push(buildRegion(slug));
for (const slug of Object.keys(REGIONS)) for (const k of COMBO_COURSES) pages.push(buildCombo(slug, k));
pages.push(build404());

for (const p of pages) fs.writeFileSync(path.join(OUT, p.file), p.html);
// 문의 남기기 — pages 밖에서 따로 쓴다(사이트맵·RSS·페이지 수에 들어가지 않게, 2026-12-03)
const ASK = buildAsk();
fs.writeFileSync(path.join(OUT, ASK.file), ASK.html);
fs.writeFileSync(path.join(OUT, "style.css"), CSS);

// assets 복사
const assetsSrc = path.join(__dirname, "assets");
const assetsDst = path.join(OUT, "assets");
fs.mkdirSync(assetsDst, { recursive: true });
for (const f of fs.readdirSync(assetsSrc)) fs.copyFileSync(path.join(assetsSrc, f), path.join(assetsDst, f));

// sitemap + robots
const urls = pages.filter((p) => p.file !== "404.html").map((p) => `<url><loc>${BASE_URL}/${p.file === "index.html" ? "" : p.file}</loc><lastmod>${p.lastmod}</lastmod></url>`).join("\n");
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
// 파비콘 파일 — 네이버·구글은 data: 주소로 넣은 아이콘을 수집하지 못해 검색·광고에 지구본으로 나온다(2026-10-01). 실제 파일을 루트에 둔다
for (const f of fs.readdirSync(path.join(__dirname, "favicon"))) fs.copyFileSync(path.join(__dirname, "favicon", f), path.join(OUT, f));
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${BASE_URL}/sitemap.xml`);
fs.writeFileSync(path.join(OUT, "CNAME"), BASE_URL.replace(/^https?:\/\//, ""));
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

// IndexNow 키 검증 파일 (제출 크론은 sangsang-workers에서 매일 실행)
const INDEXNOW_KEY = "5e5ad86af25533efae3948773b676a6c";
fs.writeFileSync(path.join(OUT, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);

// rss.xml — 네이버 서치어드바이저 제출용 (항목 추가 시 pubDate는 고정 날짜로 기입)
const RSS_ITEMS = [
  // 홈 항목은 하나만 둔다 — 일정이 새 학기로 바뀌면 제목·날짜·설명을 같이 고친다(제목만 바뀌면 옛 날짜에 새 학기 이름이 붙는다, 2026-12-09)
  { title: "2027 상반기 데일카네기 공개과정 전국 개강 일정과 수강료", link: `${BASE_URL}/`, date: "Wed, 09 Dec 2026 09:00:00 +0900", desc: "최고경영자 코스와 차세대 경영자 과정, 데일카네기 코스(DCC) 2027 상반기 지역별 개강일·기간·수강료. 대구 1.11, 서울 1.12, 광주 1.19, 부산 1.26, 울산 1.28 개강. 일정은 바뀔 수 있어 상담 때 다시 안내드립니다." },
  ...REVIEWS.map((rv, i) => ({
    title: `[수강 후기] ${rv.title}`,
    link: `${BASE_URL}/reviews.html`,
    // 요일을 고정 문자열로 쓰면 날짜와 어긋난다(14~19일이 모두 'Mon'이었다, 11-10 점검 A2-5) — 칼럼 항목처럼 계산한다
    date: new Date(`2026-07-${String(13 + i).padStart(2, "0")}T09:00:00+09:00`).toUTCString(),
    desc: rv.excerpt,
  })),
  ...GUIDES.map((g) => ({
    title: `[리더십 칼럼] ${g.title}`,
    link: `${BASE_URL}/${g.slug}.html`,
    date: new Date(g.date + "T09:00:00+09:00").toUTCString(),
    desc: g.desc,
  })),
  { title: `${NEXT_TERM} 데일카네기 과정 사전 안내`, link: `${BASE_URL}/next-term.html`, date: "Thu, 15 Oct 2026 09:00:00 +0900", desc: `데일카네기 최고경영자 과정 ${NEXT_TERM} 기수 사전 안내 신청. 일정은 모집 상황에 따라 상담 시 안내드립니다.` },
  { title: "청소년 리더십·소통 캠프 안내", link: `${BASE_URL}/youth-camp.html`, date: "Thu, 15 Oct 2026 09:00:00 +0900", desc: "자신감·소통·리더십을 이틀 동안 직접 연습하는 데일카네기 청소년 방학 집중 과정." },
  // 2026-11-17 본사 안내문 반영 소식 — 날짜가 붙은 공지라 개강 뒤에도 그대로 둔다(다음 방학 과정은 새 항목으로)
  //   2026-12-02 본사가 일정을 2027.01.18~01.19 로 조정한다고 알려 와 이 항목의 날짜도 바꿨다(틀린 날짜를 남기지 않는다).
  //   2026-12-09 본사 새 모집 안내(2027 겨울방학·통학형)로 이름과 날짜를 맞췄다
  { title: "2027 겨울방학 카네기 청소년 리더십 과정 모집 안내 (서울 1.18~1.19)", link: `${BASE_URL}/youth.html`, date: "Wed, 09 Dec 2026 09:00:00 +0900", desc: "초6~고1 대상 통학형 2일 과정, 하루 8시간씩 총 16시간. 2027년 1월 18일(월)~19일(화) 서울 데일카네기코리아 본원, 정원 20명, 수강료 77만 원, 2일 모두 중식 제공, 미국 본사 인증 공식 수료증." },
  { title: "[기업교육] 기업 맞춤 교육 안내 — 진단에서 시작하는 사내교육", link: `${BASE_URL}/corporate.html`, date: "Sat, 05 Sep 2026 09:00:00 +0900", desc: "팀장 교육, 성과관리·코칭·피드백, 협업·소통, 조직문화·변화관리, 세일즈까지 150여 개 모듈로 회사마다 다르게 설계하는 데일카네기 기업교육." },
  ...TOPICS.map((t) => ({
    title: `[기업교육] ${t.h1 || t.keyword}`,
    link: `${BASE_URL}/${t.slug}.html`,
    date: new Date((t.date || "2026-09-05") + "T09:00:00+09:00").toUTCString(),
    desc: t.desc,
  })),
];
const rssItems = RSS_ITEMS.map((it) => `  <item>
    <title>${esc(it.title)}</title>
    <link>${it.link}</link>
    <guid isPermaLink="false">${it.link}#${esc(it.title)}</guid>
    <pubDate>${it.date}</pubDate>
    <description>${esc(it.desc)}</description>
  </item>`).join("\n");
fs.writeFileSync(path.join(OUT, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>카네기코스 — 데일카네기 공개과정 안내</title>
  <link>${BASE_URL}</link>
  <description>데일카네기 최고경영자 코스·데일카네기 코스 등 전국 공개과정 개강 일정과 수강 후기</description>
  <language>ko</language>
${rssItems}
</channel>
</rss>`);

console.log(`생성 완료: ${pages.length - 1}개 페이지 + 404.html + ask.html + style.css + sitemap.xml + robots.txt → docs/`);
if (!FORM_ENDPOINT) console.warn("⚠ FORM_ENDPOINT가 비어 있습니다 — 상담 양식이 데모 모드입니다. gas-form.gs 배포 후 data.js에 /exec 주소를 넣고 재생성하세요.");

// 검색 결과 설명문 길이 맞춤 (2026-10-02 사장님 지시 "너무 긴 설명이라 잘리는 것 수정").
// 네이버는 80자 안팎에서 자른다. 글 중간에서 끊기지 않게 문장 단위로 줄이고,
// 첫 문장부터 길면 쉼표·가운뎃점·줄표 자리에서 끊는다. 85자 이하는 그대로 둔다.
function fitDesc(raw, max = 85) {
  const s = String(raw || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const sents = s.split(/(?<=[.?!])\s+/);
  let out = "", k = 0;
  for (; k < sents.length; k++) {
    const next = out ? out + " " + sents[k] : sents[k];
    if (next.length > max) break;
    out = next;
  }
  if (out.length >= 45) return out;
  // 남은 첫 문장을 구절 단위로 덧붙인다
  const room = max - (out ? out.length + 1 : 0);
  const parts = sents[k].split(/(?<=[,·—])\s+|\s+(?=[—(])/);
  let cl = "";
  for (const p of parts) {
    const next = cl ? cl + " " + p : p;
    if (next.length > room) break;
    cl = next;
  }
  cl = cl.replace(/[\s,·—(]+$/, "");
  // 괄호가 열린 채 끊겼으면 그 괄호 앞까지 물린다
  while ((cl.match(/\(/g) || []).length > (cl.match(/\)/g) || []).length) cl = cl.slice(0, cl.lastIndexOf("(")).replace(/[\s,·—]+$/, "");
  // 조사로 끝나 말이 끊기거나 너무 짧은 구절은 붙이지 않는다
  if (out.length >= 30 && (cl.length < 15 || /(과|와|의|을|를|이|가|에|는|은|도|로|고|며)$/.test(cl))) return out;
  if (cl.length < 15) return out || s.slice(0, max).replace(/\s+\S*$/, "");
  if (!/[.?!]$/.test(cl)) cl += ".";
  return out ? out + " " + cl : cl;
}
