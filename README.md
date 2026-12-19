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

## 로컬 실행

`index.html`을 브라우저로 열면 바로 동작합니다. 서브패스 배포를 확인하려면
이 폴더를 `/segeumsem/` 아래에 두고 정적 서버로 열어 보세요.

## 테스트

외부 패키지 없이 파이썬 표준 라이브러리만 씁니다. node 가 있으면 `calc-core.js`를 직접 실행해 대조합니다.

```
python tests/run_tests.py     # 손계산 기대값·격자 입력 계산 대조 + 화면 배선 테스트(node 있으면)
node tests/pages.test.js      # 화면 배선만: 예시 버튼·인적용역 체크박스를 실제 HTML·JS 로 확인
python tests/verify.py        # 정적 검사 (데이터 동기화·링크·외부 요청·면책 문구)
python tests/verify.py --write-data   # data/tax-rates-2026.json → assets/js/tax-data.js 재생성
```

## 배포

GitHub Pages (main 브랜치 루트). 푸시하면 자동으로 반영됩니다.

## 면책

이 사이트는 참고용 계산 도구이며 세무 상담·대리를 제공하지 않습니다.
계산 결과의 최종 확인과 신고 책임은 이용자에게 있습니다.
