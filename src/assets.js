// 브랜드 이미지 — Figma 이미지 생성(배경) + 캐릭터 시트 3D 렌더(KRILL · 패밀리 · 표정) 컷아웃
// 게시할 때 img/ 폴더가 페이지와 함께 올라가요.
const P = 'img/';
export const IMG = {
  surface: P + 'env-surface.webp',
  collect: P + 'env-collect.webp',
  connect: P + 'env-connect.webp',
  create: P + 'env-create.webp',
  home: P + 'home-hero.webp',
  hero: P + 'abloo-hero.webp',
  tablet: P + 'abloo-tablet.webp',
  crouch: P + 'abloo-crouch.webp',
  ring: P + 'abloo-ring.webp',
};
export const face = (expr) => `${P}face-${expr}.webp`;
export const fam = (kind) => `${P}fam-${kind}.webp`;
