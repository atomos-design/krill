import React, { useEffect, useRef, useState, useCallback, createContext, useContext } from 'react';
import {
  Clock3,
  X, Check, Clock, Pause, Play, FileText, LoaderCircle, CircleCheck, CircleX, CircleAlert, Info, TriangleAlert, Link2Off, Link2, Inbox, Hourglass, Ban, BellRing, ShieldCheck, Lightbulb, ListChecks, MousePointer2, ScanSearch,
} from 'lucide-react';
import { EmptyArt } from './brand.jsx';

// 화면 폭이 아니라 앱 컨테이너 폭으로 판단해요 (디바이스 프리뷰에서 각 프레임이 독립적으로 반응해요)
export const BpCtx = createContext('desktop');
export const useBreakpoint = () => useContext(BpCtx);
export function bpOf(w) { return w < 768 ? 'mobile' : w < 1200 ? 'tablet' : 'desktop'; }

export function useClickOutside(ref, onOut, active = true) {
  useEffect(() => {
    if (!active) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onOut(); };
    document.addEventListener('mousedown', h);
    document.addEventListener('touchstart', h);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('touchstart', h); };
  }, [ref, onOut, active]);
}

export function Button({ variant = 'secondary', size, icon: Icon, iconRight: IconR, loading, block, children, className = '', ...rest }) {
  const cls = ['btn', `btn-${variant}`, size === 'sm' ? 'btn-sm' : '', block ? 'btn-block' : '', className].join(' ');
  return (
    <button className={cls} disabled={loading || rest.disabled} aria-busy={loading || undefined} {...rest}>
      {loading ? <LoaderCircle className="spin" aria-hidden="true" /> : Icon ? <Icon aria-hidden="true" /> : null}
      {children}
      {IconR && !loading && <IconR aria-hidden="true" />}
    </button>
  );
}

export function Tooltip({ text, side = 'top', children }) {
  return (
    <span className="tip-wrap">
      {children}
      <span className={`tip tip-${side}`} role="tooltip">{text}</span>
    </span>
  );
}

export function IconButton({ icon: Icon, label, size, on, tip = true, side = 'bottom', className = '', ...rest }) {
  const btn = (
    <button className={`ibtn ${size === 'sm' ? 'ibtn-sm' : ''} ${on ? 'ibtn-on' : ''} ${className}`} aria-label={label} {...rest}>
      <Icon aria-hidden="true" />
    </button>
  );
  return tip ? <Tooltip text={label} side={side}>{btn}</Tooltip> : btn;
}

// 드롭다운 메뉴 (키보드: ↑↓ 이동, Esc 닫기)
export function Dropdown({ trigger, items, onSelect, placement = 'bottom', align = 'left', head, width, renderTrigger, sheetOnMobile = true }) {
  const [open, setOpen] = useState(false);
  const bp = useBreakpoint();
  const sheet = sheetOnMobile && bp === 'mobile';
  const ref = useRef(null);
  const menuRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);
  useEffect(() => {
    if (open && menuRef.current) {
      const first = menuRef.current.querySelector('[role="menuitemradio"]:not(:disabled), [role="menuitem"]:not(:disabled)');
      first && first.focus();
    }
  }, [open]);
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); ref.current?.querySelector('button')?.focus(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const list = [...(menuRef.current?.querySelectorAll('.menu-item:not(:disabled)') || [])];
      const i = list.indexOf(document.activeElement);
      const n = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
      list[n]?.focus();
    }
  };
  const t = { open, toggle: () => setOpen((o) => !o) };
  return (
    <div className="dd" ref={ref} onKeyDown={onKey}>
      {renderTrigger ? renderTrigger(t) : (
        <button type="button" className={`dd-trigger ${trigger.set ? 'is-set' : ''}`} aria-haspopup="menu" aria-expanded={open} onClick={t.toggle} aria-label={trigger.aria}>
          {trigger.icon && <trigger.icon aria-hidden="true" />}
          <span className="lbl">{trigger.label}</span>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
        </button>
      )}
      {open && sheet && <div className="sheet-scrim" onMouseDown={() => setOpen(false)} aria-hidden="true" />}
      {open && (
        <div ref={menuRef} className={sheet ? 'menu menu-sheet' : `menu menu-${placement} ${align === 'right' ? 'menu-right' : ''}`} role="menu" style={width && !sheet ? { minWidth: width } : undefined}>
          {sheet && <div className="sheet-grip" aria-hidden="true" />}
          {head && <div className="menu-head">{head}</div>}
          {items.map((it, i) =>
            it.sep ? <div key={`s${i}`} className="menu-sep" /> : it.header ? <div key={`h${i}`} className="menu-head">{it.header}</div> : (
              <button
                key={it.id}
                type="button"
                className="menu-item"
                role={it.checked !== undefined ? 'menuitemradio' : 'menuitem'}
                aria-checked={it.checked !== undefined ? !!it.checked : undefined}
                disabled={it.disabled}
                onClick={() => { setOpen(false); onSelect(it.id, it); }}
              >
                {it.icon && <it.icon aria-hidden="true" />}
                <span className="grow">
                  {it.label}
                  {it.sub && <span className="sub">{it.sub}</span>}
                </span>
                {it.checked && <Check className="chk" width="16" height="16" aria-hidden="true" />}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.id === value);
    if (e.key === 'ArrowRight') onChange(tabs[(i + 1) % tabs.length].id);
    if (e.key === 'ArrowLeft') onChange(tabs[(i - 1 + tabs.length) % tabs.length].id);
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" className="tab" aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1} onClick={() => onChange(t.id)}>
          {t.label}
          {t.count != null && <span className="count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.icon && <o.icon width="14" height="14" aria-hidden="true" />}
          {o.label}
          {o.count != null && <span className="count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const CAMPAIGN_STATUS = {
  draft: { label: '초안', tone: 'neutral', icon: FileText },
  pending: { label: '승인 대기', tone: 'warning', icon: Clock },
  paused: { label: '일시중지', tone: 'neutral', icon: Pause },
  active: { label: '활성화', tone: 'success', icon: Play },
  failed: { label: '생성 실패', tone: 'error', icon: CircleX },
  running: { label: '생성 중', tone: 'info', icon: LoaderCircle, spin: true },
};
export const EXEC_STATUS = {
  waiting: { label: '대기', tone: 'neutral', icon: Clock },
  running: { label: '진행 중', tone: 'info', icon: LoaderCircle, spin: true },
  done: { label: '완료', tone: 'success', icon: CircleCheck },
  partial: { label: '부분 완료', tone: 'warning', icon: TriangleAlert },
  failed: { label: '실패', tone: 'error', icon: CircleX },
  cancelled: { label: '취소', tone: 'neutral', icon: Ban },
};
// 업무(Task) 상태 — 실제 Mock 업무 상태와 연결돼요
export const TASK_STATUS = {
  received: { label: '요청 접수', tone: 'neutral', icon: Inbox },
  preparing: { label: '준비 중', tone: 'info', icon: Hourglass },
  working: { label: '업무 수행 중', tone: 'info', icon: LoaderCircle, spin: true },
  needs_input: { label: '사용자 확인 필요', tone: 'warning', icon: CircleAlert },
  awaiting_approval: { label: '승인 대기', tone: 'warning', icon: ShieldCheck },
  executing: { label: '실행 중', tone: 'info', icon: LoaderCircle, spin: true },
  done: { label: '완료', tone: 'success', icon: CircleCheck },
  partial: { label: '부분 완료', tone: 'warning', icon: TriangleAlert },
  failed: { label: '실패', tone: 'error', icon: CircleX },
  cancelled: { label: '취소', tone: 'neutral', icon: Ban },
};
// 에이전트 업무(Job) 상태 — PRD 10.1. '승인 필요'는 실패가 아니고, '완료'는 광고비 집행과 따로 표시해요
export const JOB_STATUS = {
  proposed: { label: '제안됨', tone: 'neutral', icon: Lightbulb },
  planning: { label: '계획 중', tone: 'neutral', icon: ListChecks },
  queued: { label: '대기 중', tone: 'neutral', icon: Clock },
  running: { label: '실행 중', tone: 'info', icon: LoaderCircle, spin: true },
  needs_input: { label: '입력 필요', tone: 'warning', icon: CircleAlert },
  needs_approval: { label: '승인 필요', tone: 'warning', icon: ShieldCheck },
  paused: { label: '일시정지', tone: 'neutral', icon: Pause },
  user_control: { label: '사용자 제어 중', tone: 'info', icon: MousePointer2 },
  reviewing: { label: '검수 중', tone: 'info', icon: ScanSearch },
  done: { label: '완료', tone: 'success', icon: CircleCheck },
  partial: { label: '부분 완료', tone: 'warning', icon: TriangleAlert },
  failed: { label: '실패', tone: 'error', icon: CircleX },
  stopped: { label: '중단됨', tone: 'neutral', icon: Ban },
  // 대기 중인 업무의 세부 상태 — 개별 업무 카드에서 보여 줘요
  credit: { label: '크레딧 부족', tone: 'warning', icon: CircleAlert },
  perm: { label: '권한 필요', tone: 'warning', icon: ShieldCheck },
  offhours: { label: '업무 시간 외 대기', tone: 'neutral', icon: Clock3 },
};
export const jobStatusKey = (j) => (j?.status === 'queued' && j.waitKind === 'credit' ? 'credit' : j?.status === 'queued' && j.waitKind === 'plugin' ? 'perm' : j?.status === 'queued' && j.waitKind === 'offhours' ? 'offhours' : j?.status);
export const ACTIVE_TASK = ['received', 'preparing', 'working', 'executing'];
export const WAITING_TASK = ['needs_input', 'awaiting_approval'];

export const CONN_STATUS = {
  connected: { label: '연결됨', tone: 'success', icon: Link2 },
  disconnected: { label: '연결 안 됨', tone: 'neutral', icon: Link2Off },
  limited: { label: '권한 부족', tone: 'warning', icon: CircleAlert },
};

export function StatusBadge({ map, status }) {
  const s = map[status] || { label: status, tone: 'neutral', icon: Info };
  const I = s.icon;
  return (
    <span className={`badge b-${s.tone}`}>
      <I className={s.spin ? 'spin' : ''} aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function Modal({ open, onClose, title, icon, children, footer, size, labelledBy }) {
  const ref = useRef(null);
  const prev = useRef(null);
  useEffect(() => {
    if (!open) return;
    prev.current = document.activeElement;
    const t = setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus], input:not([type=hidden]), button.btn-primary, button');
      el && el.focus();
    }, 30);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'Tab' && ref.current) {
        const f = [...ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select, textarea, [href], [tabindex="0"]')];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); prev.current?.focus?.(); };
  }, [open]);
  if (!open) return null;
  const id = labelledBy || 'modal-title';
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal ${size === 'lg' ? 'modal-lg' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <div className="modal-h">
          {icon}
          <h2 className="h-sec" id={id}>{title}</h2>
          {onClose && <IconButton icon={X} label="닫기" size="sm" tip={false} onClick={onClose} />}
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Toasts({ toasts, onDismiss }) {
  const ICON = { success: [CircleCheck, 't-ok'], warning: [TriangleAlert, 't-warn'], error: [CircleX, 't-err'], info: [Info, 't-info'] };
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        const [I, c] = ICON[t.type] || ICON.info;
        return (
          <div className="toast" key={t.id}>
            <I className={c} aria-hidden="true" />
            <span>{t.text}</span>
            {t.action && <button onClick={() => { t.action.run(); onDismiss(t.id); }}>{t.action.label}</button>}
          </div>
        );
      })}
    </div>
  );
}

export function Skeleton({ w = '100%', h = 14, r, style }) {
  return <div className="sk" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />;
}

export function Empty({ kind = 'search', title, desc, actions, small }) {
  return (
    <div className="empty" style={small ? { padding: '32px 16px' } : undefined}>
      <EmptyArt kind={kind} />
      <p className="h-card">{title}</p>
      {desc && <p className="c2" style={{ maxWidth: 360 }}>{desc}</p>}
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

export function Note({ tone = 'info', icon: I = Info, children, style }) {
  return (
    <div className={`note note-${tone}`} style={style}>
      <I aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

// 간단한 선택은 Bottom Sheet로 보여줘요
export function Sheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open]);
  if (!open) return null;
  return (
    <>
      <div className="sheet-scrim" onMouseDown={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grip" aria-hidden="true" />
        {title && <div className="sheet-h"><b>{title}</b><IconButton icon={X} label="닫기" size="sm" tip={false} onClick={onClose} /></div>}
        <div className="sheet-b">{children}</div>
        {footer && <div className="sheet-f">{footer}</div>}
      </div>
    </>
  );
}

// 중요한 결정 화면: PC·태블릿은 모달, 모바일은 전체 화면
export function Decision({ title, onClose, children, footer, icon }) {
  const bp = useBreakpoint();
  if (bp !== 'mobile') return <Modal open onClose={onClose} title={title} footer={footer} size="lg" icon={icon}>{children}</Modal>;
  return (
    <div className="fullscreen" role="dialog" aria-modal="true" aria-labelledby="fs-title">
      <div className="fs-h">
        <IconButton icon={X} label="닫기" tip={false} onClick={onClose} />
        <h2 id="fs-title" className="grow">{title}</h2>
      </div>
      <div className="fs-b">{children}</div>
      {footer && <div className="fs-f">{footer}</div>}
    </div>
  );
}
