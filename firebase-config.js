// Firebase 콘솔 > 프로젝트 설정 > 내 앱 > 웹 앱(te-resv)의 firebaseConfig 값 (공개용 식별자 — 보안은 Firestore 규칙이 담당)
window.TE_FIREBASE = {
  apiKey: "AIzaSyAoEmuo4UEoPXjKTEYnFs1SP4hk3XqcHZw",
  authDomain: "tire-eagles-resv.firebaseapp.com",
  projectId: "tire-eagles-resv",
  storageBucket: "tire-eagles-resv.firebasestorage.app",
  messagingSenderId: "1059660648563",
  appId: "1:1059660648563:web:24e7d8186820e824c0da06",
  recaptchaKey: "6LdX8kAuAAAAAF24DDraaHNQNqTHs9hPeMNP21e2" // 앱 체크용 reCAPTCHA 사이트 키(공개용, te-osong.github.io 도메인 전용)
};
// 지점 표기 — 2호점·3호점은 이 두 값과 위 Firebase 설정만 바꿔 같은 앱을 씁니다.
window.TE_SHOP = { brand: "타이어이글스", branch: "오송점" };
// 캡처 읽기에 쓰는 제미나이 모델(앞에서부터 시도)
window.TE_AI_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];
