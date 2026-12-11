import React from 'react';

// 광고 소재 썸네일 — 원본 이미지 대신 SVG로 그린 프로토타입 예시 그래픽
const RATIO = { '9:16': [360, 640], '1:1': [500, 500], '4:5': [400, 500], '16:9': [640, 360] };

function Bottle({ p, op = 1 }) {
  return (
    <g opacity={op}>
      <rect x="-38" y="-10" width="76" height="104" rx="16" fill={p.obj} stroke={p.ink} strokeOpacity=".08" strokeWidth="2" />
      <path d="M-38 40h76v38a16 16 0 0 1-16 16h-44a16 16 0 0 1-16-16z" fill={p.accent} opacity=".22" />
      <rect x="-26" y="8" width="52" height="30" rx="4" fill={p.accent} />
      <rect x="-18" y="18" width="36" height="3" rx="1.5" fill="#fff" opacity=".8" />
      <rect x="-18" y="25" width="22" height="3" rx="1.5" fill="#fff" opacity=".6" />
      <rect x="-17" y="-30" width="34" height="22" rx="4" fill={p.ink} opacity=".85" />
      <path d="M-12-30q-3-52 12-54 15 2 12 54z" fill={p.accent} />
      <rect x="-30" y="-2" width="7" height="84" rx="3.5" fill="#fff" opacity=".55" />
    </g>
  );
}

function Product({ scene, p }) {
  const shadow = <ellipse cx="0" cy="96" rx="78" ry="9" fill={p.ink} opacity=".12" />;
  switch (scene) {
    case 'serum':
      return <g>{shadow}<Bottle p={p} /></g>;
    case 'trio':
      return (
        <g>
          <ellipse cx="0" cy="98" rx="110" ry="9" fill={p.ink} opacity=".12" />
          <g transform="translate(-66 22) scale(.74)"><Bottle p={{ ...p, accent: '#d9822b' }} /></g>
          <g transform="translate(66 26) scale(.7)"><Bottle p={{ ...p, accent: '#5a9a6e' }} /></g>
          <g transform="translate(0 6) scale(.9)"><Bottle p={p} /></g>
        </g>
      );
    case 'cream':
      return (
        <g>
          {shadow}
          <rect x="-70" y="8" width="140" height="84" rx="20" fill={p.obj} stroke={p.ink} strokeOpacity=".08" strokeWidth="2" />
          <rect x="-70" y="40" width="140" height="22" fill={p.accent} opacity=".25" />
          <rect x="-74" y="-26" width="148" height="40" rx="10" fill={p.accent} />
          <rect x="-74" y="4" width="148" height="8" fill={p.ink} opacity=".12" />
          <rect x="-60" y="16" width="8" height="64" rx="4" fill="#fff" opacity=".7" />
          <path d="M70 70q18-14 28 2t-10 22q-22 0-18-24z" fill={p.obj} stroke={p.ink} strokeOpacity=".08" strokeWidth="2" />
        </g>
      );
    case 'food': {
      const dots = [[-60, 2, 10], [-38, -8, 12], [-14, -2, 11], [10, -10, 13], [34, -4, 11], [58, 2, 10], [-48, 8, 8], [22, 6, 9], [-2, 8, 8], [46, 8, 7]];
      return (
        <g>
          {shadow}
          <path d="M84-58 108-96" stroke={p.ink} strokeOpacity=".35" strokeWidth="8" strokeLinecap="round" />
          {dots.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? p.ink : p.accent} opacity={i % 3 === 0 ? 0.55 : 0.85} />)}
          <path d="M-92 8h184a92 82 0 0 1-184 0z" fill={p.obj} stroke={p.ink} strokeOpacity=".08" strokeWidth="2" />
          <path d="M-86 36h172" stroke={p.accent} strokeOpacity=".45" strokeWidth="6" />
          <path d="M-70 18q-2 40 30 58" stroke="#fff" strokeOpacity=".8" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      );
    }
    case 'supplement':
      return (
        <g>
          {shadow}
          <rect x="-46" y="-34" width="92" height="128" rx="18" fill={p.obj} stroke={p.ink} strokeOpacity=".08" strokeWidth="2" />
          <rect x="-40" y="-62" width="80" height="32" rx="6" fill={p.accent} />
          <rect x="-46" y="4" width="92" height="52" fill={p.accent} />
          <text x="0" y="40" textAnchor="middle" fontSize="28" fontWeight="800" fill="#fff">13</text>
          <rect x="-36" y="-26" width="7" height="110" rx="3.5" fill="#fff" opacity=".6" />
          {[[78, 78, 20], [96, 56, -30], [-84, 80, 30], [-98, 56, -10]].map(([x, y, a], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
              <rect x="-16" y="-7" width="32" height="14" rx="7" fill={p.obj} stroke={p.ink} strokeOpacity=".1" strokeWidth="1.5" />
              <path d="M0-7h9a7 7 0 0 1 0 14h-9z" fill={p.accent} />
            </g>
          ))}
        </g>
      );
    case 'fashion':
      return (
        <g>
          <path d="M0-98q10 0 10 9t-10 9v8" stroke={p.ink} strokeOpacity=".55" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M-70-62 0-74 70-62" stroke={p.ink} strokeOpacity=".55" strokeWidth="3" fill="none" />
          <path d="M-70-60-104-6-84 6-64-22V94h128V-22l20 28 20-12-34-54-40-10Q0-42-30-70z" fill={p.obj} />
          <path d="M-64 80h128v14H-64z" fill={p.ink} opacity=".18" />
          <path d="M0-50V94" stroke={p.accent} strokeWidth="4" />
          {[-24, 6, 36, 66].map((y) => <circle key={y} cx="10" cy={y} r="4.5" fill={p.bg} />)}
          <path d="M-44-20v60" stroke="#fff" strokeOpacity=".25" strokeWidth="6" strokeLinecap="round" />
        </g>
      );
    case 'pet': {
      const Bone = ({ x, y, a }) => (
        <g transform={`translate(${x} ${y}) rotate(${a})`} fill={p.obj} stroke={p.ink} strokeOpacity=".12" strokeWidth="1.5">
          <rect x="-26" y="-6" width="52" height="12" rx="6" />
          <circle cx="-26" cy="-6" r="7" /><circle cx="-26" cy="6" r="7" /><circle cx="26" cy="-6" r="7" /><circle cx="26" cy="6" r="7" />
        </g>
      );
      return (
        <g>
          {shadow}
          <Bone x={-40} y={-46} a={-18} />
          <Bone x={44} y={-62} a={22} />
          <path d="M-84 34h168l-16 60H-68z" fill={p.accent} />
          <ellipse cx="0" cy="34" rx="84" ry="14" fill={p.ink} opacity=".35" />
          {[-50, -28, -6, 16, 38, 60, -40, 4, 48].map((x, i) => <circle key={i} cx={x} cy={i > 5 ? 26 : 32} r="7" fill={p.bg2} />)}
          <path d="M-60 56h120" stroke="#fff" strokeOpacity=".35" strokeWidth="5" />
        </g>
      );
    }
    case 'living':
      return (
        <g>
          {shadow}
          {[[-44, -96], [-14, -102], [18, -100], [46, -90]].map(([x, y], i) => <path key={i} d={`M${i * 4 - 6}-10L${x} ${y}`} stroke={p.ink} strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />)}
          <path d="M-40 94q-18 0-18-22V30q0-26 38-32l6-12h28l6 12q38 6 38 32v42q0 22-18 22z" fill={p.obj} stroke={p.ink} strokeOpacity=".1" strokeWidth="2" />
          <path d="M-58 50h116v22q0 22-18 22h-80q-18 0-18-22z" fill={p.accent} opacity=".35" />
          <rect x="-30" y="20" width="60" height="20" rx="3" fill={p.accent} />
          <rect x="-46" y="10" width="7" height="70" rx="3.5" fill="#fff" opacity=".6" />
        </g>
      );
    case 'shoes':
      return (
        <g>
          {shadow}
          <path d="M-96 66q-4 24 16 26h164q16 0 14-18l-2-10-190-6z" fill={p.obj} stroke={p.ink} strokeOpacity=".15" strokeWidth="2" />
          <path d="M-94 62q-4-42 32-56l40-12q30-24 54-28l18 14q8 20 32 38 16 14 12 46z" fill={p.accent} />
          <path d="M-22-6q18 8 22 30M-4-18q18 8 24 28M14-28q16 8 22 26" stroke="#fff" strokeOpacity=".85" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M-94 50h190" stroke={p.ink} strokeOpacity=".2" strokeWidth="4" />
          <path d="M-88 30q20 6 40 0" stroke="#fff" strokeOpacity=".4" strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'tea':
      return (
        <g>
          <ellipse cx="0" cy="88" rx="98" ry="14" fill={p.obj} stroke={p.ink} strokeOpacity=".1" strokeWidth="2" />
          <path d="M60 8q36 2 28 32-6 18-32 14" fill="none" stroke={p.obj} strokeWidth="11" />
          <path d="M-64-6h128q-4 76-64 80-60-4-64-80z" fill={p.obj} stroke={p.ink} strokeOpacity=".1" strokeWidth="2" />
          <ellipse cx="0" cy="-6" rx="64" ry="12" fill={p.accent} opacity=".75" />
          {[-24, 0, 24].map((x) => <path key={x} d={`M${x}-28q-8-12 0-24t0-24`} stroke={p.ink} strokeOpacity=".28" strokeWidth="3.5" fill="none" strokeLinecap="round" />)}
          <g transform="translate(-92 44)">
            <circle r="22" fill={p.accent} opacity=".55" />
            <circle r="16" fill="#fff" opacity=".6" />
            {[0, 60, 120].map((a) => <path key={a} d="M-16 0h32" transform={`rotate(${a})`} stroke={p.accent} strokeOpacity=".7" strokeWidth="2" />)}
          </g>
        </g>
      );
    case 'cleaning':
      return (
        <g>
          {shadow}
          {[[78, -78, 5], [92, -88, 4], [98, -70, 4.5], [110, -80, 3.5], [86, -62, 3]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={p.accent} opacity=".45" />)}
          <path d="M-40 92V-6q0-20 18-22h44q18 2 18 22v98q0 4-4 4h-72q-4 0-4-4z" fill={p.obj} stroke={p.ink} strokeOpacity=".12" strokeWidth="2" />
          <rect x="-40" y="18" width="80" height="52" fill={p.accent} />
          <rect x="-28" y="34" width="44" height="4" rx="2" fill="#fff" opacity=".85" />
          <rect x="-28" y="44" width="28" height="4" rx="2" fill="#fff" opacity=".6" />
          <rect x="-14" y="-44" width="28" height="18" rx="2" fill={p.ink} opacity=".8" />
          <path d="M-26-44v-26q0-10 12-10h62q8 0 8 8v10l-38 4v14z" fill={p.accent} />
          <path d="M8-42q-2 20 10 30" stroke={p.ink} strokeOpacity=".6" strokeWidth="6" fill="none" strokeLinecap="round" />
          <rect x="-32" y="-12" width="7" height="100" rx="3.5" fill="#fff" opacity=".55" />
        </g>
      );
    case 'makeup':
      return (
        <g>
          {shadow}
          <ellipse cx="0" cy="-26" rx="86" ry="36" fill={p.accent} />
          <ellipse cx="0" cy="-26" rx="68" ry="25" fill="#fff" opacity=".7" />
          <path d="M-52-36q20-10 40 0" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M-86 50v14q0 30 86 30t86-30V50z" fill={p.accent} />
          <ellipse cx="0" cy="50" rx="86" ry="30" fill={p.obj} />
          <ellipse cx="0" cy="50" rx="62" ry="18" fill={p.bg2} />
          <ellipse cx="-10" cy="46" rx="26" ry="7" fill="#fff" opacity=".6" />
        </g>
      );
    case 'shaker':
      return (
        <g>
          {shadow}
          <path d="M-44-30h88l-6 122q0 4-4 4h-68q-4 0-4-4z" fill={p.obj} stroke={p.ink} strokeOpacity=".12" strokeWidth="2" />
          <path d="M-41 26h82l-3 66q0 4-4 4h-68q-4 0-4-4z" fill={p.accent} opacity=".55" />
          {[0, 18, 36, 54].map((y) => <path key={y} d={`M-34 ${y - 10}h14`} stroke={p.ink} strokeOpacity=".3" strokeWidth="2.5" />)}
          <rect x="-48" y="-58" width="96" height="30" rx="8" fill={p.ink} opacity=".85" />
          <rect x="-10" y="-76" width="20" height="20" rx="4" fill={p.accent} />
          <path d="M30-60q34-12 32 16" stroke={p.ink} strokeOpacity=".85" strokeWidth="6" fill="none" strokeLinecap="round" />
          <rect x="22" y="-24" width="7" height="110" rx="3.5" fill="#fff" opacity=".5" />
        </g>
      );
    case 'pillow':
      return (
        <g>
          {shadow}
          <path d="M-96 14q-4-52 36-56h120q40 4 36 56 4 52-36 56H-60q-40-4-36-56z" fill={p.obj} stroke={p.ink} strokeOpacity=".12" strokeWidth="2" />
          {[-12, 14, 40].map((y) => <path key={y} d={`M-80 ${y}h160`} stroke={p.accent} strokeOpacity=".5" strokeWidth="3" strokeDasharray="10 8" />)}
          <path d="M-70-26q30-10 60 0" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
          <g transform="translate(112 14)" fill={p.accent}>
            <path d="M0-34 10-20H-10z" /><path d="M0 34 10 20H-10z" /><rect x="-2" y="-20" width="4" height="40" rx="2" />
          </g>
        </g>
      );
    default:
      return <g>{shadow}<Bottle p={p} /></g>;
  }
}

export function CreativeArt({ c, ratio, lines, className, title }) {
  const r = ratio || c.ratio;
  const [W, H] = RATIO[r] || RATIO['4:5'];
  const p = c.palette;
  const wide = W / H > 1.2;
  const fs = wide ? W * 0.046 : W * (r === '1:1' ? 0.066 : 0.078);
  const tx = W * 0.08;
  const ty = wide ? H * 0.38 : H * 0.25;
  const prod = wide ? { x: W * 0.7, y: H * 0.58, s: H / 340 } : { x: W / 2, y: H * 0.6, s: Math.min(W, H * 0.8) / 330 };
  const hook = lines || c.hook;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={title || `${c.brand} ${c.title} 썸네일`} style={{ display: 'block', width: '100%', height: '100%' }}>
      <rect width={W} height={H} fill={p.bg} />
      <circle cx={prod.x} cy={prod.y} r={(wide ? H : Math.min(W, H)) * 0.36} fill={p.bg2} />
      <g transform={`translate(${prod.x} ${prod.y}) scale(${prod.s})`}><Product scene={c.scene} p={p} /></g>
      <text x={tx} y={ty} fontSize={fs} fontWeight="700" fill={p.ink} letterSpacing="-0.03em">{hook[0]}</text>
      {hook[1] && <text x={tx} y={ty + fs * 1.24} fontSize={fs} fontWeight="700" fill={p.ink} letterSpacing="-0.03em">{hook[1]}</text>}
      <text x={W - tx} y={H - H * 0.055} textAnchor="end" fontSize={Math.max(13, W * 0.034)} fontWeight="600" fill={p.ink} opacity=".7">{c.brand}</text>
    </svg>
  );
}
