// 시험용 — 빌드를 다른 날짜인 것처럼 돌린다: `FAKE_NOW=2027-01-13T00:30:00Z node -r ./scripts/fake-now.cjs build.js`
//   인자 없는 new Date() 와 Date.now() 만 바꾼다(인자 있는 호출·Date.UTC·Date.parse 는 그대로). carnegie-rebuild.mjs 가 CARNEGIE_NOW 를 받으면 쓴다.
const FAKE = Date.parse(process.env.FAKE_NOW || "");
if (!Number.isFinite(FAKE)) { console.error("FAKE_NOW 가 필요합니다(ISO 시각)"); process.exit(1); }
const RealDate = Date;
class FakeDate extends RealDate {
  constructor(...args) { if (args.length === 0) super(FAKE); else super(...args); }
  static now() { return FAKE; }
}
global.Date = FakeDate;
