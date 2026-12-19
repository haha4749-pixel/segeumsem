# 세금셈

개인사업자·프리랜서를 위한 참고용 세금 계산기 모음입니다.
계산 과정과 법령 근거를 함께 보여 주는 서버 없는 정적 사이트입니다.

공개 주소: https://haha4749-pixel.github.io/segeumsem/

## 계산기

| 페이지 | 내용 |
| --- | --- |
| `freelance/3-3/` | 3.3% 사업소득 실수령액 (회차 합계, 기타소득 8.8% 비교) |
| `vat/simplified/` | 간이과세 부가세 (업종별 부가가치율, 일반과세와 비교) |
| `vat/general/` | 일반과세 부가세 (공급가액↔부가세 포함 양방향 역산) |
| `income-tax/estimate/` | 종합소득세 추정 (경비율·공제·기납부 차감) |
| `tax-saving/` | 노란우산·연금계좌 절세 시뮬레이터 |
| `vat/compare/` | 간이과세 vs 일반과세 비교 (손익분기 매입액·매출 구간표, 2026~2027) |
| `income-tax/expense-rate/` | 단순경비율·기준경비율 판정과 종합소득세 추정 (업종코드 예시, 초과율, 배율 한도) |
| `tax-saving/checklist/` | 절세 체크리스트 (노란우산·연금계좌·기장세액공제·가산세 점검) |

`about.html` `sources.html` `privacy.html` `terms.html` 은 사이트 소개와 근거·정책 페이지입니다.

## 가이드 12편

`guides/` 아래에 실무 가이드 12편과 목록 페이지가 있습니다.

| 페이지 | 내용 |
| --- | --- |
| `guides/simplified-vat-eligibility.html` | 간이과세 기준·4,800만원 납부면제·1억 400만원 전환 |
| `guides/simplified-vat-value-added-rate.html` | 업종별 부가가치율 표 (15·20·25·30·40%) |
| `guides/vat-january-filing.html` | 1월 부가가치세 확정신고 절차·준비물 |
| `guides/vat-july-prepaid.html` | 7월 예정부과 50%와 1월 정산 |
| `guides/freelance-3-3-vs-8-8.html` | 3.3% 사업소득 vs 기타소득 8.8% |
| `guides/withholding-receipt.html` | 원천징수영수증 발급·확인·5월 반영 |
| `guides/expense-rate-simple-standard.html` | 단순경비율 vs 기준경비율 |
| `guides/comprehensive-income-tax-filing.html` | 5월 종합소득세 합산·신고 |
| `guides/yellow-umbrella-deduction.html` | 노란우산 소득공제 600·500·400·200만원 |
| `guides/irp-pension-tax-credit.html` | IRP·연금저축 세액공제 900만원 |
| `guides/business-tax-calendar.html` | 사업자 세금 달력 (월별) |
| `guides/common-mistakes.html` | 자주 하는 실수 10가지 |

## 구조

```
index.html                  홈
assets/css/base.css         스타일
assets/js/calc-core.js      계산 코어 (순수 함수, DOM 없음)
assets/js/page-*.js         페이지별 렌더링
assets/js/ui.js             포맷·이벤트·복사
assets/js/tax-data.js       생성 파일 (직접 수정 금지)
data/tax-rates-2026.json    세율·한도 원본
sitemap.xml robots.txt ads.txt
guides/                     실무 가이드 12편 + 목록
```

세율은 `data/tax-rates-2026.json` 한 파일에서 관리하고 `tax-data.js`로 생성해 씁니다.
외부 요청·서버·쿠키가 없으며, 입력한 금액은 브라우저 밖으로 나가지 않습니다.

## 모바일 입력·한 줄 복사·관련 도구 (0003)

- 숫자칸은 `type="text"` + `inputmode`(숫자 키패드) + `enterkeyhint`(다음/완료) + `data-num`(won·dec·int)입니다.
  `3,000,000`, `3,000,000원`, `₩ 3,000,000`, `300만`, `1억 2,000만원`, 전각 숫자, `64.1%` 모두 같은 값으로 계산합니다(`UI.parseNum`).
  원 단위 칸은 입력을 마치면 천단위 콤마로 바뀝니다. 키패드의 Enter 는 다음 칸으로, 마지막 칸에서는 결과로 이동합니다.
- 계산기 8개에 **결과 한 줄 복사 카드**(`#copy-line`)가 있습니다. 각 `page-*.js` 가 `UI.setLine()` 으로 문장을 넣고,
  입력이 부족하면 `UI.bind` 가 카드를 비우고 버튼을 잠급니다. 기존 '결과 복사'(여러 줄)는 그대로입니다.
- 하단 '함께 쓰면 좋은 실무 도구' 칸은 트랭2 허브 위젯(`assets/related/related-tools.js`·`.css`, 허브
  `integration/` 파일과 바이트 단위 동일)입니다. `data-hide-predeploy` 라서 다른 도구가 공개되기 전에는 칸 전체가 숨겨집니다.
  다른 도구가 배포되면 허브 `tools.js` 를 고치고 `node scripts/build.mjs` 로 다시 만든 위젯 파일을 이 위치에 덮어쓰세요.
  허브 공개 주소(`hub.url`)는 배포 때 확정합니다(지금은 빈 값).
  0004(2026-12-19): 위젯을 허브 0004(1~5호 전체: 4호 원가 계산기·5호 배달앱 마진 계산기 포함) 사본으로 동기화했습니다.
  4·5호도 배포 전이라 칸은 계속 숨겨집니다.
  `assets/js/` 에 두지 않는 이유: verify.py 가 계산기 페이지의 `assets/js/` 스크립트를 정확히 4개로 봅니다.

## 공개 대비 정비 (0005)

- 모든 HTML 26개에 OG(type·site_name·title·description·url = canonical·locale)와 `twitter:card` 를 넣었습니다. 가이드 글 12편은 `og:type=article`.
- 하단 링크 줄에 **문의 자리표시**(`data-contact-placeholder`)를 붙였습니다. 실제 연락처는 정식 공개 때 정해서 교체합니다(이메일·전화번호 형식은 verify 가 막음). `privacy.html` 8항도 같은 표시.
- `ads.txt` 는 승인 전이라 주석만(예시 줄의 0으로 채운 가짜 ID 도 형식 안내로 바꿈).
- 관련 도구 위젯은 트랙2 허브 0005 사본: 세금셈 관련 목록에 4호 원가 계산기 추가(2·3·5·4호). 배포 전 도구만 있으니 칸은 계속 숨김.
- `tests/verify.py` 5-1: OG = title/description/canonical, 사이트맵 = canonical 주소 전부(26개), robots Sitemap 줄, ads.txt, 하단 문의 자리표시, 연락처·광고 코드 없음.
## 로컬 실행

`index.html`을 브라우저로 열면 바로 동작합니다. 서브패스 배포를 확인하려면
이 폴더를 `/segeumsem/` 아래에 두고 정적 서버로 열어 보세요.

## 테스트

외부 패키지 없이 파이썬 표준 라이브러리만 씁니다. node 가 있으면 `calc-core.js`를 직접 실행해 대조합니다.

```
python tests/run_tests.py     # 손계산 기대값·격자 입력 계산 대조 + 화면 배선 테스트(node 있으면)
node tests/pages.test.js      # 화면 배선만: 예시 버튼·인적용역·숫자 입력 정리·한 줄 카드·관련 도구 위젯
python tests/verify.py        # 정적 검사 (데이터 동기화·링크·외부 요청·면책 문구)
python tests/verify.py --write-data   # data/tax-rates-2026.json → assets/js/tax-data.js 재생성
```

## 배포

GitHub Pages (main 브랜치 루트). 푸시하면 자동으로 반영됩니다.

## 면책

이 사이트는 참고용 계산 도구이며 세무 상담·대리를 제공하지 않습니다.
계산 결과의 최종 확인과 신고 책임은 이용자에게 있습니다.

## 1장 보고서(인쇄·PDF 저장)·보고용 텍스트 (0007)

- 결과 아래 **보고서 칸**(`#report-bar`)에 `assets/report/print-report.js` 가 버튼과 미리보기를 채운다.
  - **1장 보고서 인쇄·PDF 저장**: 입력값과 계산 결과만 담은 A4 세로 1장 시트(`#pr-sheet`)를 인쇄한다. 인쇄 창에서 "PDF로 저장"을 고르면 파일로 남는다.
    시트가 한 장을 넘으면 비율대로 줄인다(최소 0.5배). 브라우저 메뉴의 인쇄(Ctrl+P)도 같은 시트로 나온다.
  - **보고용 텍스트 복사**: 제목·작성 일시·구역별 입력값·계산 결과·참고 문구를 메신저·메일에 붙여 넣기 좋은 글로 복사한다.
  - **보고서 미리보기(텍스트)**: 복사될 글을 그대로 보여 준다(복사가 막힌 브라우저에서는 길게 눌러 복사).
- 계산은 하지 않는다. 화면의 입력칸(라벨 이름 + 값 + 단위)과 결과 칸(`#result`·`#compare`)을 읽어 옮겨 적기만 한다. 숨긴 칸·비활성 칸·버튼·광고 자리는 뺀다.
- 외부 라이브러리·외부 요청·저장 없음. 출처 주소는 http(s) 로 열렸을 때만, 쿼리·해시(입력값) 없이 경로까지만 적는다.
- 테스트: `tests/print-report.test.js`(run_tests.py 가 함께 실행)(실제 index.html 을 작은 DOM 으로 읽어 collect·toText·renderSheet 확인).
  실제 브라우저 확인(미리보기 글·PDF 1장)은 저장소 밖 `scripts\track2-print-e2e.ps1`(헤드리스 Edge).
- 계산기 8쪽에만 붙인다(폼 바로 뒤). 가이드 글은 지금처럼 브라우저 인쇄 그대로.

## 계산 결과 CSV(엑셀) 내려받기 (0008)

- 보고서 칸의 **CSV(엑셀) 내려받기** 버튼: 1장 보고서와 같은 내용(입력값·계산 결과)을 CSV 파일로 바로 내려받는다. 품의서·원가표에 붙여 쓰는 용도.
  - UTF-8 BOM + CRLF + 모든 칸 큰따옴표: 엑셀(한국어 Windows)에서 더블클릭으로 열어도 한글·쉼표가 깨지지 않는다.
  - 열: 구역 · 구분(입력값/계산 결과/보고서/참고) · 항목 · 값 · 숫자(단위·쉼표 뺌). 표(배합표·견적서 등)는 칸을 나눠 한 줄씩.
  - `=`, `+`, `-`, `@`(전각 포함)로 시작하는 칸은 앞에 `'` 를 붙여 엑셀이 수식으로 읽지 않게 한다(순수 숫자 `-1234` 만 그대로). 음수 금액은 숫자 열에서 쓰면 된다.
  - 파일 이름: `제목_계산결과_YYYYMMDD-HHMM.csv` (입력값은 파일 이름에 넣지 않음).
- 브라우저 안에서 Blob 으로 만들어 내려받고 임시 주소는 곧바로 해제한다. 서버 전송·저장·추적 코드 없음. 내려받기가 막힌 브라우저면 안내 문구를 띄우고 텍스트 미리보기를 연다.
- 테스트: `tests/csv-export.test.js`(실제 index.html 을 작은 DOM 으로 읽어 toCsv·수식 주입 방지·숫자 열·파일 이름·Blob 내려받기·버튼 연결 확인).

## 0009 검색 노출(SEO)·JSON-LD·테크노트 실무 가이드 슬롯

- 계산기 8쪽 JSON-LD 를 `@graph` 로 바꿨습니다: `SoftwareApplication`(기존 이름·분류 + 설명 = meta description, `url` = canonical, `isAccessibleForFree`) + 화면에 '자주 하는 질문'이 있는 5쪽은 `FAQPage`(질문·답 = 화면 글자에서 태그만 뺀 것). 첫 화면 `WebSite` 에도 `url` = canonical.
  일괄 공개 스위처(허브 launch-switch)는 세금셈 주소를 바꿀 때 모든 HTML 의 옛 주소 문자열을 새 주소로 바꾸므로 canonical·og:url·JSON-LD url 이 함께 바뀝니다(`tests/seo.test.js` 가 치환 뒤 일치를 검사).
- 계산기 8쪽·첫 화면 `<meta name="format-detection" content="telephone=no">`(휴대폰에서 금액이 전화번호 링크로 바뀌지 않게). 평점(aggregateRating)·후기는 넣지 않습니다(가짜 평점 금지).
- 계산기 8쪽 본문 끝(`</main>` 안)에 테크노트(technotehq.com) 실무 가이드 슬롯 `<!-- BEGIN:TECHNOTE … -->` ~ `<!-- END:TECHNOTE -->`: 트랙2 허브 `technote.js` 로 만든 같은 블록(직접 고치지 말 것). 글 주소는 tech-note 저장소에 실제로 있는 글만, 쿼리(utm 등)·target·추적 코드 없음.
- 검사: `tests/verify.py` 5-2, `tests/seo.test.js`(run_tests.py 7번이 함께 실행), 허브 `node scripts/seo-preview.mjs --check --repo segeumsem=<이 폴더>`.

## 0010 모바일(390px) 결과 배지 줄바꿈

- 트랙2 12/21 공개 D-1 감사에서 휴대폰 폭 390px 로 계산기 8쪽을 열어 보니 `vat/compare` 결과 배지(`4,800만원 이상 1억 400만원 미만 — 세금계산서 발급 간이과세자 구간`)가 한 줄로 늘어나 가로 스크롤이 생겼습니다(문서 폭 375 → 416px).
- `assets/css/base.css`: 결과 카드 안 배지(`.result .r-badges .badge`)만 줄바꿈합니다. 체크리스트 등 다른 곳의 짧은 배지는 그대로 한 줄입니다.
- `tests/mobile-layout.test.js`(새, run_tests.py 8단계): 줄바꿈 규칙·.badge 기본 규칙 유지·긴 배지 문구 존재·9쪽 viewport(확대 허용) 17건.