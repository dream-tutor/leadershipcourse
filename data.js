// ============================================================
// 데일카네기 공개과정 사이트 데이터
// 매년 이 파일의 SCHEDULE(개강 일정)만 갱신하고 `node build.js` 실행
// ============================================================

// 사이트가 올라갈 도메인 (sitemap/og 태그용)
const BASE_URL = "https://leadershipcourse.co.kr";
// 일정표(SCHEDULE)가 다루는 해. 개강일 "MM.DD"는 이 해의 날짜로 읽는다(../site2/lib-dates.js).
//   해를 넘겨 여는 기수가 섞이면 그 줄에 year: 2028 처럼 따로 적는다
const SCHEDULE_YEAR = 2027;
// 화면에 쓰는 일정 이름 — "2027년 개강 일정"처럼 뒤에 낱말이 붙는다
const YEAR_LABEL = "2027년";
// 일정표의 기수가 거의 다 개강했을 때(연말) 앞세우는 다음 일정의 이름 — 사전 안내 띠·사전 안내 페이지가 쓴다.
//   다음 해 일정은 아직 정해지지 않았으므로 '예정되어 있다'고 단정하는 문장에는 쓰지 않는다.
//   다음 해 일정표를 넣을 때 SCHEDULE·SCHEDULE_YEAR·YEAR_LABEL 과 함께 바꿀 것
const NEXT_TERM = "2028년";
// 상담 폼 '문의 과정'의 사전 안내 선택지 — 두 사이트가 같은 글자를 쓴다(같은 시트에 쌓인다)
const NEXT_OPTION = "다음 기수 사전 안내";

// 상담 신청 접수 GAS 웹앱 URL — gas-form.gs를 script.google.com에 배포 후 /exec 주소를 붙여넣을 것
// 비어 있으면 빌드 시 경고가 출력되고, 폼은 데모 모드(시트 기록 없이 완료 화면)로 동작
const FORM_ENDPOINT = "https://script.google.com/macros/s/AKfycbwM_RUWCIPUWOAheguPujsuIAQ_XcxshA7SIbkLr_IBmOCalGZQI-B3qoZCXZsyeUrB/exec";

// 따라다니는 전화 상담 버튼 번호 (2026-09-17)
//   2026-11-30 뺐다가 2026-12-03 되살렸다 — PC 는 t.js 가 누를 때 번호 창을 띄운다
// ※ 아래 BRANCH의 지사 대표번호(본문 안내·JSON-LD)와는 별개
const PHONE = { display: "010-2635-5114", tel: "01026355114" };

// ------------------------------------------------------------
// 개강 일정 (2027년 연간) — 개강일순으로 적는다
// course: 과정 코드 / region: 지역 slug / gi: 기수
// open 은 "MM.DD" 이고 연도는 위의 SCHEDULE_YEAR 다.
//   "3월 중"처럼 달만 정해진 기수는 일정 문의로 표시되고, 그 달이 지나면 개강한 것으로 처리된다 — 날짜가 정해지면 바로 채울 것
// close 는 화면에 표기하지 않는다('종료' 상태 계산에만 사용). 개강일보다 앞선 날짜는 이듬해로 읽는다
// weeks·day 가 비어 있으면 기간·요일을 적지 않는다
// feeEst: true 는 수강료가 아직 정해지지 않은 기수 — 금액 대신 '추후 확정'이라고만 적고 구조화 데이터(Offer)에도 넣지 않는다
// track: 같은 과정 코드 안에서 기수를 따로 세는 갈래(차세대 경영자 과정). 같은 지역의 다음 기수를 찾을 때 구분한다
// 개강이 많이 남은 기수는 빌드와 페이지 스크립트가 '예정'으로 표시한다 — 기준 일수는 ../site2/lib-dates.js 의 PLAN_DAYS
// 이미 개강한 기수는 지우지 않아도 된다 — 빌드·접속 시점 기준으로 '개강 완료'로 바뀐다
// 일정이 바뀌면 이 표를 고치고 두 사이트를 다시 빌드한다(site2 test-dates.js 의 기대값도 같이 볼 것)
// ------------------------------------------------------------
const SCHEDULE = [
  { name: "대구 CEO",             course: "ceo",   region: "daegu",         gi: "89",  open: "01.11", close: "04.12", day: "월",        weeks: "12주", fee: 2900000 },
  { name: "서울 CEO",             course: "ceo",   region: "seoul",         gi: "104", open: "01.12", close: "04.13", day: "화",        weeks: "12주", fee: 4000000, time: "17:00~21:00", includes: "美 데일카네기 인증 수료증 · 교육/훈련비 일체 · 미국 인증 트레이너 강의 & 경영(자) 코칭 · 저녁 만찬(석식) · 워크숍 세미나(1박 2일) · 시스템 다이어리 (부가세 포함)" },
  { name: "전북 차세대 경영자",   course: "ceo",   region: "jeonbuk",       gi: "12",  open: "01.12", close: "05.04", day: "화",        weeks: "20주", fee: 3800000, variant: "차세대 경영자 과정", track: "nextgen" },
  // 청소년 과정: time·hours·quota·meal·cert·commute(통학형)·sibling(형제·자매 동반 등록 할인율 %)은 두 사이트의 모집 안내 칸이 읽는다.
  //   이 칸들이 있는 기수만 모집 요강(시간·정원·장소 등)을 싣고, 없는 기수는 날짜·수강료만 '예정'으로 안내한다.
  //   open·close·day('월·화' 꼴)·weeks('2일' 꼴)는 꼭 채운다 — 날짜 문장이 이 값을 그대로 읽는다.
  { name: "서울 청소년",          course: "youth", region: "seoul",         gi: "",    open: "01.18", close: "01.19", day: "월·화",     weeks: "2일", fee: 770000, time: "09:00~18:00", hours: 16, commute: true, quota: 20, meal: "2일 모두 중식 제공", cert: "미국 본사 인증 공식 수료증", sibling: 10, variant: "초6~고1 대상" },
  { name: "광주 CEO",             course: "ceo",   region: "gwangju",       gi: "65",  open: "01.19", close: "04.13", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "부산 CEO",             course: "ceo",   region: "busan",         gi: "79",  open: "01.26", close: "04.20", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "울산 CEO",             course: "ceo",   region: "ulsan",         gi: "66",  open: "01.28", close: "04.22", day: "목",        weeks: "12주", fee: 2750000 },
  { name: "창원 CEO",             course: "ceo",   region: "changwon",      gi: "62",  open: "02.16", close: "05.04", day: "화",        weeks: "12주", fee: 2700000 },
  { name: "광명 CEO",             course: "ceo",   region: "gwangmyeong",   gi: "58",  open: "02.17", close: "05.12", day: "수",        weeks: "12주", fee: 2900000, time: "18:00~22:00" },
  { name: "광주하남 CEO",         course: "ceo",   region: "gwangju-hanam", gi: "52",  open: "02.23", close: "05.11", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "상주 CEO",             course: "ceo",   region: "sangju",        gi: "22",  open: "02.23", close: "04.20", day: "화",        weeks: "12주", fee: 1550000 },
  { name: "서울 DCC",             course: "dcc",   region: "seoul",         gi: "",    open: "02.25", close: "04.15", day: "목",        weeks: "8주", fee: 1300000 },
  { name: "용인 CEO",             course: "ceo",   region: "yongin",        gi: "59",  open: "02.25", close: "05.20", day: "목",        weeks: "12주", fee: 2900000, time: "저녁" },
  { name: "대구 HIP",             course: "hip",   region: "daegu",         gi: "10",  open: "03.03", close: "03.31", day: "수",        weeks: "5주", fee: 1300000 },
  { name: "수원 CEO",             course: "ceo",   region: "suwon",         gi: "68",  open: "03.04", close: "06.03", day: "목",        weeks: "12주", fee: 2900000, time: "18:00~22:00" },
  { name: "포항 CEO",             course: "ceo",   region: "pohang",        gi: "29",  open: "03.04", close: "05.27", day: "목",        weeks: "12주", fee: 1980000 },
  { name: "전북 CEO",             course: "ceo",   region: "jeonbuk",       gi: "50",  open: "03.04", close: "07.01", day: "목",        weeks: "20주", fee: 3800000 },
  { name: "화성오산 CEO",         course: "ceo",   region: "hwaseong-osan", gi: "43",  open: "03.08", close: "05.31", day: "월",        weeks: "12주", fee: 2900000, time: "저녁" },
  { name: "대전 CEO",             course: "ceo",   region: "daejeon",       gi: "53",  open: "03.09", close: "05.25", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "부산 DCC",             course: "dcc",   region: "busan",         gi: "116", open: "03.10", close: "04.28", day: "수",        weeks: "8주", fee: 1300000 },
  { name: "서울 CEO",             course: "ceo",   region: "seoul",         gi: "105", open: "03.11", close: "06.03", day: "목",        weeks: "12주", fee: 4000000 },
  { name: "시흥 CEO",             course: "ceo",   region: "siheung",       gi: "65",  open: "03.11", close: "06.10", day: "목",        weeks: "12주", fee: 2900000, time: "저녁" },
  { name: "고양 CEO",             course: "ceo",   region: "goyang",        gi: "55",  open: "03.15", close: "06.14", day: "월",        weeks: "12주", fee: 2900000, time: "저녁" },
  { name: "진주 CEO",             course: "ceo",   region: "jinju",         gi: "76",  open: "03.15", close: "06.07", day: "월",        weeks: "12주", fee: 2700000 },
  { name: "인천 CEO",             course: "ceo",   region: "incheon",       gi: "",    open: "03.17", close: "06.02", day: "수",        weeks: "12주", fee: 2900000 },
  { name: "여수 CEO",             course: "ceo",   region: "yeosu",         gi: "5",   open: "03.18", close: "06.10", day: "목",        weeks: "12주", fee: 2750000 },
  { name: "천안아산 CEO",         course: "ceo",   region: "cheonan-asan",  gi: "17",  open: "03.30", close: "06.15", day: "화",        weeks: "12주", fee: 2600000 },
  // 개강일이 달만 정해진 기수 — 날짜가 정해지면 open·close·day 를 채운다
  { name: "이천여주양평 CEO",     course: "ceo",   region: "icheon",        gi: "52",  open: "3월 중", close: "",      day: "",          weeks: "12주", fee: 2900000 },
  { name: "서울 LTR",             course: "ltm",   region: "seoul",         gi: "",    open: "04.07", close: "05.26", day: "수",        weeks: "7주", fee: 1500000 },
  { name: "구미 CEO",             course: "ceo",   region: "gumi",          gi: "23",  open: "04.07", close: "06.30", day: "수",        weeks: "12주", fee: null, feeEst: true },
  { name: "서울 DYLP",            course: "dylp",  region: "seoul",         gi: "",    open: "04.08", close: "04.09", day: "목·금",     weeks: "2일", fee: 990000 },
  { name: "대구 CEO",             course: "ceo",   region: "daegu",         gi: "90",  open: "05.10", close: "07.26", day: "월",        weeks: "12주", fee: 2900000 },
  { name: "서울 CEO",             course: "ceo",   region: "seoul",         gi: "106", open: "05.11", close: "08.03", day: "화",        weeks: "12주", fee: 4000000 },
  { name: "전북 차세대 경영자",   course: "ceo",   region: "jeonbuk",       gi: "13",  open: "05.11", close: "08.31", day: "화",        weeks: "20주", fee: 3800000, variant: "차세대 경영자 과정", track: "nextgen" },
  { name: "광주 CEO",             course: "ceo",   region: "gwangju",       gi: "66",  open: "05.17", close: "08.09", day: "월",        weeks: "12주", fee: 2900000 },
  { name: "부산 HIP",             course: "hip",   region: "busan",         gi: "",    open: "05.19", close: "06.09", day: "수",        weeks: "4주", fee: 1500000 },
  { name: "서울 HIP",             course: "hip",   region: "seoul",         gi: "",    open: "05.20", close: "05.21", day: "목·금",     weeks: "2일", fee: 1500000 },
  { name: "대구 DCC",             course: "dcc",   region: "daegu",         gi: "",    open: "05.25", close: "07.13", day: "화",        weeks: "8주", fee: 1300000 },
  { name: "부산 CEO",             course: "ceo",   region: "busan",         gi: "80",  open: "05.25", close: "08.17", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "울산 CEO",             course: "ceo",   region: "ulsan",         gi: "67",  open: "05.27", close: "08.26", day: "목",        weeks: "12주", fee: 2750000 },
  // 기간·요일이 정해지지 않은 기수 — weeks·day 를 비워 둔다
  { name: "포항 HIP",             course: "hip",   region: "pohang",        gi: "2",   open: "06.01", close: "07.08", day: "",          weeks: "",    fee: 1300000 },
  { name: "서울 DCC",             course: "dcc",   region: "seoul",         gi: "",    open: "06.02", close: "07.21", day: "수",        weeks: "8주", fee: 1500000 },
  { name: "울산 HIP",             course: "hip",   region: "ulsan",         gi: "",    open: "06.23", close: "07.14", day: "수",        weeks: "4주", fee: 1500000 },
  { name: "진주 CEO",             course: "ceo",   region: "jinju",         gi: "77",  open: "07.05", close: "09.27", day: "월",        weeks: "12주", fee: 2700000 },
  { name: "서울 DYLP",            course: "dylp",  region: "seoul",         gi: "",    open: "07.08", close: "07.09", day: "목·금",     weeks: "2일", fee: 990000 },
  { name: "서울 청소년",          course: "youth", region: "seoul",         gi: "28",  open: "07.23", close: "07.25", day: "금·토·일",  weeks: "3일", fee: 990000 },
  { name: "군산 CEO",             course: "ceo",   region: "gunsan",        gi: "1",   open: "08.05", close: "11.04", day: "목",        weeks: "15주", fee: 3800000 },
  { name: "창원 CEO",             course: "ceo",   region: "changwon",      gi: "63",  open: "08.10", close: "11.02", day: "화",        weeks: "12주", fee: 2700000 },
  { name: "대구 TLA",             course: "tla",   region: "daegu",         gi: "5",   open: "08.18", close: "09.29", day: "수",        weeks: "5주", fee: 1300000 },
  { name: "여수 CEO",             course: "ceo",   region: "yeosu",         gi: "6",   open: "08.19", close: "11.11", day: "목",        weeks: "12주", fee: 2750000 },
  { name: "대구 CEO",             course: "ceo",   region: "daegu",         gi: "91",  open: "08.30", close: "12.06", day: "월",        weeks: "12주", fee: 2900000 },
  { name: "파주 CEO",             course: "ceo",   region: "paju",          gi: "28",  open: "09.01", close: "12.01", day: "수",        weeks: "12주", fee: 2900000 },
  { name: "서울 DCC",             course: "dcc",   region: "seoul",         gi: "",    open: "09.02", close: "10.21", day: "목",        weeks: "8주", fee: 1500000 },
  { name: "수원 CEO",             course: "ceo",   region: "suwon",         gi: "69",  open: "09.02", close: "11.25", day: "목",        weeks: "12주", fee: 2900000 },
  { name: "포항 CEO",             course: "ceo",   region: "pohang",        gi: "30",  open: "09.02", close: "11.25", day: "목",        weeks: "12주", fee: 1980000 },
  { name: "고양 CEO",             course: "ceo",   region: "goyang",        gi: "56",  open: "09.06", close: "12.20", day: "월",        weeks: "12주", fee: 2900000 },
  { name: "의정부양주포천 CEO",   course: "ceo",   region: "uijeongbu",     gi: "29",  open: "09.07", close: "12.07", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "천안아산 CEO",         course: "ceo",   region: "cheonan-asan",  gi: "18",  open: "09.07", close: "11.30", day: "화",        weeks: "12주", fee: 2600000 },
  { name: "시흥 CEO",             course: "ceo",   region: "siheung",       gi: "66",  open: "09.09", close: "12.09", day: "목",        weeks: "12주", fee: 2900000 },
  { name: "화성오산 CEO",         course: "ceo",   region: "hwaseong-osan", gi: "44",  open: "09.20", close: "12.06", day: "월",        weeks: "12주", fee: 2900000 },
  { name: "서울 CEO",             course: "ceo",   region: "seoul",         gi: "107", open: "09.21", close: "12.14", day: "화",        weeks: "12주", fee: 4000000 },
  { name: "광명 CEO",             course: "ceo",   region: "gwangmyeong",   gi: "59",  open: "09.22", close: "12.08", day: "수",        weeks: "12주", fee: 2900000 },
  { name: "광주하남 CEO",         course: "ceo",   region: "gwangju-hanam", gi: "53",  open: "09.28", close: "12.14", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "부산 CEO",             course: "ceo",   region: "busan",         gi: "81",  open: "09.28", close: "12.14", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "광주 CEO",             course: "ceo",   region: "gwangju",       gi: "67",  open: "09.28", close: "12.14", day: "화",        weeks: "12주", fee: 2900000 },
  { name: "용인 CEO",             course: "ceo",   region: "yongin",        gi: "60",  open: "09.30", close: "12.16", day: "목",        weeks: "12주", fee: 2900000 },
  { name: "울산 CEO",             course: "ceo",   region: "ulsan",         gi: "68",  open: "09.30", close: "12.23", day: "목",        weeks: "12주", fee: 2750000 },
  { name: "서울 CEO",             course: "ceo",   region: "seoul",         gi: "108", open: "10.07", close: "12.23", day: "목",        weeks: "12주", fee: 4000000 },
  { name: "대구 HIP",             course: "hip",   region: "daegu",         gi: "11",  open: "10.13", close: "11.10", day: "수",        weeks: "5주", fee: 1300000 },
  { name: "서울 DYLP",            course: "dylp",  region: "seoul",         gi: "",    open: "10.14", close: "10.15", day: "목·금",     weeks: "2일", fee: 990000 },
  { name: "대구 DCC",             course: "dcc",   region: "daegu",         gi: "78",  open: "10.19", close: "12.07", day: "화",        weeks: "8주", fee: 1300000 },
  { name: "서울 HIP",             course: "hip",   region: "seoul",         gi: "",    open: "10.21", close: "10.22", day: "목·금",     weeks: "2일", fee: 1500000 },
  { name: "서울 LTR",             course: "ltm",   region: "seoul",         gi: "",    open: "11.02", close: "12.21", day: "화",        weeks: "7주", fee: 1500000 },
  { name: "서울 DCC",             course: "dcc",   region: "seoul",         gi: "",    open: "11.03", close: "12.22", day: "수",        weeks: "8주", fee: 1500000 },
  { name: "진주 CEO",             course: "ceo",   region: "jinju",         gi: "78",  open: "11.08", close: "02.07", day: "월",        weeks: "12주", fee: 2700000 },
];

// ------------------------------------------------------------
// 지역 정보 (slug → 표기명, 강의장, 담당 지사 연락처)
// ------------------------------------------------------------
const BRANCH = {
  hq:      { label: "데일카네기코리아 본원",  tel: "02-556-0113",  addr: "서울시 강남구 역삼로17길 47 카네기빌딩" },
  gyeonggi:{ label: "경기지사",              tel: "02-556-3301",  addr: "서울시 강남구 역삼로17길 47 카네기빌딩" },
  daejeon: { label: "대전·세종·충청지사",     tel: "042-824-8250", addr: "대전광역시 유성구 유성대로 875 비에스타워 401호" },
  jeonbuk: { label: "전주·전북지사",          tel: "063-228-1622", addr: "전북 전주시 완산구 석산1길 14, 3층" },
  daegu:   { label: "대구·경북지사",          tel: "053-353-0113", addr: "대구광역시 북구 원대로 130, 7층" },
  busan:   { label: "부산지사",              tel: "051-609-9595", addr: "부산광역시 사상구 모라로 22 부산벤처타워" },
  changwon:{ label: "창원·경남지사",          tel: "055-264-8155", addr: "경남 창원시 의창구 충혼로 91" },
  gwangju: { label: "광주지사",              tel: "062-365-1912", addr: "광주광역시 서구 상무대로 773 세정아울렛 3층" },
  ulsan:   { label: "울산지사",              tel: "052-261-0113", addr: "울산광역시 남구 수암로 255" },
  // 담당 지사가 확인되지 않은 지역(지금은 인천)이 쓴다 — 본사의 지사 주소 안내에 인천이 없다(2026-12-16).
  //   tbd 가 있으면 두 사이트가 '○○지사 관할·운영' 문장과 그 지역 동문 모임이 있다는 문장을 쓰지 않는다.
  //   담당을 알게 되면 REGIONS 의 branch 를 그 지사로 바꾼다. 그때 같은 지사에 다른 지역 동문회가 있으면 '아직 동문회가 없습니다'·'인근 지역 모임과 함께
  //   활동합니다' 같은 문장이 저절로 나오니, 그 지역 동문회가 있는지 먼저 확인해 ALUMNI 도 같이 채울 것. 새 지사를 만들면 site2 BRANCH_ORDER 에도 넣을 것
  korea:   { label: "데일카네기코리아",       tel: "02-556-0113",  addr: "서울시 강남구 역삼로17길 47 카네기빌딩", tbd: true },
};

const REGIONS = {
  "seoul":         { name: "서울",           branch: "hq",       venue: "데일카네기코리아 본원 (강남구 역삼로17길 47)" },
  "busan":         { name: "부산",           branch: "busan",    venue: "부산벤처기업협회 강의장 (사상구 모라로 22, 809호)" },
  "daegu":         { name: "대구",           branch: "daegu",    venue: "수성호텔 (수성구 용학로 106-7)" },
  "daejeon":       { name: "대전",           branch: "daejeon",  venue: "대전 카네기 강의장 (유성구 유성대로 875 비에스타워 401호)" },
  "gwangju":       { name: "광주",           branch: "gwangju",  venue: "광주 카네기 비즈니스센터 (서구 상무대로 773 세정아울렛 3층)" },
  "ulsan":         { name: "울산",           branch: "ulsan",    venue: "울산 지정 강의장 (등록 시 개별 안내)" },
  "incheon":       { name: "인천",           branch: "korea",    venue: "인천 지정 강의장 (등록 시 개별 안내)" },
  "jeonbuk":       { name: "전북(전주)",      branch: "jeonbuk",  venue: "전북카네기 인재개발원 (전주시 완산구 석산1길 14, 3층)" },
  "cheonan-asan":  { name: "천안·아산",       branch: "daejeon",  venue: "충남스마트워크센터 5층 (천안시 서북구 축구센터로 163)" },
  "sejong":        { name: "세종",           branch: "daejeon",  venue: "세종 지정 강의장 (등록 시 개별 안내)" },
  "cheongju":      { name: "청주",           branch: "daejeon",  venue: "청주 지정 강의장 (등록 시 개별 안내)" },
  "yongin":        { name: "용인",           branch: "gyeonggi", venue: "용인카네기강의장 (기흥구 동백중앙로 203 미주타운 504호)" },
  "suwon":         { name: "수원",           branch: "gyeonggi", venue: "경기문화원 빛누리아트홀 (수원시 권선구 호매실로 237)" },
  "goyang":        { name: "고양",           branch: "gyeonggi", venue: "고양상공회의소 (등록 시 상세 안내)" },
  "paju":          { name: "파주",           branch: "gyeonggi", venue: "운정 청소년센터 (등록 시 상세 안내)" },
  "siheung":       { name: "시흥",           branch: "gyeonggi", venue: "시흥 카네기 비즈니스센터 (등록 시 상세 안내)" },
  "gwangmyeong":   { name: "광명",           branch: "gyeonggi", venue: "데일카네기코리아 광명 강의장 (등록 시 상세 안내)" },
  "hwaseong-osan": { name: "화성·오산",       branch: "gyeonggi", venue: "YBM연수원 (화성시 정남면 세자로 317, 관리동 2층)" },
  "uijeongbu":     { name: "의정부·양주·포천", branch: "gyeonggi", venue: "양주축협 2층 (등록 시 상세 안내)" },
  "gwangju-hanam": { name: "광주·하남",       branch: "gyeonggi", venue: "광주 하남 카네기 강의장 (광주시 문화로 29 DW빌딩 3층)" },
  "icheon":        { name: "이천·여주·양평",   branch: "gyeonggi", venue: "이천 지정 강의장 (등록 시 개별 안내)" },
  "pohang":        { name: "포항",           branch: "daegu",    venue: "포항 지정 강의장 (등록 시 개별 안내)" },
  "gumi":          { name: "구미",           branch: "daegu",    venue: "구미 지정 강의장 (등록 시 개별 안내)" },
  "sangju":        { name: "상주",           branch: "daegu",    venue: "상주 지정 강의장 (등록 시 개별 안내)" },
  "changwon":      { name: "창원",           branch: "changwon", venue: "창원 지정 강의장 (등록 시 개별 안내)" },
  "jinju":         { name: "진주",           branch: "changwon", venue: "진주 지정 강의장 (등록 시 개별 안내)" },
  "mokpo":         { name: "목포",           branch: "gwangju",  venue: "목포 지정 강의장 (등록 시 개별 안내)" },
  "yeosu":         { name: "여수",           branch: "gwangju",  venue: "여수 지정 강의장 (등록 시 개별 안내)" },
  // 나중에 더한 지역은 맨 뒤에 둔다 — 가운데 끼우면 지역 순서에 기대는 목록·문항 순번이 밀린다.
  //   firstTerm: 그 지역의 첫 기수가 아직 수료 전 — '수료 동문'·'그 지역 동문 모임'을 말하는 문장을 쓰지 않는다. 첫 기수가 수료하면 뺄 것
  "gunsan":        { name: "군산",           branch: "jeonbuk",  venue: "군산 지정 강의장 (등록 시 개별 안내)", firstTerm: true },
};

// ------------------------------------------------------------
// 과정 정보
// ------------------------------------------------------------
const COURSES = {
  ceo: {
    slug: "ceo", code: "CEO",
    name: "데일카네기 최고경영자 코스",
    eng: "The Dale Carnegie CEO Course",
    tag: "관계 증진 · 협력 창출 · 리더십 발휘",
    short: "Since 1992, 전국 40여 도시에서 30,000명 이상의 CEO가 선택한 대한민국 대표 경영자 리더십 과정",
    duration: "주 1회 × 12주 (저녁 과정 · 전북·군산은 기간이 다름)",
    target: "최고경영자 · 임원급 경영자 · 고위공무원 · 전문직",
  },
  dcc: {
    slug: "dcc", code: "DCC",
    name: "데일카네기 코스",
    eng: "The Dale Carnegie Course : Skills for Success",
    tag: "시대가 변해도 변하지 않는 가치에 집중하라",
    short: "110년 넘는 역사 동안 전 세계 900만 명의 삶을 바꾼 데일카네기 대표 프로그램",
    duration: "주 1회(3.5시간) × 8주",
    target: "성과 향상과 리더십 역량 증진을 원하는 모든 성인",
  },
  dcs: {
    slug: "dcs", code: "DCS",
    name: "데일카네기 세일즈 코스",
    eng: "Dale Carnegie Sales Course",
    tag: "AI는 설명을 대신합니다. 선택은 사람이 만듭니다.",
    short: "고객의 선택을 바꾸는 대화력·설득력·관계 구축력을 구조화해 매출과 장기 성과로 연결하는 세일즈 과정",
    duration: "2일 집중 과정 + 수료 후 코칭 (연 2회 한정)",
    target: "세일즈 리더 · 매니저 · 영업 실무자",
  },
  lac: {
    slug: "lac", code: "LAC",
    name: "리더십 어드밴티지 코스",
    eng: "Leadership Advantage Course",
    tag: "AI 시대, 성과를 만드는 리더의 결정적 차이",
    short: "팀원의 잠재력을 끌어내고 팀을 이끌어 목표를 달성하는 프리미엄 리더십 6주 완성 코스",
    duration: "주 1회 × 6회 + 사전 인터뷰·사후 피드백",
    target: "팀 성과를 만들어야 하는 리더 · 팀장 · 관리자",
  },
  ltm: {
    slug: "ltm", code: "LTM",
    name: "매니저 리더십 코스",
    eng: "Leadership Training for Managers / Results",
    tag: "팀을 인큐베이팅하는 '프로세스 설계' 과정",
    short: "팀의 비전·목표·역할·회의·피드백까지, 팀 핵심 운영 프로세스를 직접 설계하는 실행형 매니저 과정",
    duration: "주 1회(8시간) × 3회 (24시간) · 2027년 서울 기수는 7주 과정",
    target: "스타트업 대표 · 팀 매니저 · 중간관리자",
  },
  dylp: {
    slug: "dylp", code: "DYLP",
    name: "신임리더 리더십 과정",
    eng: "Develop Your Leadership Potential : Stop Doing Start Leading",
    tag: "실무자로서의 역량과 리더로서의 역량은 다르다",
    short: "탁월한 실무자였던 신임리더가 리더의 역량을 갖추도록 돕는 2일 집중 과정",
    duration: "2일 과정 (16시간 / 오전 9시~오후 6시)",
    target: "신임리더 · 핵심인재 · 예비 관리자",
  },
  hip: {
    slug: "hip", code: "HIP",
    name: "하이임팩트 프레젠테이션",
    eng: "High Impact Presentations",
    tag: "공식적인 연설에서 일상적인 회의, 토론까지",
    short: "반복 연습과 코칭으로 어떤 상황에서도 능숙하고 탁월한 프레젠테이션 스킬을 만드는 과정",
    duration: "1회(8시간) × 2회 (16시간) · 진행 일정은 기수마다 다름",
    target: "프레젠테이션 스킬이 필요한 모든 직장인 · 리더",
  },
  tla: {
    slug: "tla", code: "TLA",
    name: "리더십 어드밴티지 세미나",
    eng: "The Leadership Advantage",
    tag: "휴먼사이드 리더십",
    short: "리더십 개관·자기경영·신뢰경영·조직경영을 다루는 임원·팀장급 리더십 세미나",
    duration: "5~6주 과정 (기수마다 다름)",
    target: "임원 · 사업부장 · 부문장 · 팀장 이상",
  },
  // 겨울방학 과정은 2일 총 16시간(8개 모듈)·초6~고1. 여름방학 과정은 3일로 예정돼 있고 세부 구성은 아직 정해지지 않았다.
  //   주소(youth.html·<지역>-youth.html)는 그대로다
  youth: {
    slug: "youth", code: "YOUTH",
    name: "카네기 청소년 리더십 과정",
    eng: "Carnegie Youth Leadership Course",
    tag: "자신감 · 인간관계 · 커뮤니케이션 · 리더십",
    short: "초등 6학년부터 고등 1학년까지, 방학에 직접 말하고 발표하며 자신감과 인간관계, 리더십을 익히는 집중 과정",
    duration: "방학 집중 과정 (겨울 2일 16시간 · 여름 3일 예정)",
    target: "초등 6학년 ~ 고등 1학년",
  },
};

// ------------------------------------------------------------
// 수강 후기 (원문: 유학교육(edu)\카네기\수강사례 PDF — site 폴더 옆 수강사례)
// ⚠ 전문을 싣지 않는다. 원문에서 짧게 발췌하고
//    표현을 조금 다듬는다(뜻·사실은 그대로, 없는 내용을 보태지 말 것). 두 사이트는 서로 다른 대목을 쓴다 —
//    제목도 원문 게시글 제목을 쓰지 않고 발췌 내용에 맞춰 새로 붙였다(site 2는 alt.title).
//    excerpt·paras 는 site 1(카네기코스), alt.excerpt·alt.paras 는 site 2(ceotrainingcourse.com).
// ------------------------------------------------------------
const REVIEWS = [
  {
    title: "나를 다시 알게 된 12주",
    author: "광주하남 카네기 50기 수료생 · 최고경영자 과정 추천서",
    excerpt: "교육은 그동안 많이 받아 봤지만 이 과정은 달랐습니다.",
    paras: ["나를 들여다보고 비전을 세우면서 내가 어떤 사람인지 다시 알게 됐습니다. 나를 아끼게 되니 개인도 사업도 가정도 함께 자랐습니다."],
    alt: {
      title: "발표가 두렵지 않게 됐습니다",
      excerpt: "무대가 두렵던 사람이 발표를 즐기게 되고, 어느 모임에서든 자신 있게 앞에 서게 됩니다.",
      paras: ["조건 없이 서로를 챙기는 동기들이 생겼습니다. 지치고 힘들 때 제일 먼저 생각나는 사람들입니다."],
    },
  },
  {
    title: "기다려지는 목요일 저녁",
    author: "조○○ · 포항 CEO 과정 수료",
    excerpt: "내 안에 이런 목소리와 열정, 꾸준함이 숨어 있었다는 걸 처음 알았다.",
    paras: ["꼭 들어야 하나 싶던 걱정과 의구심은 처음 두 번의 수업에서 다 사라졌고, 오히려 목요일 수업과 모임이 기다려지기 시작했다."],
    alt: {
      title: "인생의 전환점이 된 수업",
      excerpt: "카네기 수업은 내 인생의 큰 터닝포인트가 된 것 같다.",
      paras: ["즐겁고 재미있어서 시작한 지 얼마 안 된 것 같은데 벌써 수료식이라 많이 아쉬웠다. 일상이 단조롭고 어딘가 허전한 분께 카네기 수업을 추천하고 싶다."],
    },
  },
  {
    title: "12주 뒤에 바뀐 생각",
    author: "이○○ · 포항 CEO 과정 MVP",
    excerpt: "처음 교육장에 왔을 때는 '평범한 CEO 교육과정이겠지' 하고 생각했습니다.",
    paras: ["그 생각이 1주, 2주 지나며 조금씩 바뀌더니 12주가 되었을 때는 '카네기는 다르구나, 주변 지인들에게 꼭 알려야겠다'는 생각이 확고해졌습니다."],
    alt: {
      title: "열정 공약으로 알게 된 것",
      excerpt: "과정이 끝난 뒤에도 그 열정으로 회사와 가정, 사회에서 하루하루를 값지게 보내고 있습니다.",
      paras: ["가장 어려운 공약으로 '금주와 다이어트'를 정하고 하루 이틀 지켜 가면서 '아, 할 수 있구나. 나도 열정적인 사람이었구나'를 깨달았습니다."],
    },
  },
  {
    title: "열정이 무엇인지 본 첫 수업",
    author: "이○○ · 포항 CEO 과정 수료",
    excerpt: "첫 수업부터 의자를 둥글게 놓고 마주 앉는 낯선 광경에 '이거 뭐지?' 싶었습니다.",
    paras: ["강사님들의 힘차고 거침없는 목소리, 수줍어하면서도 용기 내어 발표하는 코치님들의 모습을 보며 '뭔가 있긴 있구나, 이게 열정인가' 하는 생각이 들었습니다."],
    alt: {
      title: "가족처럼 지내게 된 동기들",
      excerpt: "행동하지 않으면 우리가 세운 비전은 꿈에 그친다는 것을 배웠습니다.",
      paras: ["처음엔 낯설던 동기들과 진심을 나누다 보니 같이 웃고 울고 서로 격려하며 이제는 가족처럼 지냅니다."],
    },
  },
  {
    title: "지난 어려움을 다시 보는 법",
    author: "이○○ 수강생 사례 · 데일카네기 코스",
    excerpt: "힘들게만 느껴졌던 순간들이 실은 자신을 성장시킨 과정이었음을 깨닫게 되었습니다.",
    paras: ["삶의 방향을 잃고 힘들어하던 때 카네기 클래스를 만나, 지난 어려움을 새로운 시각으로 바라보는 법을 배웠습니다."],
    alt: {
      title: "자신의 이야기를 당당하게",
      excerpt: "감사일기로 긍정적인 삶을 시작했고, 자신의 경험을 정리하며 사람들에게 동기를 주는 스토리텔링을 익혔습니다.",
      paras: ["이제는 자신의 이야기를 당당하게 꺼내며 주변에 좋은 영향을 주는 리더로 성장했습니다."],
    },
  },
  {
    title: "경청이 먼저였습니다",
    author: "정○○ · 포항 CEO 과정 수료",
    excerpt: "'경청하라. 상대가 자신에 대해 말하도록 고무시켜라'라는 문구가 가장 마음에 와닿았습니다.",
    paras: ["사업을 하다 보면 상대방과 대화할 일이 많은데, 이야기를 끝까지 듣고 필요한 부분을 풀어 드리도록 깊이 생각하고 행동으로 옮기려 합니다."],
    alt: {
      title: "동기들의 장점을 발견한 12주",
      excerpt: "처음에는 '12주를 다 마칠 수 있을까' 하는 생각이 들었습니다.",
      paras: ["동기 한 분 한 분의 발표를 들으며 각자의 장점을 발견할 수 있었습니다. 기수가 더 단단히 뭉치게 된 것도 카네기 교육 방식의 매력이라고 생각합니다."],
    },
  },
  {
    title: "수료증 이상의 12주",
    author: "김○○ · 포항 CEO 과정 MVP",
    excerpt: "수료증 받는 데 의미를 둘 줄 알았던 12주가, 예상과 달리 제2의 인생을 시작할 만큼 뜻깊은 시간이 되었습니다.",
    paras: ["'나는 열정적인 사람이었나?' 교육 기간에 스스로에게 던진 이 질문의 답은 안타깝게도 '그렇지 않다'였습니다."],
    alt: {
      title: "삶을 대하는 태도를 돌아봤습니다",
      excerpt: "나름 성실히 살아왔다고 생각했지만, 12주 교육은 제가 인생을 대하는 태도를 돌아보고 반성하는 계기가 되었습니다.",
      paras: ["열정적인 삶이 무엇인지, 어떻게 실천하는지까지 세심하게 배웠습니다. 충분히 해낼 수 있다는 자신감도 얻었습니다."],
    },
  },
  {
    title: "참여할수록 신이 나는 수업",
    author: "권○○ · 포항 CEO 과정 수료",
    excerpt: "다른 교육과 달리 데일카네기 과정은 왜 이렇게 재미있고, 참여할수록 신이 날까 궁금했습니다.",
    paras: ["첫날부터 강의가 재미있었고, 회차가 거듭될수록 분위기가 더 좋아지고 신이 났습니다."],
    alt: {
      title: "석 달 전에는 몰랐던 카네기",
      excerpt: "불과 석 달 전만 해도 저는 데일 카네기가 누구인지도 모르고 살았습니다.",
      paras: ["지난 12주를 정말 열심히 수강했고, 배운 것을 생활에서 실천하려고 노력하고 있습니다."],
    },
  },
];

// ------------------------------------------------------------
// 지역별 카네기 동문 활동 (CEO 과정 수료자 모임 — 지사 취합 자료, 2026-09)
// region: REGIONS slug (사이트에 지역 페이지가 없는 곳은 null → ceo.html 전체 표에만 표시)
// ------------------------------------------------------------
// 2026-12-09 상주·구미·창원은 region 을 null 에서 지역 키로 바꿨다 — 12-02 에 지역 페이지가 생겼는데 null 이라 둘째 사이트 지역 페이지가
//   '상주에는 아직 동문회가 없습니다' 바로 아래 상주총동문회를 같은 지사 활동으로 보여 주고 있었다(검토 지적)
const ALUMNI = [
  { branch: "hq",       region: "seoul",         name: "서울",              acts: ["서울카네기 총동문회(회원 3,000명)", "카네기서울클럽"] },
  { branch: "gyeonggi", region: "suwon",         name: "수원",              acts: ["총동문회", "골프회", "산악회", "징검다리회", "여성동우회"] },
  { branch: "gyeonggi", region: "siheung",       name: "시흥",              acts: ["총동문회", "골프회", "산악회", "징검다리회"] },
  { branch: "gyeonggi", region: "goyang",        name: "고양",              acts: ["총동문회", "골프회", "산악회"] },
  { branch: "gyeonggi", region: "hwaseong-osan", name: "화성·오산",          acts: ["총동문회", "골프회", "산악회", "징검다리회"] },
  { branch: "gyeonggi", region: "uijeongbu",     name: "의정부·양주·포천",    acts: ["총동문회", "골프회", "산악회", "징검다리회(GA클럽)", "카네기밴드"] },
  { branch: "gyeonggi", region: "paju",          name: "파주",              acts: ["총동문회", "골프회", "산악회", "사막회"] },
  // 광주·하남, 광명: 2026-10-13 추가 — 동문회가 큰 지역. 세부 활동 자료를 받기 전이라 총동문회만
  { branch: "gyeonggi", region: "gwangju-hanam", name: "광주·하남",          acts: ["총동문회"] },
  { branch: "gyeonggi", region: "gwangmyeong",   name: "광명",              acts: ["총동문회"] },
  { branch: "daegu",    region: "daegu",         name: "대구",             acts: ["대구총동문회", "독서클럽(격주 1회)", "골프클럽", "다누리클럽(월 1회)", "체육대회(연 1회)", "회장배 골프대회(연 1회)", "동문회 이·취임식(연 1회)"] },
  { branch: "daegu",    region: "pohang",        name: "포항",              acts: ["포항총동문회", "독서클럽(주 1회)", "골프클럽", "산악회(월 1회)", "체육대회(연 1회)", "회장배 골프대회(연 1회)", "동문회 이·취임식(연 1회)"] },
  { branch: "daegu",    region: "sangju",        name: "상주",              acts: ["상주총동문회", "골프클럽", "멀티테마클럽(월 1회)", "체육대회(연 1회)", "동문회 이·취임식(연 1회)"] },
  { branch: "daegu",    region: "gumi",          name: "구미",              acts: ["구미총동문회", "골프클럽", "CRM(월 1회)", "체육대회(연 1회)", "회장배 골프대회(연 1회)", "동문회 이·취임식(연 1회)"] },
  { branch: "jeonbuk",  region: "jeonbuk",       name: "전주",              acts: ["클릭소사이어티 경제동아리", "공감독서토론동아리", "전북카네기 CEO합창단", "리더스 그림독서토론", "독서경영코칭(주 1회)", "청년독서클럽(월 1회)"] },
  { branch: "busan",    region: "busan",         name: "부산",              acts: ["리뷰세미나(격주 1회)", "독서모임(분기 1회)", "트레킹", "골프대회", "송년회(연 1회)"] },
  { branch: "ulsan",    region: "ulsan",         name: "울산",              acts: ["정기총회", "동문회 이·취임식", "문화행사", "테마여행", "친선 골프대회", "카네기인의 밤(연 1회)", "어게인 열정 세미나·외부/내부 강사 세미나(연 3회)"] },
  { branch: "changwon", region: "changwon",      name: "창원(창원·마산·진해)", acts: ["트레킹(매월 1회)", "동문가족 체육대회", "골프대회", "송년회", "1박2일 골프 및 하계캠프(연 1회)", "동문회 이·취임식(연 1회)"] },
  { branch: "changwon", region: "jinju",         name: "진주(진주·사천)",     acts: ["새해 떡국나눔", "초청강연", "힐링 도보여행", "골프행사", "영화·공연 관람", "문화탐방", "송년의 밤(연 1회)", "동문회 이·취임식(연 1회)", "새벽독서토론회(월 1회)", "리마인드 프로그램(분기 1회)"] },
  { branch: "gwangju",  region: "gwangju",       name: "광주",              acts: ["동문회 이·취임식", "골프대회", "바자회", "리프레쉬 교육 및 명사초청 한마음대잔치(연 1회)", "볼링회", "뮤직동호회", "독서동호회(월 1회)"] },
];

module.exports = { BASE_URL, SCHEDULE_YEAR, YEAR_LABEL, NEXT_TERM, NEXT_OPTION, FORM_ENDPOINT, PHONE, SCHEDULE, REGIONS, BRANCH, COURSES, REVIEWS, ALUMNI };
