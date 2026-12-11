# KRILL 프로토타입 작업 규칙

이 저장소가 KRILL 아티팩트의 원본 소스예요.

- 아티팩트: slug `997378df-6b3d-43f1-af24-651d6680baa5` (claude.ai 멀티파일 아티팩트, index.html + img/)
- 배포: Vercel이 main 브랜치를 `npm run build` → `dist/`로 배포해요 (vercel.json)

## 수정할 때 순서

1. `src/`, `public/img/`를 고쳐요. 빌드 결과물(dist/, share/)은 커밋하지 않아요.
2. `npm install && npm run build`로 `dist/index.html`과 `dist/img/`를 만들어요.
3. 아티팩트를 `dist/` 파일로 다시 게시해요 (`as`: index.html, img/<파일명>).
4. 같은 변경을 main에 커밋하고 푸시해요. 아티팩트와 저장소가 항상 같은 버전이어야 해요.

## 지켜야 할 것

- 광고 계정·결제·플러그인은 모두 화면 안에서만 동작하는 Mock이에요. 실제 외부 API를 호출하거나 계정에 연결하지 않아요.
- 실제 카드번호나 결제 인증 정보는 입력받지 않아요.
- 화면에 '예시 화면 · Mock · 시뮬레이션' 같은 안내 문구나 DEV 버튼을 넣지 않아요. 예외: 결제 화면의 "결제는 시뮬레이션이라 실제로 청구되지 않아요" 한 줄.
- 실제 서비스 로고는 `public/img/plg-*` 파일(사용자 제공)만 써요. 브랜드 로고를 새로 그리지 않아요.
