// Scout가 찾은 일의 종류를 보여 주는 아이콘 — KRILL 전용으로 그린 입체감 있는 일러스트예요
import React, { useId } from 'react';

// 찾은 일 종류: 멈춘 캠페인 · 초안으로 멈춘 캠페인 · 소재 피로도 · 그 밖의 제안
export const OPP_KIND = {
  paused: { label: '멈춘 캠페인' },
  draft: { label: '멈춘 초안' },
  fatigue: { label: '소재 피로도' },
  idea: { label: '새 제안' },
};
export function oppKind(o) {
  if (o?.kind && OPP_KIND[o.kind]) return o.kind;
  const t = o?.title || '';
  if (/피로/.test(t)) return 'fatigue';
  if (/초안/.test(t)) return 'draft';
  if (/멈춘|재점검|일시중지/.test(t)) return 'paused';
  return 'idea';
}

export function ScoutIcon({ kind = 'idea', size = 44, title }) {
  const raw = useId().replace(/:/g, '');
  const id = (k) => `si${raw}${k}`;
  const u = (k) => `url(#${id(k)})`;
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true };
  const shadow = <ellipse cx="24" cy="44" rx="15" ry="2.6" fill="#17191e" opacity=".09" />;
  let body = null;
  if (kind === 'paused') {
    body = (
      <>
        <defs>
          <linearGradient id={id('m')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a86" /><stop offset="1" stopColor="#e0453a" /></linearGradient>
          <linearGradient id={id('r')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd2c7" /><stop offset="1" stopColor="#f07a68" /></linearGradient>
          <linearGradient id={id('b')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd970" /><stop offset="1" stopColor="#f3a516" /></linearGradient>
        </defs>
        {shadow}
        <rect x="15" y="25" width="6" height="11" rx="3" transform="rotate(-12 18 30)" fill="#b8362d" />
        <rect x="6" y="17" width="9" height="11" rx="3.5" fill="#c93c32" />
        <path d="M13 17.5 L31 8.5 Q33.5 7.4 33.5 10.2 L33.5 34.6 Q33.5 37.4 31 36.3 L13 27.5 Z" fill={u('m')} />
        <ellipse cx="33.2" cy="22.4" rx="3.6" ry="14" fill={u('r')} />
        <path d="M16 18.6 L29 12" stroke="#fff" strokeOpacity=".55" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="35.5" cy="34" r="8.6" fill={u('b')} stroke="#fff" strokeWidth="2.2" />
        <rect x="32.3" y="30.3" width="2.4" height="7.4" rx="1.2" fill="#fff" />
        <rect x="36.3" y="30.3" width="2.4" height="7.4" rx="1.2" fill="#fff" />
      </>
    );
  } else if (kind === 'draft') {
    body = (
      <>
        <defs>
          <linearGradient id={id('p')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dfe7fb" /></linearGradient>
          <linearGradient id={id('h')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffcf73" /><stop offset="1" stopColor="#f08a1c" /></linearGradient>
        </defs>
        {shadow}
        <g transform="rotate(-6 21 22)">
          <path d="M10 7.5 Q10 5 12.5 5 L26 5 L33 12 L33 36 Q33 38.5 30.5 38.5 L12.5 38.5 Q10 38.5 10 36 Z" fill={u('p')} stroke="#c3cfee" strokeWidth="1.2" />
          <path d="M26 5 L26 10 Q26 12 28 12 L33 12" fill="#c9d6f5" />
          <rect x="14" y="16" width="14" height="2.4" rx="1.2" fill="#9fb2e0" />
          <rect x="14" y="21.5" width="15" height="2.4" rx="1.2" fill="#c3cfee" />
          <rect x="14" y="27" width="10" height="2.4" rx="1.2" fill="#c3cfee" />
        </g>
        <circle cx="35" cy="34" r="9" fill={u('h')} stroke="#fff" strokeWidth="2.2" />
        <path d="M31.6 29.2 H38.4 M31.6 38.8 H38.4 M32.4 29.4 Q32.4 32.6 35 34 Q37.6 32.6 37.6 29.4 M32.4 38.6 Q32.4 35.4 35 34 Q37.6 35.4 37.6 38.6" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M33.4 37.6 Q35 36 36.6 37.6 Z" fill="#fff" />
      </>
    );
  } else if (kind === 'fatigue') {
    body = (
      <>
        <defs>
          <linearGradient id={id('s')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fdcff" /><stop offset="1" stopColor="#5aa4f5" /></linearGradient>
          <linearGradient id={id('g')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fd38b" /><stop offset="1" stopColor="#3f9c57" /></linearGradient>
          <clipPath id={id('c')}><rect x="5" y="8" width="30" height="25" rx="5.5" /></clipPath>
        </defs>
        {shadow}
        <rect x="5" y="8" width="30" height="25" rx="5.5" fill={u('s')} />
        <g clipPath={u('c')}>
          <circle cx="27" cy="15.5" r="3.6" fill="#ffe27a" />
          <path d="M3 33 L14 19 L21 27 L25 22.5 L37 33 Z" fill={u('g')} />
          <path d="M5 8 H35 V13 Q20 11 5 15 Z" fill="#fff" opacity=".22" />
        </g>
        <rect x="5" y="8" width="30" height="25" rx="5.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" />
        <rect x="26" y="29.5" width="16.5" height="10.5" rx="3.2" fill="#fff" stroke="#e0453a" strokeWidth="2" />
        <rect x="43" y="32.6" width="2.4" height="4.4" rx="1.1" fill="#e0453a" />
        <rect x="28.6" y="32" width="3.6" height="5.6" rx="1.2" fill="#e0453a" />
      </>
    );
  } else {
    body = (
      <>
        <defs>
          <radialGradient id={id('l')} cx=".38" cy=".32" r=".75"><stop offset="0" stopColor="#fff6c4" /><stop offset=".55" stopColor="#ffd84d" /><stop offset="1" stopColor="#f2a91a" /></radialGradient>
        </defs>
        {shadow}
        <path d="M24 5 C14.5 5 9.5 12 9.5 18.5 C9.5 24 13 27.4 15.5 30 Q17 31.6 17 33.5 L31 33.5 Q31 31.6 32.5 30 C35 27.4 38.5 24 38.5 18.5 C38.5 12 33.5 5 24 5 Z" fill={u('l')} />
        <path d="M15.5 14.5 Q17.5 9.8 22.5 8.8" stroke="#fff" strokeOpacity=".8" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <rect x="17" y="33" width="14" height="4.6" rx="1.6" fill="#a9b2c3" />
        <rect x="18" y="37.2" width="12" height="3.8" rx="1.6" fill="#8a94a8" />
        <path d="M21 41 H27 Q26.4 43 24 43 Q21.6 43 21 41 Z" fill="#6d778c" />
      </>
    );
  }
  return (
    <svg className="scout-ic" viewBox="0 0 48 48" width={size} height={size} {...a11y}>
      {title && <title>{title}</title>}
      {body}
    </svg>
  );
}
