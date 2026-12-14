import React, { useId } from 'react';

// SVG 그라디언트 id가 화면 여러 곳에서 겹치지 않게 해요
export const useSvgId = (p) => p + useId().replace(/:/g, '');
import { PLATFORM_META, MEDIA_META } from './data.js';
import { face, fam, IMG } from './assets.js';


// SOFT FUTURISM 팔레트 — 업무 UI는 화이트 + ATOMOS Blue, 세계관 그래픽에서만 따뜻한 보조색을 써요.
export const C = {
  atomos: '#163591', action: '#0038FF', deep: '#080F24', aqua: '#74CFFF', ivory: '#FFF2DA', peach: '#FFBA9A',
  amber: '#FFCB68', lavender: '#C8B9F4', marine: '#BFE2D1', mist: '#F7F9FC',
  seed: '#FFCB68', seedEdge: '#EDA846', water: '#E8EFFF', ocean: '#99B5FF',
};

// 캐릭터는 캐릭터 시트의 3D 렌더를 잘라 써요. 표정은 바이저 디스플레이 6종이에요.
export const EXPRESSIONS = ['dots', 'happy', 'spark', 'curious', 'focus', 'calm'];

// 머리만: 프로필 · 로고 마크 · 상태 표정 (작은 크기에서도 바이저로 알아볼 수 있어요)
export function AblooHead({ size = 36, expr = 'dots', bg = true }) {
  return (
    <span className={`abloo-head ${bg ? 'has-bg' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <img src={face(expr)} alt="" draggable="false" />
    </span>
  );
}

// KRILL 로고 — 심볼(네 잎 마크) + 워드마크. 원본 SVG의 안쪽 그림자(엠보싱)까지 그대로 써요.
const KR_LETTERS = [
  'M1265.05 33.5623L1309.73 109.498C1311.08 111.738 1311.75 114.762 1311.75 118.57C1311.75 124.17 1310.41 129.322 1307.72 134.026L1206.58 309.418C1203.89 313.898 1200.09 317.706 1195.16 320.842C1190.23 323.978 1185.53 325.546 1181.05 325.546H1100.41C1094.13 325.546 1091 322.858 1091 317.482C1091 315.018 1091.89 312.33 1093.69 309.418L1196.17 132.01L1249.59 39.2743C1252.95 33.4503 1256.53 30.5383 1260.34 30.5383C1262.36 30.5383 1263.93 31.5463 1265.05 33.5623Z',
  'M1135.44 33.5623L1180.13 109.498C1181.47 111.738 1182.14 114.762 1182.14 118.57C1182.14 124.17 1180.8 129.322 1178.11 134.026L1076.97 309.418C1074.29 313.898 1070.48 317.706 1065.55 320.842C1060.62 323.978 1055.92 325.546 1051.44 325.546H970.797C964.525 325.546 961.389 322.858 961.389 317.482C961.389 315.018 962.285 312.33 964.077 309.418L1066.56 132.01L1119.98 39.2743C1123.34 33.4503 1126.93 30.5383 1130.73 30.5383C1132.75 30.5383 1134.32 31.5463 1135.44 33.5623Z',
  'M924.18 325.546H843.54C837.268 325.546 834.132 322.858 834.132 317.482C834.132 315.018 834.916 312.33 836.484 309.418L920.484 164.266C922.948 159.786 926.644 155.978 931.572 152.842C936.724 149.706 941.428 148.138 945.684 148.138H1026.32C1032.6 148.138 1035.73 150.826 1035.73 156.202C1035.73 158.666 1034.95 161.354 1033.38 164.266L949.38 309.418C946.916 313.898 943.108 317.706 937.956 320.842C933.028 323.978 928.436 325.546 924.18 325.546Z',
  'M662.706 148.138H888.498C894.77 148.138 897.906 150.826 897.906 156.202C897.906 158.666 897.01 161.354 895.218 164.266L876.738 196.522C874.274 201.002 870.466 204.81 865.314 207.946C860.386 211.082 855.682 212.65 851.202 212.65H770.562C764.514 212.65 761.49 209.962 761.49 204.586C761.49 202.122 762.274 199.434 763.842 196.522L773.25 180.394C774.818 177.482 775.602 174.794 775.602 172.33C775.602 166.954 772.466 164.266 766.194 164.266C761.938 164.266 757.234 165.834 752.082 168.97C747.154 172.106 743.458 175.914 740.994 180.394L666.402 309.418C663.938 313.898 660.13 317.706 654.978 320.842C650.05 323.978 645.346 325.546 640.866 325.546H560.226C554.178 325.546 551.154 322.858 551.154 317.482C551.154 315.018 551.938 312.33 553.506 309.418L637.17 164.266C639.858 159.786 643.666 155.978 648.594 152.842C653.522 149.706 658.226 148.138 662.706 148.138Z',
  'M623.665 164.266L605.185 196.522C602.497 201.002 598.689 204.81 593.761 207.946C588.833 211.082 584.129 212.65 579.649 212.65H513.121C505.729 212.65 502.033 214.89 502.033 219.37C502.033 220.49 502.481 221.722 503.377 223.066L540.673 286.906C542.017 289.146 542.689 292.17 542.689 295.978C542.689 301.578 541.345 306.73 538.657 311.434C536.417 315.242 532.945 318.602 528.241 321.514C523.537 324.202 518.945 325.546 514.465 325.546H433.825C427.553 325.546 424.417 322.858 424.417 317.482C424.417 315.018 425.313 312.33 427.105 309.418L473.473 228.778C475.265 225.866 476.161 223.178 476.161 220.714C476.161 215.338 473.025 212.65 466.753 212.65C462.273 212.65 457.569 214.218 452.641 217.354C447.713 220.49 443.905 224.298 441.217 228.778L394.849 309.418C392.161 313.898 388.353 317.706 383.425 320.842C378.497 323.978 373.793 325.546 369.313 325.546H288.673C282.401 325.546 279.265 322.858 279.265 317.482C279.265 315.018 280.161 312.33 281.953 309.418L437.857 39.2743C441.217 33.4503 444.801 30.5383 448.609 30.5383C450.625 30.5383 452.193 31.5463 453.313 33.5623L498.001 109.498C499.345 111.738 500.017 114.762 500.017 118.57C500.017 124.17 498.673 129.322 495.985 134.026L469.105 180.394C467.537 183.306 466.753 185.994 466.753 188.458C466.753 193.834 469.889 196.522 476.161 196.522C480.641 196.522 485.345 194.954 490.273 191.818C495.201 188.682 498.897 184.874 501.361 180.394L510.769 164.266C513.457 159.786 517.265 155.978 522.193 152.842C527.121 149.706 531.825 148.138 536.305 148.138H616.945C623.217 148.138 626.353 150.826 626.353 156.202C626.353 158.666 625.457 161.354 623.665 164.266Z',
];
export const KR_MARK = 'M134.548 156.615C152.761 125.069 141.953 84.7318 110.407 66.5188C78.8611 48.3059 38.5238 59.1144 20.3106 90.66C2.09756 122.206 12.9055 162.544 44.4514 180.757C75.9973 198.97 116.335 188.161 134.548 156.615ZM309.004 156.615C327.217 125.069 316.408 84.732 284.862 66.519C253.317 48.3061 212.979 59.1144 194.766 90.6602C182.648 111.649 183.378 136.53 194.515 156.196C201.265 168.116 204.627 182.963 197.778 194.826C190.855 206.817 176.092 211.287 162.247 211.282C139.443 211.272 117.26 223.102 105.039 244.269C86.8261 275.815 97.6349 316.154 129.181 334.367C160.727 352.58 201.065 341.77 219.278 310.225C231.241 289.504 230.682 264.991 219.95 245.445C213.305 233.343 209.991 218.387 216.894 206.431C223.873 194.344 238.708 189.776 252.664 189.598C275.161 189.311 296.938 177.514 309.004 156.615Z';
// 원본의 안쪽 그림자 두 겹: 오른쪽 아래 흰 하이라이트 + 왼쪽 위 회색 그림자
function KrEmboss({ id, x, y, w, h }) {
  return (
    <filter id={id} x={x} y={y} width={w} height={h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
      <feFlood floodOpacity="0" result="bg" />
      <feBlend mode="normal" in="SourceGraphic" in2="bg" result="shape" />
      <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="ha" />
      <feOffset dx="8" dy="8" />
      <feGaussianBlur stdDeviation="2" />
      <feComposite in2="ha" operator="arithmetic" k2="-1" k3="1" />
      <feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.4 0" />
      <feBlend mode="normal" in2="shape" result="e1" />
      <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="ha2" />
      <feOffset dx="-8" dy="-8" />
      <feGaussianBlur stdDeviation="2" />
      <feComposite in2="ha2" operator="arithmetic" k2="-1" k3="1" />
      <feColorMatrix type="matrix" values="0 0 0 0 0.587684 0 0 0 0 0.587684 0 0 0 0 0.587684 0 0 0 0.25 0" />
      <feBlend mode="normal" in2="e1" />
    </filter>
  );
}
export function Wordmark({ size = 20, inverse = false }) {
  const id = useSvgId('kr');
  return (
    <span className={`wordmark ${inverse ? 'is-inverse' : ''}`} style={{ fontSize: size }}>
      <svg className="kr-logo" viewBox="0 0 1325 356" role="img" aria-label="KRILL">
        <defs>
          <KrEmboss id={`${id}w`} x="275.265" y="26.5383" w="1040.49" h="303.008" />
          <KrEmboss id={`${id}m`} x="7.46313" y="53.6716" w="314.388" h="293.542" />
        </defs>
        <g filter={`url(#${id}w)`} fill="currentColor">{KR_LETTERS.map((d, i) => <path key={i} d={d} />)}</g>
        <g filter={`url(#${id}m)`} fill="currentColor"><path d={KR_MARK} /></g>
      </svg>
    </span>
  );
}

// 접힌 사이드바처럼 좁은 자리에는 심볼만 써요
export function LogoMark({ size = 24 }) {
  return (
    <svg className="kr-mark" width={size} height={size} viewBox="4 40 320 320" role="img" aria-label="KRILL">
      <path d={KR_MARK} fill="currentColor" />
    </svg>
  );
}

export function Logo({ onClick }) {
  const inner = <Wordmark size={20} />;
  return onClick ? (
    <button className="logo" onClick={onClick} aria-label="KRILL 홈">{inner}</button>
  ) : (
    <span className="logo">{inner}</span>
  );
}

// 별사탕·진주를 닮은 유기적인 BLOOM SEED 윤곽
export function seedPath(cx, cy, r, bumps = 7, amp = 0.13, rot = 0, n = 96) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = r * (1 + amp * Math.cos(bumps * t + rot) + amp * 0.35 * Math.cos(3 * t + rot * 1.7));
    const x = cx + rr * Math.cos(t);
    const y = cy + rr * Math.sin(t);
    d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return d + 'Z';
}

export function Seed({ cx, cy, r, rot = 0, bumps = 7, color = C.seed, edge = C.seedEdge, className, style, highlight = true }) {
  return (
    <g className={className} style={style}>
      <path d={seedPath(cx, cy, r, bumps, 0.13, rot)} fill={color} stroke={edge} strokeWidth={Math.max(0.6, r * 0.08)} />
      {highlight && <ellipse cx={cx - r * 0.32} cy={cy - r * 0.34} rx={r * 0.26} ry={r * 0.18} fill="#fff" opacity="0.75" transform={`rotate(-28 ${cx - r * 0.32} ${cy - r * 0.34})`} />}
    </g>
  );
}

// 캐릭터 패밀리 — 블룸(성장) · 플로우(연결) · 클라우드(분석) · 블록(실행)
export const FAMILY = {
  bloom: { name: '블룸', en: 'Bloom', role: '성장과 확장의 에너지' },
  flow: { name: '플로우', en: 'Flow', role: '흐름과 연결' },
  cloud: { name: '클라우드', en: 'Cloud', role: '분석과 정리' },
  block: { name: '블록', en: 'Block', role: '구조화와 실행' },
  scout: { name: '스카우트', en: 'Scout', role: '업무 발견' },
};
export function Family({ kind = 'bloom', size = 64, label }) {
  return <img className={`family fm-${kind}`} src={fam(kind)} width={size} alt={label || ''} aria-hidden={label ? undefined : true} draggable="false" />;
}

// 업무 상태 → 캐릭터 패밀리: 수집(클라우드) · 연결(플로우) · 확인(블록) · 완성(블룸)
const PHASE_FAMILY = { collect: 'cloud', connect: 'flow', review: 'block', create: 'bloom', warn: 'block', error: 'cloud' };
export function AgentMotion({ phase = 'collect', size = 44 }) {
  return <span className={`am am-${phase}`} style={{ width: size, height: size }} aria-hidden="true"><Family kind={PHASE_FAMILY[phase] || 'cloud'} size={size * 0.86} /></span>;
}

// 채팅에서 AI 메시지를 표시하는 작은 마크
export function AiMark() {
  return <span className="ai-mark" aria-hidden="true"><AblooHead size={18} /></span>;
}

// KRILL 전신 — 캐릭터 시트 3D 렌더 (pose: hero · tablet · crouch · orb · walk · ring)
export function Abloo({ pose = 'hero', height = 160, float = false, label = 'KRILL', className = '' }) {
  return <img className={`abloo-img ${float ? 'abloo-float' : ''} ${className}`} src={IMG[pose] || IMG.hero} style={{ height }} alt={label} draggable="false" />;
}
export const Explorer = ({ size = 120, float, label }) => <Abloo height={size * 1.3} float={float} label={label} />;

export function PlatformMark({ id, size }) {
  const p = PLATFORM_META[id] || { mark: '?', color: '#737373', name: id };
  if (p.logo) return <span className={`pmark is-logo ${size === 'lg' ? 'pmark-lg' : ''}`} style={p.logoBg ? { background: p.logoBg, boxShadow: 'none' } : undefined} aria-hidden="true"><img src={p.logo} alt="" /></span>;
  return <span className={`pmark ${size === 'lg' ? 'pmark-lg' : ''}`} style={{ background: p.color }} aria-hidden="true">{p.mark}</span>;
}
export function MediaMark({ media }) {
  const p = MEDIA_META[media] || { mark: '?', color: '#737373' };
  return <span className="pmark" style={{ background: p.color }} aria-hidden="true">{p.mark}</span>;
}

// 빈 화면 일러스트: KRILL이 무언가를 찾고 있는 얼굴
export function EmptyArt({ kind = 'search' }) {
  return (
    <span className="art empty-art" aria-hidden="true">
      <AblooHead size={72} expr={kind === 'error' ? 'calm' : 'curious'} />
    </span>
  );
}

// KRILL 프로필 이미지 — 상태에 따라 바이저 표정이 바뀌어요 (상태는 아이콘 · 텍스트로도 함께 알려요)
const STATUS_EXPR = { idle: 'dots', working: 'focus', waiting: 'curious', done: 'happy' };
export function Avatar({ size = 36, status, expr, label = 'KRILL 프로필' }) {
  const dot = status && { idle: '#16803D', working: '#0038FF', waiting: '#B7791F', done: '#16803D' }[status];
  return (
    <span className="avatar-ab" style={{ width: size, height: size }} role="img" aria-label={label}>
      <AblooHead size={size} expr={expr || STATUS_EXPR[status] || 'dots'} />
      {dot && <i className="ab-dot" style={{ background: dot }} aria-hidden="true" />}
    </span>
  );
}

