// 카네기 두 사이트 — 개강일이 지나면 다시 빌드·배포 (예약 carnegie-rebuild-2027h1 이 매일 이 명령 하나만 돌린다)
//
//   node scripts/carnegie-rebuild.mjs            실제로 한다(빌드·커밋·푸시·배포·라이브 확인·광고 점검)
//   node scripts/carnegie-rebuild.mjs --check    무엇을 할지만 말한다(아무것도 바꾸지 않는다)
//   node scripts/carnegie-rebuild.mjs --dry      빌드·검사까지만 한다(커밋·푸시·배포·광고 없음) — 사본 폴더에서 시험할 때
//   CARNEGIE_NOW=2027-01-13T00:30:00Z 를 주면 그 시각인 것처럼 판단하고 빌드한다(시험용)
//
// 왜: 접수 상태는 페이지가 접속 시점에 다시 계산하지만 <title>·설명문·JSON-LD·지역 머리글은 빌드 때 정해진다.
//   그래서 개강일 다음 날 두 사이트를 다시 빌드·배포한다(2026-10-22 사장님). 2026-12-02 2027 상반기 일정을 넣으며
//   개강일마다 예약을 따로 만들던 방식을 이 스크립트 하나 + 매일 예약으로 바꿨다(사장님 "네, 다시 짜줘").
//
// 판단: site 저장소의 docs 마지막 커밋 날짜(KST)를 B, 오늘(KST)을 T 라 할 때 B < 개강일 < T 인 기수가 있으면 다시 빌드한다.
//   ('3월 중'처럼 날짜가 없는 기수는 세지 않는다 — 본사 날짜가 오면 data.js 를 고칠 것)
// 광고: 2027-01-19 ~ 01-31 에는 청소년 겨울 소재('1월 18일 서울 개강')를 지운다(youth_ads_1117.py winter-off — 이미 지웠으면 '겨울 소재 없음').
//   서브링크는 다시 빌드한 날만 계획을 내 보고 되돌린다 — 광고 서브링크는 바꾸지 않는다(사장님 확인 뒤에 적용).
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, "..");
const SITE2 = process.env.CARNEGIE_SITE2 || path.resolve(SITE, "../site2");
const AI = path.resolve(SITE, "../../..");
const ADS = process.env.CARNEGIE_ADS || path.join(AI, "공통(common)", "naver-ads-manager", "scripts", "allplan");
const COMMON = path.resolve(ADS, "../../..");
const WRANGLER = process.env.CARNEGIE_WRANGLER || path.join(AI, "과외(tutor)", "전문과외(jeonmun)", "sangsang-workers", "node_modules", "wrangler", "bin", "wrangler.js");
const FAKE = path.join(HERE, "fake-now.cjs");
const CHECK = process.argv.includes("--check");
const DRY = process.argv.includes("--dry");
const NOW = process.env.CARNEGIE_NOW ? Date.parse(process.env.CARNEGIE_NOW) : Date.now();
if (!Number.isFinite(NOW)) { console.log("CARNEGIE_NOW 를 읽지 못했습니다"); process.exit(1); }

const kstDay = (t) => { const d = new Date(t + 9 * 3600e3); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const T = kstDay(NOW);
const out = [];
const say = (s) => { out.push(s); console.log(s); };
let problem = false;

// git 은 옛 GH_TOKEN 환경변수가 있으면 푸시가 막힌다 — 늘 빼고 부른다
const gitEnv = { ...process.env }; delete gitEnv.GH_TOKEN; delete gitEnv.GITHUB_TOKEN;
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env: gitEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const run = (cwd, cmd, args, extraEnv = {}) => {
  const r = spawnSync(cmd, args, { cwd, env: { ...process.env, ...extraEnv }, encoding: "utf8", maxBuffer: 64 << 20 });
  return { code: r.status, text: (r.stdout || "") + (r.stderr || "") };
};
// 빌드·검사도 같은 '지금'으로 돌린다(시험할 때)
const nodeRun = (cwd, file) => process.env.CARNEGIE_NOW
  ? run(cwd, process.execPath, ["-r", FAKE, file], { FAKE_NOW: new Date(NOW).toISOString() })
  : run(cwd, process.execPath, [file]);
const lastLine = (s) => s.trim().split(/\r?\n/).filter(Boolean).pop() || "";

// ── 1. 할 일 판단
const { SCHEDULE, REGIONS } = require(path.join(SITE, "data.js"));
const D = require(path.join(SITE2, "lib-dates.js"));
const lastDocs = git(SITE, "log", "-1", "--format=%cI", "--", "docs");
const B = kstDay(Date.parse(lastDocs));
const opened = SCHEDULE.filter((r) => { const o = D.schedDate(r.open, T); return o != null && o > B && o < T; });
say(`카네기 재빌드 점검 ${iso(T)} (KST) — 지난 빌드 ${iso(B)}`);
if (!opened.length) say("다시 빌드할 일 없음 — 지난 빌드 뒤 개강한 기수가 없습니다.");
else say(`지난 빌드 뒤 개강: ${opened.map((r) => `${r.name}${r.gi ? " " + r.gi + "기" : ""}(${r.open})`).join(", ")} → 두 사이트를 다시 빌드합니다.`);
const upcoming = SCHEDULE.filter((r) => { const o = D.schedDate(r.open, T); return o != null && o >= T; }).sort((a, b) => D.schedDate(a.open, T) - D.schedDate(b.open, T));
const tba = SCHEDULE.filter((r) => D.schedDate(r.open, T) == null);

// ── 2. 청소년 겨울 광고 소재(2027-01-19 ~ 01-31)
const WINTER_FROM = Date.UTC(2027, 0, 19), WINTER_TO = Date.UTC(2027, 0, 31);
const winterDay = T >= WINTER_FROM && T <= WINTER_TO;
function winterOff() {
  for (const cmd of ["winter-off", "status"]) {
    let r = run(ADS, "py", ["-3", "-X", "utf8", "youth_ads_1117.py", cmd]);
    // 네이버 응답이 잠깐 막힐 수 있다 — 90초 뒤 한 번만 다시(이미 지운 그룹은 '겨울 소재 없음'으로 지나간다)
    if (/조회 실패|삭제 실패/.test(r.text)) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 90000); r = run(ADS, "py", ["-3", "-X", "utf8", "youth_ads_1117.py", cmd]); }
    const lines = r.text.split(/\r?\n/).filter((l) => /결과|확인:|Traceback|Error/.test(l));
    say(`  [광고 ${cmd}] ${lines.join(" / ") || lastLine(r.text)}`);
    if (cmd === "status" && !/\{"기본 APPROVED · 겨울 없음 · 옛 소재 0": 68\}/.test(r.text)) { problem = true; say("  ⚠ 겨울 소재 정리가 끝나지 않았습니다 — 위 줄을 확인해 주세요."); }
  }
}

if (process.argv.includes("--sublinks")) { // 광고 서브링크 계획만 내 보고 되돌린다(재빌드 없이)
  try { sublinks(); } catch (e) { say(`⚠ 서브링크 점검 오류: ${String(e.message).slice(0, 300)}`); problem = true; }
  finish();
}
if (CHECK) {
  say(winterDay ? "오늘은 청소년 겨울 광고 소재를 지우는 날입니다(winter-off)." : "청소년 겨울 광고 소재: 오늘은 할 일 없음(2027-01-19~01-31 에만).");
  if (upcoming.length) say(`다음 개강: ${upcoming[0].name}${upcoming[0].gi ? " " + upcoming[0].gi + "기" : ""} ${upcoming[0].open} → 다음 날 다시 빌드`);
  process.exit(0);
}
if (winterDay && !DRY) { say("청소년 겨울 광고 소재 정리(2027-01-18 개강 지남):"); winterOff(); }
if (!opened.length) { finish(); }

// ── 3. 저장소 상태
for (const [name, dir] of [["site", SITE], ["site2", SITE2]]) {
  if (!DRY) { try { git(dir, "fetch", "-q"); } catch (e) { say(`⚠ ${name} git fetch 실패: ${String(e.stderr || e.message).trim()}`); problem = true; finish(); } }
  const dirty = git(dir, "status", "--porcelain");
  if (dirty) { say(`⚠ ${name} 에 커밋 안 된 변경이 있어 빌드하지 않았습니다(다른 작업 중일 수 있음):\n${dirty}`); problem = true; finish(); }
  if (!DRY) {
    const behind = git(dir, "rev-list", "--count", "HEAD..@{u}");
    if (+behind > 0) { try { git(dir, "pull", "--ff-only", "-q"); say(`${name}: 원격 커밋 ${behind}개를 받았습니다.`); } catch (e) { say(`⚠ ${name} pull 실패: ${String(e.stderr || e.message).trim()}`); problem = true; finish(); } }
  }
}
// pull 로 data.js 가 바뀌었을 수 있다 — 개강 목록은 처음 읽은 값으로 보고한다(빌드는 새 data.js 로)

// ── 4. site 1
const tag = `${iso(T)}, ${opened.map((r) => r.name + (r.gi ? " " + r.gi + "기" : "")).join("·")} 개강`;
const MSG = `개강일 경과 재빌드 (${tag})\n\n예약 carnegie-rebuild-2027h1 — scripts/carnegie-rebuild.mjs\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
let r = nodeRun(SITE, "build.js");
if (r.code !== 0 || !/생성 완료/.test(r.text)) { say(`⚠ site 1 빌드 실패:\n${r.text.slice(-1500)}`); problem = true; finish(); }
say(`site 1 빌드: ${lastLine(r.text)}`);
r = nodeRun(SITE2, "test-dates.js");
if (r.code !== 0 || !/전부 통과/.test(r.text)) { say(`⚠ 날짜 검사(test-dates) 실패 — 배포하지 않았습니다:\n${r.text.slice(-1500)}`); problem = true; finish(); }
say("날짜 검사(test-dates): 전부 통과");

// ── 5. site 2
r = nodeRun(SITE2, "build.js");
if (r.code !== 0 || !/빌드 완료/.test(r.text)) { say(`⚠ site 2 빌드 실패:\n${r.text.slice(-1500)}`); problem = true; finish(); }
say(`site 2 빌드: ${lastLine(r.text).replace(/→.*\(/, "(")}`);
r = nodeRun(SITE2, "test-pages.js");
const pageLines = r.text.split(/\r?\n/).filter((l) => /^[a-zA-Z]+: /.test(l));
const badPages = pageLines.filter((l) => !/ OK$/.test(l.trim()));
if (r.code !== 0 || !pageLines.length || badPages.length) { say(`⚠ 페이지 검사(test-pages) 실패 — 배포하지 않았습니다:\n${(badPages.join("\n") || r.text).slice(-1500)}`); problem = true; finish(); }
r = nodeRun(SITE2, "test-similar.js");
if (r.code !== 0 || !/전부 통과/.test(r.text)) { say(`⚠ 유사도 검사(test-similar) 실패 — 배포하지 않았습니다:\n${r.text.slice(-1500)}`); problem = true; finish(); }
say("페이지 검사·유사도 검사: 통과");

if (DRY) { say("(--dry: 커밋·푸시·배포·라이브 확인·광고 점검은 하지 않았습니다)"); finish(); }

// ── 6. 커밋·푸시·배포
const commits = {};
for (const [name, dir] of [["site", SITE], ["site2", SITE2]]) {
  git(dir, "add", "-A");
  if (!git(dir, "status", "--porcelain")) { say(`${name}: 바뀐 파일 없음 — 커밋하지 않음`); commits[name] = git(dir, "rev-parse", "--short", "HEAD"); continue; }
  const f = path.join(os.tmpdir(), `carnegie-msg-${process.pid}.txt`); fs.writeFileSync(f, MSG);
  git(dir, "commit", "-q", "-F", f); fs.unlinkSync(f);
  commits[name] = git(dir, "rev-parse", "--short", "HEAD");
  try { git(dir, "push", "-q", "origin", "HEAD"); }
  catch (e) {
    try { git(dir, "-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential", "push", "-q", "origin", "HEAD"); }
    catch (e2) { say(`⚠ ${name} 푸시 실패(커밋 ${commits[name]}은 남아 있음): ${String(e2.stderr || e2.message).trim()}`); problem = true; finish(); }
  }
  say(`${name}: 커밋 ${commits[name]} 푸시${name === "site" ? " (= GitHub Pages 배포)" : ""}`);
}
const WT = path.join(os.tmpdir(), `ceo-deploy-${process.pid}`);
try {
  git(SITE2, "-c", "core.autocrlf=false", "worktree", "add", "-q", "--detach", WT, "HEAD");
  const n = fs.readdirSync(path.join(WT, "docs")).filter((x) => x.endsWith(".html")).length;
  if (n < 400) { say(`⚠ site 2 배포 사본의 페이지가 ${n}장뿐이라 올리지 않았습니다.`); problem = true; }
  else {
    r = run(WT, process.execPath, [WRANGLER, "deploy", "--config", path.join(WT, "wrangler.toml")]);
    const ver = (r.text.match(/Current Version ID: (\S+)/) || [])[1];
    if (r.code !== 0 || !ver) { say(`⚠ site 2 배포 실패:\n${r.text.slice(-1500)}`); problem = true; }
    else say(`site 2 배포: Worker 버전 ${ver.slice(0, 8)} (${n}장)`);
  }
} finally { try { git(SITE2, "worktree", "remove", "--force", WT); } catch {} }

// ── 7. 라이브 확인 — 제목과 style.css?v= 값(빌드마다 바뀜)이 docs 와 같은지. Pages 는 몇 분 늦어 20초마다 5분까지 다시 본다
const pick = (html, re) => ((html || "").match(re) || [])[1] || "";
const TITLE = /<title>([^<]*)<\/title>/, VER = /style\.css\?v=([a-z0-9]+)/;
const pages = [];
for (const slug of ["seoul", ...new Set(opened.map((x) => x.region))].filter((v, i, a) => a.indexOf(v) === i)) {
  pages.push(["leadershipcourse.co.kr", path.join(SITE, "docs", `${slug}.html`), `https://leadershipcourse.co.kr/${slug}.html`]);
  pages.push(["ceotrainingcourse.com", path.join(SITE2, "docs", `region-${slug}.html`), `https://ceotrainingcourse.com/region-${slug}.html`]);
}
async function live() {
  const left = new Map(pages.map((p) => [p[2], p]));
  for (let i = 0; i < 16 && left.size; i++) {
    if (i) await new Promise((res) => setTimeout(res, 20000));
    for (const [url, [, file]] of [...left]) {
      const want = fs.readFileSync(file, "utf8");
      let got = "";
      try { got = await (await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" })).text(); } catch {}
      if (pick(got, TITLE) === pick(want, TITLE) && pick(got, VER) === pick(want, VER)) left.delete(url);
    }
  }
  for (const [url, [, file]] of left) {
    let got = ""; try { got = await (await fetch(`${url}?v=${Date.now()}`)).text(); } catch {}
    say(`⚠ 라이브가 새 빌드와 다릅니다: ${url} — 라이브 제목 "${pick(got, TITLE)}" v=${pick(got, VER)} / 빌드 v=${pick(fs.readFileSync(file, "utf8"), VER)} (5분 넘게 다르면 Pages 배포 실패일 수 있음 — 같은 커밋을 다시 푸시하지 말 것)`);
    problem = true;
  }
  say(`라이브 확인: ${pages.length - left.size}/${pages.length}장 새 빌드와 같음`);
  for (const [site, file] of pages) say(`  ${site} ${path.basename(file)} — ${pick(fs.readFileSync(file, "utf8"), TITLE)}`);
}
await live();

// ── 8. 광고 지역 서브링크 점검(바꾸지 않는다)
function sublinks() {
  const rel = (s) => `naver-ads-manager/scripts/allplan/ext_region_plan_${s}.json`;
  const dirty = git(COMMON, "status", "--porcelain", "--", rel("carnegie"), rel("ceotraining"));
  if (dirty) { say(`서브링크 점검 건너뜀 — 계획 파일에 커밋 안 된 변경이 있습니다(다른 작업 중일 수 있음):\n${dirty}`); return; }
  for (const s of ["carnegie", "ceotraining"]) {
    const rr = run(ADS, "py", ["-X", "utf8", "ext_region.py", s]);
    if (rr.code !== 0) { say(`⚠ 서브링크 계획(${s}) 실패: ${lastLine(rr.text)}`); problem = true; continue; }
    const before = JSON.parse(git(COMMON, "show", `HEAD:${rel(s)}`));
    const after = JSON.parse(fs.readFileSync(path.join(COMMON, rel(s)), "utf8"));
    const key = (g) => JSON.stringify((g.links || []).map((l) => [l.name, l.final]));
    const old = new Map(before.map((g) => [g.group, g]));
    const changed = after.filter((g) => !old.has(g.group) || key(old.get(g.group)) !== key(g));
    say(`서브링크 점검 ${s}: 링크가 바뀔 그룹 ${changed.length}개${changed.length ? "" : " — 할 일 없음"}`);
    for (const g of changed.slice(0, 40)) say(`  ${g.group}: ${(old.get(g.group)?.links || []).map((l) => l.name).join("·") || "(없음)"} → ${g.links.map((l) => l.name).join("·")}`);
    if (changed.length > 40) say(`  …외 ${changed.length - 40}개`);
  }
  git(COMMON, "checkout", "--", rel("carnegie"), rel("ceotraining"));
  say("  (계획 파일은 되돌렸습니다. 광고는 바꾸지 않았습니다 — 바꾸려면 사장님 확인 뒤 ext_region.py <사이트> --apply → ext_finalize.py --wait 3 → 계획 파일 두 개·register_log.jsonl 커밋)");
}
try { sublinks(); } catch (e) { say(`⚠ 서브링크 점검 오류: ${String(e.message).slice(0, 300)}`); problem = true; }
finish();

function finish() {
  if (upcoming.length) say(`다음 개강: ${upcoming[0].name}${upcoming[0].gi ? " " + upcoming[0].gi + "기" : ""} ${upcoming[0].open}${upcoming.length > 1 ? ` 외 ${upcoming.length - 1}개` : ""}`);
  else say(`날짜가 정해진 기수는 모두 개강했습니다${tba.length ? ` — 날짜 미정 ${tba.map((x) => x.name).join("·")}` : ""}. 다음 본사 일정이 오면 data.js 를 갱신하고, 이 예약은 꺼도 됩니다.`);
  say(problem ? "결과: 확인할 것 있음(⚠ 줄)" : "결과: 정상");
  process.exit(problem ? 2 : 0);
}
