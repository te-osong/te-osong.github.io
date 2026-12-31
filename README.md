# 타이어이글스 예약 통합관리 앱

정적 페이지(GitHub Pages) + Firebase(Authentication, Firestore · 프로젝트 `tire-eagles-resv`, 서울 리전)로 동작합니다.

- `index.html` — 앱 본체 / `fb.js` — Firebase 어댑터 / `firebase-config.js` — 프로젝트 설정값
- `firestore.rules` — 보안 규칙(콘솔 > Firestore > 규칙에 게시된 내용과 동일하게 유지)
- `tools/stock-sheet.gs.txt` — 재고현황 구글시트에 넣는 스크립트 원본(비밀값 KEY는 빠져 있음. 시트의 스크립트에만 들어 있다)
- `manifest.webmanifest`, `sw.js`, `icon-*.png` — 홈 화면 설치(PWA)

## 데이터
- `meta/shop` — 매장 정보, `ownerUid`(최초 가입자 = 사장)
- `staff/{uid}` — 직원(name, role: owner/staff, status: pending/active/out)
- `stock/now` — 재고(구글시트 '타이어이글스_재고현황' 스크립트가 약 10분마다 보냄: at, rows=[[구분,브랜드,사이즈,패턴,수량]] JSON 문자열, pv·pn=공장도가 목록 판·조각 수)
- `stock/price0..n` — 공장도가 목록(시트 '공가' 탭, 바뀔 때만 보냄: rows=[[사이즈키,브랜드,패턴명,영문명,규격,공장도가,등급·시즌,비고]], price0에 alias=패턴 약어표)
- `stock/parts` — 배터리·패드 재고(시트 '배터리'·'패드' 탭: at, batt=[[용량,AH,매입단가,공가,판매금액,적용차종,현재고,비고]], pad=[[브랜드,코드,호환코드,매입가,대표차종,현재고,메모]] JSON 문자열)
- `meta/inbox` — 앱 입고함 토큰(재고현황 시트가 만든다), `inbox/<토큰>/items/{id}` — 앱에서 넣은 배터리·패드 입고(at, date, type, code, qty, memo, uid). 시트가 약 10분마다 읽어 '부품입출고' 탭에 적고, 가져간 기록번호를 `stock/parts.seen` 으로 돌려준다
- `notices/{id}` — 공지(title, body, pinned=상단 고정한 시각, pics=[{id,w,h}] 사진 순서), 공지 사진은 한 장씩 `notices/{사진 번호}`(of=공지 번호, img, at. createdAt 이 없어 목록 조회에 안 걸림), `notices/_meta` — 월 목표·마감자료
- `reservations/{id}` — 예약·문의(date, time, platform, kind, name, phone, carNo, carModel, work, quote, memo, status)

## 권한
- 직원 등록 신청(이름 + 4자리 비밀번호) → 승인 대기 → 사장이 승인해야 예약 열람·입력
- 예약 데이터는 승인된 직원만 읽고 씁니다. 이 저장소에는 고객 정보를 올리지 않습니다.

## 속도 관련 약속
- `fb.js`·`firebase-config.js`를 고치면 `index.html`의 `?v=번호`(3곳)와 `sw.js`의 `V`·`C`를 함께 올린다. 번호가 같으면 저장해 둔 옛 파일을 그대로 쓴다.
- 먼저 받기: 로그인한 기기는 `index.html` 맨 위 `__early`가 3일 전부터의 예약만 가볍게 받아 홈을 먼저 그리고, Firebase 부품은 그 뒤에 받는다. 60일치가 오기 전(`S.part`)에는 건수·없음 표시·알림을 확정해서 보여 주지 않는다. 보안 규칙은 똑같이 적용되고, 받은 예약은 기기에 저장하지 않는다.
- Firebase 판(13.4.0)을 바꾸면 `fb.js`의 `LIB`·`te-lib-…` 이름과 `sw.js`를 함께 고친다.
- 앱 체크·제미나이 부품은 사진 화면에서만 받는다. 콘솔에서 Firestore·Authentication 앱 체크 '적용'을 켜려면 먼저 `fb.js`의 `loadAI` 순서를 되돌려야 한다.
