/* 자동 생성 파일 — 직접 수정하지 마세요.
 * 원본: data/tax-rates-2026.json  (생성: python3 tools/build_data.py)
 */
window.TAX_DATA = {
  "meta": {
    "site": "세금셈 (가안)",
    "version": "1.1.0",
    "asOf": "2026-12-19",
    "verifiedAt": "2026-12-17",
    "effectiveYear": 2026,
    "verification": {
      "lawText": "국가법령정보센터 현행 조문 대조 (부가가치세법 법률 제21065호, 2026.1.2. 시행 / 시행령 대통령령 제36133호, 2026.4.1. 시행)",
      "ntsManual": "국세청 부가가치세 신고안내 기준 확인",
      "pending": "홈택스 모의계산과의 값 대조는 배포 전 과제 (로그인 필요)",
      "expenseRates": "2026-12-19 국세청 2025년 귀속 경비율 고시(제2026-14호, 2026.3.30.)·장부기장의무 안내 화면 대조. 2026년 귀속 경비율은 2027년 3월경 고시 예정이라 2025년 귀속 값을 참고값으로 씀(확인 필요)."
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
        "label": "국세청 2025년 귀속 경비율 고시 (제2026-14호, 2026.3.30.) · 인적용역 4,000만원 기본율/초과율",
        "url": "https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?nttSn=1350024"
      },
      {
        "label": "국세청 장부기장의무 안내 (경비율 적용 기준·무기장가산세·기장세액공제)",
        "url": "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7669&mi=2231"
      },
      {
        "label": "소득세법 시행령 제143조 (추계결정 · 기준경비율 배율 2.8배/3.4배)",
        "url": "https://www.law.go.kr/법령/소득세법시행령"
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
  },
  "vatCompare": {
    "years": [
      2026,
      2027
    ],
    "invoiceThreshold": 48000000,
    "invoiceNote": "직전 연도 공급대가 4,800만원 이상인 간이과세자는 세금계산서를 발급하고, 4,800만원 미만이거나 신규 간이과세자의 첫 과세기간은 영수증만 발급(부가가치세법 제36조제1항제2호).",
    "yearNote": "2026년과 2027년은 간이과세 기준금액(1억 400만원)·납부면제(4,800만원)·카드 발행세액공제(1.3%·연 1,000만원)·전자세금계산서 발급세액공제(건당 200원·연 100만원, 2027.12.31.까지)가 같아 두 해 결과가 같습니다. 2028년부터 카드 공제는 1%·500만원입니다.",
    "periodNote": "과세유형은 판정한 해의 다음 해 7월 1일부터 1년간 적용(부가가치세법 제62조제1항). 예: 2026년 공급대가로 2027.7.1.~2028.6.30. 유형이 정해짐.",
    "excludedNote": "부동산임대업·과세유흥장소는 직전 연도 공급대가 4,800만원 이상이면 간이과세 배제(법 제61조제1항제3호). 제조업·도매업·전문직 등 배제 업종과 국세청 고시 배제 지역은 금액과 무관하게 일반과세.",
    "sweepLevels": [
      30000000,
      48000000,
      60000000,
      80000000,
      104000000
    ],
    "basis": "부가가치세법 제61조·제62조·제63조·제69조, 시행령 제109조제1항(1억 400만원)·제111조(업종별 부가가치율). 국세청 안내 화면 대조 2026-12-19."
  },
  "expenseRate": {
    "ratesYear": "2025년 귀속",
    "ratesNotice": "국세청 고시 제2026-14호 (2026.3.30.) 2025년 귀속 경비율",
    "ratesPendingNote": "2026년 귀속 경비율은 2027년 3월경 새로 고시됩니다. 그 전까지는 2025년 귀속 값을 참고값으로 쓰며, 신고 전 홈택스 경비율 조회로 확인 필요.",
    "groups": [
      {
        "code": "ga",
        "label": "가군 — 농업·임업·어업, 광업, 도매·소매업(상품중개업 제외), 부동산매매업, 그 밖의 사업",
        "simpleRateLimit": 60000000,
        "doubleEntryThreshold": 300000000
      },
      {
        "code": "na",
        "label": "나군 — 제조업, 숙박·음식점업, 건설업, 운수·창고업, 정보통신업, 금융·보험업, 상품중개업 등",
        "simpleRateLimit": 36000000,
        "doubleEntryThreshold": 150000000
      },
      {
        "code": "da",
        "label": "다군 — 부동산임대업, 전문·과학·기술서비스업, 교육서비스업, 보건업, 예술·스포츠·여가, 수리 및 기타 개인서비스업 등",
        "simpleRateLimit": 24000000,
        "doubleEntryThreshold": 75000000
      }
    ],
    "personalServiceSimpleRateLimit": 36000000,
    "personalServiceBookGroup": "da",
    "personalServiceBookGroupNote": "인적용역 사업자(940***)는 기장의무(간편장부·복식부기) 판단 시 다군 기준금액(7,500만원)을, 단순경비율 판단 시 3,600만원을 적용합니다(국세청 장부기장의무 안내).",
    "personalServiceNote": "수리 및 기타 개인서비스업 중 인적용역(업종코드 940***)은 단순경비율 판단 기준이 직전 연도 3,600만원입니다.",
    "personalServiceSplit": 40000000,
    "personalServiceSplitNote": "인적용역 사업소득자(940***)는 수입금액 4,000만원까지 단순경비율 기본율, 초과분은 초과율 적용(경비율 고시 제4조).",
    "multiplier": {
      "simpleBook": 2.8,
      "doubleEntry": 3.4
    },
    "multiplierNote": "기준경비율 소득금액이 단순경비율 소득금액 × 배율(간편장부대상자 2.8배, 복식부기의무자 3.4배) 이상이면 그 배율 금액으로 할 수 있음 — 2027년 12월 31일이 속하는 과세기간까지(소득세법 시행령 제143조제3항제1호).",
    "doubleEntryStandardFactor": 0.5,
    "doubleEntryStandardNote": "복식부기의무자는 기준경비율의 2분의 1을 적용(시행령 제143조제3항제1호다목).",
    "newBusinessNote": "신규사업자는 해당 연도 수입금액이 복식부기의무자 기준금액 미만이면 단순경비율, 이상이면 기준경비율 적용. 전문직(의사·변호사 등)·현금영수증 미가맹 등은 단순경비율 제외(시행령 제143조제7항).",
    "basis": "소득세법 제80조제3항, 시행령 제143조·제145조, 국세청 경비율 고시·장부기장의무 안내",
    "examples": [
      {
        "code": "940909",
        "label": "기타자영업 (컴퓨터 프로그래머 등)",
        "group": "da",
        "personalService": true,
        "simpleBase": 0.641,
        "simpleExcess": 0.497,
        "standard": 0.174,
        "verified": true
      },
      {
        "code": "940926",
        "label": "소프트웨어 프리랜서",
        "group": "da",
        "personalService": true,
        "simpleBase": 0.644,
        "simpleExcess": 0.502,
        "standard": 0.209,
        "verified": true
      },
      {
        "code": "940908",
        "label": "서적·학습지·화장품 등 방문판매원",
        "group": "da",
        "personalService": true,
        "simpleBase": 0.75,
        "simpleExcess": 0.65,
        "standard": 0.199,
        "verified": true
      },
      {
        "code": "940918",
        "label": "퀵서비스 배달원",
        "group": "da",
        "personalService": true,
        "simpleBase": 0.794,
        "simpleExcess": 0.712,
        "standard": 0.198,
        "verified": true
      },
      {
        "code": "940925",
        "label": "방과후강사",
        "group": "da",
        "personalService": true,
        "simpleBase": 0.693,
        "simpleExcess": 0.57,
        "standard": 0.193,
        "verified": true
      }
    ]
  },
  "bookkeeping": {
    "creditRate": 0.2,
    "creditCap": 1000000,
    "creditBasis": "소득세법 제56조의2 — 간편장부대상자가 복식부기로 기장·신고하면 산출세액(기장 소득 비율분)의 20%, 연 100만원 한도",
    "noBookPenaltyRate": 0.2,
    "noBookPenaltyBasis": "소득세법 제81조의5 — 간편장부대상자가 추계신고하면 산출세액 × (무기장 소득금액/종합소득금액) × 20%",
    "smallBusinessThreshold": 48000000,
    "smallBusinessNote": "신규 개업자, 직전 연도 수입금액 4,800만원 미만, 연말정산 사업소득만 있는 사람은 무기장가산세 제외(소규모사업자).",
    "doubleEntryNoBookNote": "복식부기의무자가 추계신고하면 신고하지 않은 것으로 보아 무신고가산세(무신고 납부세액 20%, 수입금액 × 0.07%, 무기장가산세 중 큰 금액)가 붙습니다."
  },
  "checklist": [
    {
      "id": "yellow-umbrella",
      "title": "노란우산공제 한도까지 납입했나요?",
      "basis": "조세특례제한법 제86조의3",
      "tip": "소득공제라 내 최고 세율 구간에서 효과가 큽니다. 부동산임대업 소득은 제외."
    },
    {
      "id": "pension",
      "title": "연금저축·IRP 세액공제 한도(900만원)를 채웠나요?",
      "basis": "소득세법 제59조의3",
      "tip": "12월 31일까지 납입분이 그해 공제 대상입니다. 연금저축 단독 한도는 600만원."
    },
    {
      "id": "bookkeeping",
      "title": "장부를 쓰고 있나요? (간편장부·복식부기)",
      "basis": "소득세법 제56조의2·제81조의5",
      "tip": "간편장부대상자가 복식부기로 신고하면 기장세액공제, 추계신고하면 무기장가산세가 붙을 수 있습니다."
    },
    {
      "id": "expense-method",
      "title": "단순경비율·기준경비율 중 내가 어느 쪽인지 확인했나요?",
      "basis": "소득세법 시행령 제143조",
      "tip": "직전 연도 수입금액이 기준을 넘으면 기준경비율이라 증빙한 주요경비만 인정됩니다."
    },
    {
      "id": "card-credit",
      "title": "카드·현금영수증 매출 발행세액공제를 신고서에 넣었나요?",
      "basis": "부가가치세법 제46조",
      "tip": "2026~2027년 공급분 1.3%, 연 1,000만원 한도. 소비자 상대 업종 개인사업자."
    },
    {
      "id": "vat-type",
      "title": "내년 7월 과세유형(간이·일반)이 바뀌는지 확인했나요?",
      "basis": "부가가치세법 제61조·제62조",
      "tip": "연 공급대가 1억 400만원 이상이면 다음 해 7월부터 일반과세, 4,800만원 이상이면 세금계산서 발급 간이과세자."
    },
    {
      "id": "business-card",
      "title": "사업용 신용카드를 홈택스에 등록했나요?",
      "basis": "국세청 홈택스 사업용 신용카드 등록",
      "tip": "등록하면 매입 내역이 자동으로 모여 부가세 매입 공제·경비 정리에 씁니다."
    },
    {
      "id": "evidence",
      "title": "경비 지출 때 세금계산서·카드·현금영수증(적격증빙)을 받았나요?",
      "basis": "소득세법 제160조의2",
      "tip": "증빙이 없으면 경비로 인정받기 어렵고 가산세가 붙을 수 있습니다(가산세율은 확인 필요)."
    },
    {
      "id": "deadline",
      "title": "신고 기한을 달력에 넣었나요?",
      "basis": "부가가치세법 제49조·제67조, 소득세법 제70조",
      "tip": "부가세 1월 25일(간이·일반 2기)·7월 25일(일반 1기), 종합소득세 5월 31일(성실신고확인 대상 6월 30일)."
    }
  ]
};
