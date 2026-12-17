/* 자동 생성 파일 — 직접 수정하지 마세요.
 * 원본: data/tax-rates-2026.json  (생성: python3 tools/build_data.py)
 */
window.TAX_DATA = {
  "meta": {
    "site": "세금셈 (가안)",
    "version": "1.0.0",
    "asOf": "2026-12-17",
    "verifiedAt": "2026-12-17",
    "effectiveYear": 2026,
    "verification": {
      "lawText": "국가법령정보센터 현행 조문 대조 (부가가치세법 법률 제21065호, 2026.1.2. 시행 / 시행령 대통령령 제36133호, 2026.4.1. 시행)",
      "ntsManual": "국세청 부가가치세 신고안내 기준 확인",
      "pending": "홈택스 모의계산과의 값 대조는 배포 전 과제 (로그인 필요)"
    },
    "sources": [
      {
        "label": "부가가치세법 제63조 (간이과세자의 과세표준과 세액)",
        "url": "https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031739209"
      },
      {
        "label": "부가가치세법 시행령 제111조 (간이과세자의 과세표준 및 세액의 계산 · 업종별 부가가치율)",
        "url": "https://www.law.go.kr/LSW/lsLinkProc.do?efYd=20261104&joNo=011100&lsNm=%EB%B6%80%EA%B0%80%EA%B0%80%EC%B9%98%EC%84%B8%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&mode=11"
      },
      {
        "label": "부가가치세법 시행령 제109조 (간이과세의 적용 범위 · 1억 400만원)",
        "url": "https://www.law.go.kr/lsLinkProc.do?joNo=010900&lsClsCd=L&lsNm=%EB%B6%80%EA%B0%80%EA%B0%80%EC%B9%98%EC%84%B8%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&mode=11"
      },
      {
        "label": "부가가치세법 제69조 (간이과세자에 대한 납부의무의 면제 · 4,800만원)",
        "url": "https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1033432931"
      },
      {
        "label": "부가가치세법 제46조 (신용카드 등 사용에 따른 세액공제)",
        "url": "https://www.law.go.kr/법령/부가가치세법"
      },
      {
        "label": "부가가치세법 제47조 (전자세금계산서 발급 세액공제)",
        "url": "https://www.law.go.kr/법령/부가가치세법"
      },
      {
        "label": "소득세법 제55조 (세율)",
        "url": "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7873&mi=2227"
      },
      {
        "label": "소득세법 제59조의3 (연금계좌세액공제)",
        "url": "https://www.law.go.kr/법령/소득세법"
      },
      {
        "label": "조세특례제한법 제86조의3 (소기업·소상공인 공제부금 소득공제)",
        "url": "https://www.law.go.kr/법령/조세특례제한법"
      },
      {
        "label": "기획재정부 보도자료 2026.12.3. (2026년 세제개편 국회 의결 · 신용카드 세액공제 1년 연장)",
        "url": "https://www.korea.kr/common/download.do?fileId=198602440&tblKey=GMN"
      }
    ]
  },
  "withholding": {
    "businessIncome": {
      "label": "사업소득 (인적용역) 원천징수 3.3%",
      "incomeTaxRate": 0.03,
      "localTaxRateOnIncomeTax": 0.1,
      "basis": "소득세법 제129조제1항제3호(사업소득 3%), 지방세법 제103조의3(소득세의 10%)"
    },
    "otherIncome": {
      "label": "기타소득 원천징수 8.8%",
      "expenseRate": 0.6,
      "incomeTaxRate": 0.2,
      "localTaxRateOnIncomeTax": 0.1,
      "basis": "소득세법 제21조·제127조·제129조(기타소득 20%, 필요경비 60% 인정 시 실효 8.8%)"
    }
  },
  "vat": {
    "rate": 0.1,
    "basis": "부가가치세법 제30조(세율 10%)",
    "simplified": {
      "exemptionThreshold": 48000000,
      "exemptionNote": "공급대가 4,800만원 미만이면 납부의무 면제(신고의무는 남음). 신규·휴업·폐업·유형전환자는 12개월 환산.",
      "generalConversionThreshold": 104000000,
      "conversionNote": "직전 연도 공급대가 1억 400만원 이상이면 다음 해 7월 1일부터 일반과세자",
      "purchaseCreditRate": 0.005,
      "purchaseCreditBasis": "부가가치세법 제63조제3항제1호 — 세금계산서등을 받은 매입의 공급대가(부가세 포함) × 0.5%. 제39조 불공제 매입은 제외.",
      "etaxCreditPerCount": 200,
      "etaxCreditCap": 1000000,
      "etaxCreditUntil": "2027-12-31",
      "etaxCreditBasis": "부가가치세법 제47조제1항·제63조제4항, 시행령 제89조제2항 — 건당 200원, 연 100만원 한도(2027.12.31.까지 발급·전송분). 영수증 발급 간이과세자는 제외.",
      "noRefundNote": "공제세액 합계가 산출세액을 넘으면 넘는 부분은 없는 것으로 봄(환급 없음) — 부가가치세법 제63조제6항",
      "valueAddedRates": [
        {
          "code": "retail",
          "label": "소매업 · 음식점업 · 재생용 재료수집 및 판매업",
          "rate": 0.15,
          "examples": "편의점, 옷가게, 식당, 카페, 분식집"
        },
        {
          "code": "manufacture",
          "label": "제조업 · 농업·임업 및 어업 · 소화물 전문 운송업",
          "rate": 0.2,
          "examples": "가구 제작, 반찬 제조, 농산물 재배, 퀵서비스"
        },
        {
          "code": "lodging",
          "label": "숙박업",
          "rate": 0.25,
          "examples": "게스트하우스, 민박, 모텔"
        },
        {
          "code": "construction",
          "label": "건설업 · 운수·창고업(소화물 전문 운송업 제외) · 정보통신업",
          "rate": 0.3,
          "examples": "인테리어, 실내건축, 화물운송, 웹개발·프로그래밍"
        },
        {
          "code": "professional",
          "label": "금융·보험 관련 서비스업 · 전문·과학 및 기술서비스업 · 사업시설관리·임대 서비스업 · 부동산 관련 서비스업 · 부동산임대업",
          "rate": 0.4,
          "examples": "디자인·번역·컨설팅(인물사진·행사영상 촬영 제외), 사무실 임대"
        },
        {
          "code": "other-service",
          "label": "그 밖의 서비스업",
          "rate": 0.3,
          "examples": "미용실, 학원, 수리업, 청소·세탁 등"
        }
      ],
      "excludedBusinessNote": "광업·도매업·부동산매매업·과세유흥장소 등과 직전 연도 공급대가 1억 400만원 이상인 사업자는 간이과세 대상이 아님(법 제61조, 시행령 제109조②)."
    },
    "cardCredit": [
      {
        "from": "2026-01-01",
        "to": "2027-12-31",
        "rate": 0.013,
        "cap": 10000000,
        "basis": "부가가치세법 제46조제1항제3호(2026.12.2. 국회 의결 개정으로 우대기한이 2027.12.31.까지 연장) — 카드·현금영수증 발행금액의 1.3%, 연 1,000만원 한도",
        "label": "2026~2027년 공급분"
      },
      {
        "from": "2028-01-01",
        "to": null,
        "rate": 0.01,
        "cap": 5000000,
        "basis": "부가가치세법 제46조제1항제3호 본칙 — 1%, 연 500만원 한도",
        "label": "2028년 이후 공급분"
      }
    ],
    "cardCreditEligibility": "소비자 상대 업종(시행령 제73조)의 개인사업자로서 직전 연도 사업장 공급가액 10억원 이하, 또는 영수증 발급 대상 간이과세자. 법인 제외.",
    "reporting": {
      "general": "일반과세자: 1기(1~6월) 7.25까지, 2기(7~12월) 다음 해 1.25까지",
      "simplified": "간이과세자: 1.1~12.31을 과세기간으로 다음 해 1.25까지 확정신고, 7월에 직전 납부세액의 50% 예정부과",
      "basis": "부가가치세법 제49조·제66조·제67조"
    }
  },
  "incomeTax": {
    "brackets": [
      {
        "upTo": 14000000,
        "rate": 0.06,
        "progressiveDeduction": 0,
        "label": "1,400만원 이하"
      },
      {
        "upTo": 50000000,
        "rate": 0.15,
        "progressiveDeduction": 1260000,
        "label": "1,400만원 초과 ~ 5,000만원 이하"
      },
      {
        "upTo": 88000000,
        "rate": 0.24,
        "progressiveDeduction": 5760000,
        "label": "5,000만원 초과 ~ 8,800만원 이하"
      },
      {
        "upTo": 150000000,
        "rate": 0.35,
        "progressiveDeduction": 15440000,
        "label": "8,800만원 초과 ~ 1억 5,000만원 이하"
      },
      {
        "upTo": 300000000,
        "rate": 0.38,
        "progressiveDeduction": 19940000,
        "label": "1억 5,000만원 초과 ~ 3억원 이하"
      },
      {
        "upTo": 500000000,
        "rate": 0.4,
        "progressiveDeduction": 25940000,
        "label": "3억원 초과 ~ 5억원 이하"
      },
      {
        "upTo": 1000000000,
        "rate": 0.42,
        "progressiveDeduction": 35940000,
        "label": "5억원 초과 ~ 10억원 이하"
      },
      {
        "upTo": null,
        "rate": 0.45,
        "progressiveDeduction": 65940000,
        "label": "10억원 초과"
      }
    ],
    "bracketBasis": "소득세법 제55조제1항 (2026년 귀속)",
    "personalDeductionPerPerson": 1500000,
    "personalDeductionBasis": "소득세법 제50조 — 기본공제 1인당 연 150만원(본인 포함)",
    "standardTaxCredit": 70000,
    "standardTaxCreditBasis": "소득세법 제59조의4제1항 — 근로소득이 없는 종합소득자 표준세액공제 7만원",
    "childTaxCredit": {
      "one": 150000,
      "two": 350000,
      "threePlusBase": 350000,
      "threePlusPerExtra": 300000,
      "basis": "소득세법 제59조의2제1항 — 1명 15만원, 2명 35만원, 3명 이상 35만원 + 2명 초과 1명당 30만원"
    },
    "localTaxRate": 0.1,
    "localTaxBasis": "지방세법 제103조의3 — 개인지방소득세는 소득세액의 10%",
    "ranges": "종합소득 과세표준 구간과 세율은 소득세법 제55조. 2026년 세제개편(2026.12.2. 의결)의 소득세율 변경 여부는 2027년 귀속부터 별도 확인 필요."
  },
  "saving": {
    "yellowUmbrella": {
      "limits": [
        {
          "maxIncome": 40000000,
          "limit": 6000000,
          "label": "사업소득금액 4,000만원 이하"
        },
        {
          "maxIncome": 60000000,
          "limit": 5000000,
          "label": "4,000만원 초과 ~ 6,000만원 이하"
        },
        {
          "maxIncome": 100000000,
          "limit": 4000000,
          "label": "6,000만원 초과 ~ 1억원 이하"
        },
        {
          "maxIncome": null,
          "limit": 2000000,
          "label": "1억원 초과"
        }
      ],
      "basis": "조세특례제한법 제86조의3제1항 — 납입액과 구간별 한도 중 적은 금액을 사업소득금액에서 소득공제. 부동산임대업 소득은 제외.",
      "excluded": "부동산임대업 소득은 공제 대상 아님"
    },
    "pensionAccount": {
      "limit": 9000000,
      "savingsAccountOnlyLimit": 6000000,
      "rateLowIncome": 0.15,
      "rateHighIncome": 0.12,
      "lowIncomeThreshold": 45000000,
      "basis": "소득세법 제59조의3제1항 — 연금저축 600만원, IRP 합산 900만원 한도. 종합소득금액 4,500만원 이하 15%, 초과 12% 세액공제."
    }
  }
};
