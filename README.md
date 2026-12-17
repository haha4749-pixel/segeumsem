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

`about.html` `sources.html` `privacy.html` `terms.html` 은 사이트 소개와 근거·정책 페이지입니다.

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
```

세율은 `data/tax-rates-2026.json` 한 파일에서 관리하고 `tax-data.js`로 생성해 씁니다.
외부 요청·서버·쿠키가 없으며, 입력한 금액은 브라우저 밖으로 나가지 않습니다.

## 로컬 실행

`index.html`을 브라우저로 열면 바로 동작합니다. 서브패스 배포를 확인하려면
이 폴더를 `/segeumsem/` 아래에 두고 정적 서버로 열어 보세요.

## 배포

GitHub Pages (main 브랜치 루트). 푸시하면 자동으로 반영됩니다.

## 면책

이 사이트는 참고용 계산 도구이며 세무 상담·대리를 제공하지 않습니다.
계산 결과의 최종 확인과 신고 책임은 이용자에게 있습니다.
