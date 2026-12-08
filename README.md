# 리셀 노트 (Resell Note)

> **리셀을 처음 시작하는 사람**을 위한 무료 웹 도구.
> 매입가만 넣으면 **최소 본전 판매가(손익분기 판매가)** 를 바로 알려주고, 4곳 시세 확인과 장부 기록까지 한 화면에서 끝납니다.

- **성격**: 정적 웹사이트 1장 + Vercel 서버리스 함수 1개 (프레임워크 없음, 빌드 없음)
- **비용**: Vercel 무료(Hobby) 플랜 기준 **0원**으로 배포 가능
- **로그인·회원가입**: 없음. 입력한 장부/시세 데이터는 **사용자 브라우저(localStorage)** 에만 저장됩니다.
- **기본 URL**: 배포 후 `https://<프로젝트이름>.vercel.app`

---

## 1. 무엇을 해 주나요?

### ① 본전 · 마진 계산기 (핵심)
- **최소 본전 판매가**를 가장 크게 보여 줍니다. (= 이 가격에 팔면 순수익 0원)
  - 공식: `본전 판매가 = (매입가 + 배송비 + 포장비 + 기타 비용) ÷ (1 − 수수료율)`
  - 원 단위 **올림** 처리해서, 표시된 가격 이상이면 손해가 아니도록 계산합니다.
- 함께 보여 주는 값: **예상 순수익 / ROI(총투자금 대비) / 마진율(판매가 대비) / 본전 대비 여유**
- **플랫폼 프리셋**: KREAM 3% · 번개장터 3.5% · 당근 0% · 스마트스토어 5.5% · 직접입력
  - 프리셋을 고르면 **초보용 주의점**(검수·정산·직거래 주의 등)이 바로 아래에 표시됩니다.
- 판매가·수수료를 바꾸면 즉시 재계산. 입력값은 브라우저에 기억되어 다음 방문 때 그대로 나옵니다.

### ② 초보 리셀러 감 잡기 가이드
- 3단계 요약: **시세 확인 → 본전 계산 → 기록**
- **체크리스트 8개** (정품·박스·택 확인, 수수료·배송비 빼먹지 않기, 4곳 시세 비교, 반품 대비 등) — 진행률 표시, 브라우저에 저장
- **시세 4곳 원클릭 검색**: KREAM · 번개장터 · 당근 · 네이버쇼핑 (상품명 하나로 동시에)

### ③ 시세 워치 & 장부
- **시세 검색 바**: 4곳 직접 검색 링크 + (API 키 설정 시) **네이버 최저가 조회**
- **시세 워치**: 목표 매입가를 정해 두면 “지금 시세가 목표 이하인지” 배지로 표시
- **내 장부**: 계산기에서 저장 → 보유중/판매완료 토글 → 확정 순수익·재고 원가·판매 건수 요약 → **CSV 내려받기**
- 데이터는 서버로 전송되지 않습니다. 브라우저를 바꾸거나 데이터를 지우면 사라지므로, 중요한 기록은 CSV로 백업하세요.

---

## 2. 폴더 구조

```
public-resell-web/
├── index.html            # 전체 화면 (HTML + CSS + JS 한 파일)
├── api/
│   └── naver-search.js   # 네이버 쇼핑 검색 프록시 (Vercel Serverless Function)
├── vercel.json           # 보안 헤더·캐시·함수 설정
├── .gitignore
└── README.md
```

`index.html` 안에서 **CSS는 `<style>`**, **JS는 맨 아래 `<script>`** 에 있습니다.
계산 로직은 `/* ==== PURE CALC START ==== */ ~ END */` 구간의 `computeResult()` 함수 하나에 모여 있어 테스트하기 쉽습니다.

---

## 3. 로컬에서 확인하기

### (a) 파일로 바로 열기 — 가장 빠름
`index.html` 을 브라우저로 열면 계산기·가이드·시세 워치·장부가 모두 동작합니다.
단, `file://` 에서는 `/api/naver-search` 가 없으므로 **‘네이버 최저가 조회’만 자동으로 4곳 검색 링크로 대체**됩니다. (의도된 동작)

### (b) Vercel CLI로 API까지 확인
```bash
npm i -g vercel     # 한 번만
cd public-resell-web
vercel dev          # http://localhost:3000
```
`vercel dev` 중에는 `/api/naver-search` 도 함께 뜹니다. (키를 넣지 않으면 `{"configured": false, "items": []}` 가 200으로 돌아옵니다.)

---

## 4. Vercel에 무료 배포하기 (GitHub 연동)

1. 이 폴더를 GitHub 저장소로 올립니다. (이미 `resell-note` 저장소에 올라가 있다면 3번으로)
   ```bash
   cd public-resell-web
   git init -b main
   git add .
   git commit -m "feat: 리셀 노트 초기 버전"
   gh repo create resell-note --public --source=. --push
   ```
2. [vercel.com](https://vercel.com) 로그인 → **Add New → Project** → `resell-note` 저장소 **Import**
3. 설정은 그대로 두면 됩니다.
   - **Framework Preset**: `Other`
   - **Build Command**: 비움 / **Output Directory**: 비움 (정적 파일 + `api/` 함수 자동 인식)
4. **Deploy** → `https://resell-note-xxxx.vercel.app` 주소가 나옵니다.
5. 이후 `main` 브랜치에 push할 때마다 자동으로 다시 배포됩니다.

> 도메인을 붙이고 싶다면 Vercel 프로젝트 → **Settings → Domains** 에서 추가하면 됩니다. (무료 플랜도 커스텀 도메인 연결 가능)

---

## 5. 네이버 쇼핑 API 연결하기 (선택, 무료)

키를 넣지 않아도 사이트는 정상 동작합니다. 넣으면 **‘네이버 최저가 조회’** 버튼이 살아납니다.

### ① 네이버 개발자 센터에서 키 발급
1. <https://developers.naver.com> 접속 → 네이버 계정으로 로그인
2. **Application → 애플리케이션 등록**
   - 애플리케이션 이름: `리셀 노트`
   - 사용 API: **검색**
   - 비로그인 오픈 API 서비스 환경: **WEB** → 서비스 URL에 배포 주소(예: `https://resell-note.vercel.app`) 입력
3. 등록 후 **Client ID** 와 **Client Secret** 을 복사합니다.

### ② Vercel에 환경변수 등록
1. Vercel 프로젝트 → **Settings → Environment Variables**
2. 아래 두 개를 추가 (Production / Preview / Development 모두 체크 권장)

   | Name | Value |
   |---|---|
   | `NAVER_CLIENT_ID` | 발급받은 Client ID |
   | `NAVER_CLIENT_SECRET` | 발급받은 Client Secret |

3. **Deployments → 최신 배포 → Redeploy** (환경변수는 재배포해야 반영됩니다)

### ③ 확인
브라우저에서 `https://<배포주소>/api/naver-search?q=덩크로우` 를 열어 보세요.

- 키가 없을 때 → `{"configured": false, "items": [], ...}` (HTTP 200)
- 키가 있을 때 → `{"configured": true, "query": "덩크로우", "items": [{ "title": "...", "price": 129000, "mall": "...", "link": "...", "image": "..." }, ...]}`

> **참고**
> - Client Secret은 **브라우저로 절대 나가지 않습니다.** 서버 함수가 대신 호출하고, 프런트엔드는 정리된 값만 받습니다.
> - 네이버 검색 API는 무료 쿼터가 있지만 정확한 일일 한도·정책은 바뀔 수 있으니 [네이버 개발자 센터 공지](https://developers.naver.com/notice)를 확인하세요.
> - 응답은 `s-maxage=60` 으로 1분간 캐시되어 같은 검색어 반복 호출을 줄입니다.

---

## 6. 자주 손보는 곳 (커스터마이징)

| 바꾸고 싶은 것 | 위치 |
|---|---|
| 브랜드 색 | `index.html` 의 `:root { --accent: ... }` (다크 모드는 `[data-theme="dark"]` 블록) |
| 플랫폼 수수료·팁 문구 | `index.html` 의 `PLATFORMS` 객체 + 프리셋 버튼(`data-fee`) |
| 체크리스트 항목 | `index.html` 의 `CHECKLIST` 배열 |
| 시세 검색 링크 | `index.html` 의 `searchTargets()` 함수 |
| 광고/제휴 배너 | `index.html` 의 `[광고 / 제휴 슬롯 — AD SLOT]` 주석 블록 |
| API 응답 형태 | `api/naver-search.js` 의 `items` 매핑 부분 |

---

## 7. 수수료 기준과 한계 (꼭 읽어 주세요)

- 프리셋 수수료율은 **초보자가 감을 잡기 위한 참고값**입니다.
  실제 수수료는 카테고리·판매자 등급·결제 수단·광고비·쿠폰에 따라 달라집니다.
- 배송비는 “내가 실제로 부담하는 금액”을 넣어야 정확합니다. (구매자 부담이면 0원)
- 시세 정보(네이버 최저가 포함)는 **판매처 기준가**이며 배송비·상태·구성이 다를 수 있습니다.
- 이 도구는 투자·구매 권유가 아니며, 거래 판단과 책임은 판매자 본인에게 있습니다.

---

## 8. 광고 / 제휴 슬롯에 대해

`index.html` 하단에 `AD SLOT` 주석 블록을 미리 만들어 두었습니다. 주석을 풀고 제휴 링크·배너를 넣으면 바로 노출됩니다.

- **쿠팡 파트너스는 만 19세 이상만 가입할 수 있습니다.** (청소년 보호 정책)
  생일이 지나기 전에는 슬롯 자리만 잡아 두고, 가입 요건이 되면 신청하는 흐름을 권합니다.
- 광고 링크에는 `rel="sponsored nofollow noopener"` 를, 배너에는 **“광고” 표기**를 함께 넣으세요.
- 제휴 링크는 `target="_blank"` 로 열어 사용자가 원래 사이트로 돌아오기 쉽게 합니다.

---

## 9. 배포 전 체크리스트

- [ ] `index.html` 을 열어 계산기 숫자가 정상인지 확인 (예: 매입 139,000 / 판매 185,000 / 수수료 3% → 본전 147,423원)
- [ ] 모바일 화면에서 표가 넘치지 않는지 확인
- [ ] 다크 모드 토글이 동작하는지 확인
- [ ] `api/naver-search.js` 문법 확인: `node --check api/naver-search.js`
- [ ] `vercel.json` 이 유효한 JSON인지 확인
- [ ] README의 배포 주소·저장소 이름이 실제와 맞는지 확인

---

## 라이선스 / 사용

개인·소상공인이 자유롭게 사용·수정할 수 있도록 공개한 예제입니다. 외부에 배포할 때는 사이트 하단의 면책 문구를 그대로 두는 것을 권합니다.
