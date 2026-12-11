# KRILL 메신저형 AI 마케팅 에이전트 프로토타입

ATOMOS의 AI 마케팅 에이전트 KRILL을 메신저처럼 써 보는 인터랙티브 프로토타입이에요.
광고 계정, 결제, 플러그인 연결은 모두 화면 안에서만 동작하고 외부 서비스와 통신하지 않아요.

## 실행

```bash
npm install
npm run build        # dist/index.html + dist/img
```

`dist/index.html`을 브라우저로 열거나 아무 정적 호스팅에 올리면 돼요.

공유용 단일 파일(이미지까지 HTML 한 파일에 포함)이 필요하면:

```bash
npm run build:share  # share/KRILL-prototype.html
```

## 배포

Vercel은 `vercel.json` 설정대로 `npm run build` 후 `dist`를 배포해요.

## 구조

- `src/` React 18 소스 (store.jsx 상태·에이전트 엔진, chat.jsx 대화, agents.jsx 백스테이지, billing·plugins 등)
- `public/img/` 캐릭터·배경 이미지와 플러그인 로고
- `build.mjs` esbuild로 HTML 한 파일에 스크립트와 스타일을 묶어요
