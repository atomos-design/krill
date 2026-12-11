import React, { useEffect, useRef, useState } from 'react';
import {
  X, Pencil, RotateCcw, CircleCheck, CircleAlert, Info, Plus, Save, Play, SlidersHorizontal, ArrowRight, LoaderCircle, Circle, CircleX, MinusCircle,
  Rocket, MessageSquarePlus, ListChecks, Megaphone, TriangleAlert, Check, ShieldCheck,
} from 'lucide-react';
import { useStore, accountById } from './store.jsx';
import { Button, IconButton, Tabs, Seg, StatusBadge, CAMPAIGN_STATUS, EXEC_STATUS, Modal, Note, Decision } from './ui.jsx';
import { AgentMotion, PlatformMark } from './brand.jsx';
import { CreativeArt } from './thumb.jsx';
import { creativeById, objLabel } from './agent.js';
import { FIELD_META, FIELD_GROUPS, describeValue, validateDraft, estimateCost, isEmpty, dayCount } from './fields.js';
import { CREATIVES, PLATFORM_META, USER } from './data.js';
import { ownerOf, nameOf } from './store.jsx';
import { won, fmtDate, fmtDateTime, fmtTime, same, clone, isUrl } from './utils.js';
import { draftStatusKey } from './chat.jsx';

export function PanelHeader({ title, icon: I, onClose, extra }) {
  return (
    <div className="panel-h">
      <div className="ttl">{I && <I aria-hidden="true" />}<span className="ellipsis">{title}</span></div>
      {extra}
      <IconButton icon={X} label="패널 닫기" onClick={onClose} />
    </div>
  );
}

// ---------- Field editors ----------
function Editor({ k, value, onChange, state, d, onEnter }) {
  const m = FIELD_META[k];
  const key = (e) => { if (e.key === 'Enter' && m.type !== 'textarea') { e.preventDefault(); onEnter(); } };
  switch (m.type) {
    case 'text':
    case 'url':
      return <input className="input" type={m.type === 'url' ? 'url' : 'text'} value={value || ''} onChange={(e) => onChange(e.target.value)} onKeyDown={key} aria-label={m.label} data-autofocus autoFocus placeholder={m.type === 'url' ? 'https://' : ''} aria-invalid={m.type === 'url' && value && !isUrl(value) ? true : undefined} />;
    case 'textarea':
      return <textarea className="textarea" value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={m.label} autoFocus maxLength={250} />;
    case 'money':
      return (
        <>
          <div className="input-suffix">
            <input className="input" inputMode="numeric" value={value ? Number(value).toLocaleString('ko-KR') : ''} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, '') ? +e.target.value.replace(/[^\d]/g, '') : '')} onKeyDown={key} aria-label={m.label} autoFocus />
            <span>원</span>
          </div>
          <div className="row-wrap">{[50000, 100000, 150000, 200000].map((n) => <button key={n} type="button" className="chip" aria-pressed={value === n} onClick={() => onChange(n)}>{n / 10000}만 원</button>)}</div>
        </>
      );
    case 'select':
      return (
        <select className="select" value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={m.label} autoFocus>
          {m.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      );
    case 'segment':
      return <Seg options={m.options} value={value} onChange={onChange} label={m.label} />;
    case 'account': {
      const p = state.platforms.find((x) => x.id === d.platform);
      return (
        <select className="select" value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={m.label} autoFocus>
          {(p?.accounts || []).map((a) => <option key={a.id} value={a.id} disabled={a.perm !== 'write'}>{a.name}{a.perm !== 'write' ? ' (읽기 전용)' : ''}</option>)}
        </select>
      );
    }
    case 'age': {
      const ages = Array.from({ length: 53 }, (_, i) => 13 + i);
      const v = value || [18, 65];
      return (
        <div className="row">
          <select className="select" aria-label="최소 연령" value={v[0]} onChange={(e) => onChange([Math.min(+e.target.value, v[1]), v[1]])} autoFocus>{ages.map((a) => <option key={a} value={a}>{a}세</option>)}</select>
          <span className="c3">~</span>
          <select className="select" aria-label="최대 연령" value={v[1]} onChange={(e) => onChange([v[0], Math.max(+e.target.value, v[0])])}>{ages.map((a) => <option key={a} value={a}>{a === 65 ? '65세 이상' : `${a}세`}</option>)}</select>
        </div>
      );
    }
    case 'date':
      return (
        <>
          <input className="input" type="date" value={value || ''} onChange={(e) => onChange(e.target.value || null)} aria-label={m.label} autoFocus disabled={m.optional && value === null && false} />
          {m.optional && (
            <label className="check"><input type="checkbox" checked={value == null} onChange={(e) => onChange(e.target.checked ? null : d.fields.startDate)} />종료일 없이 계속 게재</label>
          )}
        </>
      );
    default:
      return null;
  }
}

function CreativesField({ d, editable }) {
  const { state, actions } = useStore();
  const ids = d.fields.creatives;
  const add = () => actions.setModal({
    type: 'pickCreative', accountId: d.fields.accountId, exclude: ids,
    onPick: (cid) => { actions.closeModal(); actions.setDraftField(d.id, 'creatives', [...ids, cid]); },
  });
  return (
    <div className="cthumbs" style={{ marginTop: 4 }}>
      {ids.map((id) => {
        const c = creativeById(id);
        return (
          <div className="cthumb" key={id}>
            <div className="im"><CreativeArt c={c} ratio="4:5" /></div>
            <span title={c.title}>{c.title.split(' · ')[0]}</span>
            {editable && <button className="rm" aria-label={`${c.title} 소재 빼기`} onClick={() => actions.setDraftField(d.id, 'creatives', ids.filter((x) => x !== id))}><X aria-hidden="true" /></button>}
          </div>
        );
      })}
      {editable && <button className="cthumb add" onClick={add} aria-label="광고 소재 추가"><Plus aria-hidden="true" /></button>}
    </div>
  );
}

function FieldRow({ d, k, editable, issue }) {
  const { state, actions } = useStore();
  const m = FIELD_META[k];
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(d.fields[k]);
  const changed = !same(d.fields[k], d.original[k]);
  const empty = isEmpty(d.fields[k]) && !m.optional;
  const start = () => { setVal(clone(d.fields[k] ?? null)); setEditing(true); };
  const save = () => {
    let v = val;
    if (typeof v === 'string') v = v.trim();
    if (k === 'budget' && v !== '') v = +v;
    actions.setDraftField(d.id, k, v === '' ? (k === 'endDate' ? null : '') : v);
    setEditing(false);
  };
  useEffect(() => { if (!editable) setEditing(false); }, [editable]);
  return (
    <div className={`frow ${changed ? 'is-changed' : ''}`} onKeyDown={(e) => { if (e.key === 'Escape' && editing) { e.stopPropagation(); setEditing(false); } }}>
      <div className="frow-top">
        <span className="lbl">{m.label}{m.req && <span className="req" aria-label="필수">*</span>}</span>
        {k === 'creatives' ? (
          <div className="val"><CreativesField d={d} editable={editable} /></div>
        ) : (
          <div className={`val ${empty ? 'empty' : ''}`}>
            {empty ? <><CircleAlert aria-hidden="true" />입력이 필요해요</> : describeValue(k, d.fields[k], state)}
          </div>
        )}
        {editable && k !== 'creatives' && !editing && <IconButton icon={Pencil} label={`${m.label} 수정`} size="sm" className="edit-btn" onClick={start} side="top" />}
      </div>
      {changed && !editing && (
        <div className="was">
          <span className="tag">변경됨</span>
          <span>{d.baseLabel || 'AI 제안'}: <s>{describeValue(k, d.original[k], state)}</s></span>
          {editable && <button className="btn-link" onClick={() => actions.revertField(d.id, k)}><RotateCcw aria-hidden="true" />되돌리기</button>}
        </div>
      )}
      {issue && !editing && <p className="field-err" style={{ marginLeft: 112 }}><CircleAlert aria-hidden="true" />{issue.msg}</p>}
      {editing && (
        <div className="editor">
          <Editor k={k} value={val} onChange={setVal} state={state} d={d} onEnter={save} />
          {m.type === 'url' && val && !isUrl(val) && <p className="field-err" style={{ margin: 0 }}><CircleAlert aria-hidden="true" />https://로 시작하는 주소를 입력해 주세요.</p>}
          <div className="acts">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>취소</Button>
            <Button size="sm" variant="primary" onClick={save} disabled={m.type === 'url' && val && !isUrl(val)}>적용</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PreCheck({ d, state, compact }) {
  const f = d.fields;
  const acc = accountById(state, f.accountId);
  const issues = validateDraft(state, d);
  const est = estimateCost(f);
  const ok = <CircleCheck aria-hidden="true" style={{ color: '#16803D' }} />;
  const warn = <CircleAlert aria-hidden="true" style={{ color: '#B7791F' }} />;
  const info = <Info aria-hidden="true" style={{ color: '#0038FF' }} />;
  const accIssue = issues.find((i) => i.key === 'accountId');
  const days = dayCount(f);
  return (
    <ul className="check-list">
      <li>{accIssue ? warn : ok}<span className="k">연결된 광고 계정</span><span className="v">{acc ? acc.name : '—'}<small>{acc ? `${acc.extId} · ${acc.perm === 'write' ? '광고 생성·수정 권한' : '읽기 권한만 있어요'}` : accIssue?.msg}</small></span></li>
      <li>{ok}<span className="k">광고 매체</span><span className="v">{PLATFORM_META[d.platform].name}<small>{PLATFORM_META[d.platform].desc}</small></span></li>
      <li>{info}<span className="k">광고 집행 상태</span><span className="v">일시중지 상태로 생성<small>광고 활성화는 생성 후 별도 승인이 필요해요.</small></span></li>
      <li>{isEmpty(f.budget) ? warn : ok}<span className="k">예산 및 통화</span><span className="v">{f.budgetType === 'lifetime' ? '총 예산' : '일 예산'} {won(f.budget)} · {acc?.currency || 'KRW'}</span></li>
      <li>{issues.some((i) => ['startDate', 'endDate'].includes(i.key)) ? warn : ok}<span className="k">광고 일정</span><span className="v">{fmtDate(f.startDate, true)} ~ {f.endDate ? fmtDate(f.endDate, true) : '종료일 없음'}<small>{days ? `${days}일간 게재` : '직접 중지할 때까지 게재'}</small></span></li>
      <li>{f.creatives.length ? ok : warn}<span className="k">생성 항목</span><span className="v">캠페인 1 · 광고 세트 1 · 광고 {f.creatives.length}</span></li>
      <li>{info}<span className="k">예상 비용</span><span className="v">{est.head}<small>{est.sub}{d.platform === 'meta' && f.budgetType === 'daily' ? ' Meta는 날짜별로 일 예산보다 최대 75%까지 더 쓸 수 있지만, 주간 합계는 일 예산의 7배를 넘지 않아요.' : ''}</small></span></li>
      {!compact && <li>{issues.length ? warn : ok}<span className="k">필수 정보</span><span className="v">{issues.length ? `${issues.length}개 확인 필요` : '모두 입력했어요'}{issues.length > 0 && <small>{issues.map((i) => i.msg).join(' ')}</small>}</span></li>}
    </ul>
  );
}

export function DraftPanel({ draftId, edit }) {
  const { state, actions } = useStore();
  const d = state.drafts[draftId];
  const [tab, setTab] = useState('settings');
  const groupsRef = useRef(null);
  useEffect(() => { if (edit && groupsRef.current) groupsRef.current.scrollIntoView({ block: 'start' }); }, [edit, draftId]);
  if (!d) return null;
  const editable = ['pending', 'draft'].includes(d.status);
  const issues = validateDraft(state, d);
  const changedKeys = Object.keys(d.fields).filter((k) => !same(d.fields[k], d.original[k]));
  const SRC = { panel: '패널에서 수정', chat: '채팅으로 수정', revert: '되돌림' };
  const me = state.userId || 'u1';
  const ho = d.handoffId && state.handoffs?.[d.handoffId];
  const hoPending = ho && ho.status === 'pending';
  const notMine = d.convId && ownerOf(d.convId) !== me;
  return (
    <>
      <PanelHeader title={edit ? '광고 조건 수정' : '광고 세팅 상세'} icon={SlidersHorizontal} onClose={actions.closePanel} />
      <div style={{ padding: '0 8px' }}>
        <Tabs label="세팅 패널" value={tab} onChange={setTab} tabs={[{ id: 'settings', label: '세팅 조건' }, { id: 'changes', label: '변경 사항', count: changedKeys.length }]} />
      </div>
      <div className="panel-b">
        {tab === 'settings' ? (
          <>
            <div className="psec">
              <div className="row" style={{ marginBottom: 4 }}>
                <PlatformMark id={d.platform} />
                <b className="grow ellipsis" style={{ fontSize: 15 }}>{d.fields.name || '캠페인명 없음'}</b>
                <StatusBadge map={CAMPAIGN_STATUS} status={draftStatusKey(d)} />
              </div>
              <p className="t-cap c3" style={{ margin: '0 0 12px' }}>{d.baseLabel || 'AI 제안'} 기준 · 수정한 항목은 채팅 요약 카드에도 바로 반영돼요.</p>
              {!editable && <Note tone="neutral" icon={Info} style={{ marginBottom: 12 }}>{d.status === 'cancelled' ? '취소한 세팅이에요.' : '생성을 승인한 세팅은 여기서 수정할 수 없어요. 변경이 필요하면 KRILL에게 요청해 주세요.'}</Note>}
              <div className="psec-h" style={{ marginBottom: 4 }}><h3>실행 전 확인</h3></div>
              <PreCheck d={d} state={state} />
            </div>
            <div ref={groupsRef} />
            {edit && editable && <div className="psec" style={{ paddingBottom: 0 }}><Note tone="info" icon={Pencil}>바꿀 항목의 연필 버튼을 눌러 수정하세요. 채팅으로 "일 예산 15만 원으로 바꿔 줘"처럼 말해도 돼요.</Note></div>}
            {FIELD_GROUPS.map((g) => (
              <div className="psec" key={g.id}>
                <div className="psec-h" style={{ marginBottom: 4 }}><h3>{g.label} <span className="lvl">{g.lvl}</span></h3></div>
                {g.keys.map((k) => <FieldRow key={k} d={d} k={k} editable={editable} issue={editable && issues.find((i) => i.key === k)} />)}
              </div>
            ))}
          </>
        ) : (
          <>
            <div className="psec">
              <div className="psec-h"><h3>{d.baseLabel || 'AI 제안'} 대비 현재 변경</h3></div>
              {changedKeys.length ? (
                <div className="diff">
                  {changedKeys.map((k) => (
                    <div className="diff-row" key={k} style={{ alignItems: 'flex-start' }}>
                      <span className="k">{FIELD_META[k]?.label}</span>
                      <span className="grow">
                        <span className="b">{describeValue(k, d.original[k], state)}</span>
                        <ArrowRight aria-hidden="true" style={{ margin: '0 6px', verticalAlign: '-2px' }} />
                        <span className="a">{describeValue(k, d.fields[k], state)}</span>
                      </span>
                      {editable && <IconButton icon={RotateCcw} label="되돌리기" size="sm" onClick={() => actions.revertField(d.id, k)} />}
                    </div>
                  ))}
                </div>
              ) : <p className="c3" style={{ margin: 0 }}>아직 바꾼 항목이 없어요. 채팅으로 요청하거나 세팅 조건 탭에서 직접 수정할 수 있어요.</p>}
            </div>
            <div className="psec">
              <div className="psec-h"><h3>수정 기록</h3></div>
              {d.changeLog.length ? (
                <ul className="tl">
                  {d.changeLog.slice().reverse().map((l, i) => (
                    <li key={i}>
                      <span className="ic">{l.source === 'chat' ? <MessageSquarePlus aria-hidden="true" style={{ color: '#163591' }} /> : l.source === 'revert' ? <RotateCcw aria-hidden="true" style={{ color: '#737373' }} /> : <Pencil aria-hidden="true" style={{ color: '#163591' }} />}</span>
                      <div>
                        <div><b style={{ fontWeight: 500 }}>{FIELD_META[l.key]?.label}</b> · {describeValue(l.key, l.before, state)} → {describeValue(l.key, l.after, state)}</div>
                        <div className="tm">{SRC[l.source] || l.source} · {fmtDateTime(l.at)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="c3" style={{ margin: 0 }}>수정 기록이 없어요.</p>}
            </div>
          </>
        )}
      </div>
      {editable && (hoPending || notMine) ? (
        <div className="panel-f" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <p className="t-cap c2" style={{ margin: 0 }}>{hoPending ? (ho.to === me ? `${nameOf(ho.from)}님의 승인 요청이에요. 대화의 결정 카드에서 승인하거나 수정을 요청해 주세요.` : `${nameOf(ho.to)}님 결정을 기다리고 있어요. 고친 내용은 결정 카드에도 바로 반영돼요.`) : `${nameOf(ownerOf(d.convId))}님이 맡고 있는 업무예요.`}</p>
          {hoPending && ho.to === me && <Button variant="primary" icon={ShieldCheck} onClick={() => actions.setModal({ type: 'hoApprove', id: ho.id })} disabled={issues.length > 0}>승인하기</Button>}
        </div>
      ) : editable ? (
        <div className="panel-f" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          {issues.length > 0 && <p className="field-err" style={{ margin: 0 }}><CircleAlert aria-hidden="true" />필수 정보 {issues.length}개를 확인하면 실행할 수 있어요.</p>}
          <div className="row">
            <Button variant="secondary" icon={Save} onClick={() => actions.saveDraft(d.id)} style={{ flex: 1 }}>초안 저장</Button>
            <Button variant="primary" icon={ShieldCheck} onClick={() => actions.requestExecute(d.id)} disabled={issues.length > 0} style={{ flex: 1.4 }}>생성 승인하기</Button>
          </div>
        </div>
      ) : d.runId ? (
        <div className="panel-f"><Button variant="secondary" iconRight={ArrowRight} onClick={() => actions.openPanel({ type: 'run', runId: d.runId })}>실행 결과 보기</Button></div>
      ) : null}
    </>
  );
}

export function ApproveModal({ draftId }) {
  const { state, actions } = useStore();
  const d = state.drafts[draftId];
  const [ok, setOk] = useState(false);
  if (!d) return null;
  const f = d.fields;
  const acc = accountById(state, f.accountId);
  const est = estimateCost(f);
  const issues = validateDraft(state, d);
  return (
    <Decision
      onClose={actions.closeModal}
      title="광고 생성 전 확인"
      footer={(
        <>
          <Button variant="secondary" onClick={actions.closeModal}>취소</Button>
          <Button variant="primary" icon={ShieldCheck} disabled={!ok || issues.length > 0} onClick={() => actions.executeDraft(draftId)}>생성 승인하기</Button>
        </>
      )}
    >
      <div className="stack-16">
        <Note tone="info" icon={Info}>광고는 <b>일시중지 상태</b>로 생성돼요. 실제 광고 활성화는 생성 후 한 번 더 승인해야 하고, 그 전까지 광고비가 나가지 않아요.</Note>
        <dl className="kv">
          <dt>광고 계정</dt><dd>{acc?.name} <span className="c3">({acc?.extId})</span></dd>
          <dt>광고 매체</dt><dd>{PLATFORM_META[d.platform].name}</dd>
          <dt>캠페인명</dt><dd style={{ overflowWrap: 'anywhere' }}>{f.name}</dd>
          <dt>광고 목적</dt><dd>{objLabel(f.objective)} · {f.optimization} 최적화</dd>
          <dt>예산 · 통화</dt><dd><b>{f.budgetType === 'lifetime' ? '총 예산' : '일 예산'} {won(f.budget)}</b> · KRW</dd>
          <dt>일정</dt><dd>{fmtDate(f.startDate, true)} ~ {f.endDate ? fmtDate(f.endDate, true) : '종료일 없음'}</dd>
          <dt>타깃</dt><dd>{describeValue('gender', f.gender, state)} · {describeValue('age', f.age, state)} · {f.region}</dd>
          <dt>생성 항목</dt><dd>캠페인 1 · 광고 세트 1 · 광고 {f.creatives.length}</dd>
          <dt>예상 비용</dt><dd>{est.head}<div className="t-cap c3">{est.sub}</div></dd>
        </dl>
        {issues.length > 0 && <Note tone="warning" icon={CircleAlert}>필수 정보 {issues.length}개를 먼저 확인해 주세요. {issues[0].msg}</Note>}
        <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} data-autofocus />예산과 일정을 확인했어요. 일시중지 상태로 광고를 생성해 주세요.</label>
      </div>
    </Decision>
  );
}

export function ActivateModal({ campaignId, runId, msgId, convId }) {
  const { state, actions } = useStore();
  const cp = state.campaigns.find((c) => c.id === campaignId);
  const [ok, setOk] = useState(false);
  if (!cp) return null;
  const okAds = cp.ads.filter((a) => a.status === 'paused').length;
  const failed = cp.ads.filter((a) => a.status === 'failed').length;
  const acc = accountById(state, cp.accountId);
  return (
    <Decision
      onClose={actions.closeModal}
      title="광고를 활성화할까요?"
      footer={(
        <>
          <Button variant="secondary" onClick={actions.closeModal}>취소</Button>
          <Button variant="primary" icon={Rocket} disabled={!ok || !okAds} onClick={() => actions.activate(campaignId, { runId, msgId, convId })}>활성화 승인하기</Button>
        </>
      )}
    >
      <div className="stack-16">
        <Note tone="warning" icon={TriangleAlert}>활성화하면 시작일부터 광고가 게재되고 <b>광고비가 집행</b>돼요.</Note>
        <dl className="kv">
          <dt>캠페인</dt><dd style={{ overflowWrap: 'anywhere' }}>{cp.name}</dd>
          <dt>광고 계정</dt><dd>{acc?.name}</dd>
          <dt>활성화할 광고</dt><dd>{okAds}개{failed ? <span className="c3"> · 생성 실패 {failed}개 제외</span> : ''}</dd>
          <dt>예산</dt><dd><b>{cp.dailyBudget ? `일 예산 ${won(cp.dailyBudget)}` : `총 예산 ${won(cp.lifetimeBudget)}`}</b></dd>
          <dt>일정</dt><dd>{fmtDate(cp.startDate, true)} ~ {cp.endDate ? fmtDate(cp.endDate, true) : '종료일 없음'}</dd>
        </dl>
        <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} data-autofocus />광고 게재와 광고비 집행에 동의해요.</label>
      </div>
    </Decision>
  );
}

export function CreativePickerModal({ accountId, exclude = [], onPick, title = '광고 소재 선택' }) {
  const { state, actions } = useStore();
  const acc = accountById(state, accountId);
  const list = CREATIVES.filter((c) => c.source === 'own' && c.accountId === accountId && !exclude.includes(c.id));
  return (
    <Modal open onClose={actions.closeModal} title={title} size="lg">
      <p className="c2" style={{ marginTop: 0 }}>{acc?.name} 계정의 자사 소재만 광고에 사용할 수 있어요.</p>
      {list.length ? (
        <div className="cgrid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
          {list.map((c) => (
            <button key={c.id} className="cmini" onClick={() => onPick(c.id)}>
              <span className="im"><CreativeArt c={c} ratio="4:5" /></span>
              <span className="in"><b>{c.title.split(' · ')[0]}</b><span>{c.format} · {c.ratio}</span></span>
            </button>
          ))}
        </div>
      ) : (
        <Note tone="neutral" icon={Info}>추가할 수 있는 자사 소재가 없어요. 이 계정의 소재를 모두 사용하고 있어요.</Note>
      )}
    </Modal>
  );
}

// ---------- Execution result ----------
const STAGE_TEXT = { campaign: '캠페인 생성 중', adset: '광고 세트 생성 중', ad: '광고 소재 등록 중', done: '광고 생성 완료' };
const TYPE_LABEL = { campaign: '캠페인', adset: '광고 세트', ad: '광고' };

function ItemIcon({ s }) {
  if (s === 'success') return <CircleCheck aria-label="성공" style={{ color: '#16803D' }} />;
  if (s === 'running') return <LoaderCircle className="spin" aria-label="진행 중" style={{ color: '#0038FF' }} />;
  if (s === 'failed') return <CircleX aria-label="실패" style={{ color: '#DC2626' }} />;
  if (s === 'skipped') return <MinusCircle aria-label="건너뜀" style={{ color: '#A3A3A3' }} />;
  return <Circle aria-label="대기" style={{ color: '#C4C4C4' }} />;
}
const ITEM_ST = { success: '생성 완료', running: '진행 중', failed: '실패', skipped: '건너뜀', pending: '대기' };

export function RunResult({ run, compact, hideActivate }) {
  const { state, actions } = useStore();
  const cp = state.campaigns.find((c) => c.id === run.campaignId);
  const by = (t) => run.items.filter((x) => x.type === t);
  const ok = (t) => by(t).filter((x) => x.status === 'success').length;
  const failedItems = run.items.filter((x) => x.status === 'failed');
  const running = run.status === 'running';
  const phase = running ? 'connect' : run.status === 'success' ? 'create' : run.status === 'partial' ? 'warn' : 'error';
  const head = running ? (run.retrying ? '실패한 항목을 다시 시도하고 있어요.' : '승인하신 광고 세팅을 실행하고 있어요.') : run.status === 'success' ? '승인하신 광고 세팅을 완료했어요.' : run.status === 'partial' ? '일부 작업을 완료하지 못했어요. 실패한 항목을 확인해 주세요.' : '광고 세팅을 완료하지 못했어요. 실패 원인을 확인해 주세요.';
  const statusKey = running ? 'running' : run.status === 'success' ? 'done' : run.status;
  const execState = cp ? CAMPAIGN_STATUS[cp.status]?.label : '—';
  const pickAndRetry = (it) => actions.setModal({
    type: 'pickCreative', accountId: state.drafts[run.draftId]?.fields.accountId, exclude: [it.creativeId], title: '다른 소재로 바꿔 다시 시도',
    onPick: (cid) => { actions.closeModal(); actions.retryItem(run.id, it.id, cid); },
  });
  const list = compact ? run.items.filter((x) => (hideActivate ? false : x.status === 'failed') || x.status === 'running') : run.items;
  const canActivate = !running && cp && cp.status === 'paused' && cp.ads.some((a) => a.status === 'paused');

  const renderItem = (it) => (
    <li className="item" key={it.id}>
      <span className="ic"><ItemIcon s={it.status} /></span>
      <span>
        <span className="nm">{it.name}</span>
        <span className="sub">{TYPE_LABEL[it.type]}{it.creativeId ? ` · ${creativeById(it.creativeId)?.title}` : ''} · {it.status === 'running' ? STAGE_TEXT[it.type] : ITEM_ST[it.status]}{it.at && it.status !== 'running' && it.status !== 'pending' ? ` · ${fmtTime(it.at)}` : ''}</span>
        {it.error && it.status === 'failed' && <span className="err">{it.error}</span>}
        {it.status === 'failed' && (
          <span className="acts">
            <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => actions.retryItem(run.id, it.id)}>다시 시도</Button>
            {it.type === 'ad' && <Button size="sm" variant="ghost" onClick={() => pickAndRetry(it)}>소재 변경 후 시도</Button>}
          </span>
        )}
      </span>
      <span />
    </li>
  );
  const body = (
    <>
      <div className="stats" role="group" aria-label="실행 결과 요약">
        <div className="stat"><div className="k">캠페인</div><div className="v">{ok('campaign')}<small>/ {by('campaign').length}</small></div></div>
        <div className="stat"><div className="k">광고 세트</div><div className="v">{ok('adset')}<small>/ {by('adset').length}</small></div></div>
        <div className="stat"><div className="k">광고</div><div className="v">{ok('ad')}<small>/ {by('ad').length}</small></div></div>
        <div className="stat"><div className="k">광고 집행 상태</div><div className="v" style={{ fontSize: 14 }}>{running ? '생성 중' : execState}</div></div>
      </div>
      <div className="t-cap c3">승인 {run.approval.by} · {fmtDateTime(run.approval.at)}{run.finishedAt ? ` · 완료 ${fmtTime(run.finishedAt)}` : ''}{run.outcome && run.outcome !== 'success' && !compact ? ' · 설정한 테스트 결과예요' : ''}</div>
      {list.length > 0 && (compact || running || !failedItems.length) && (
        <ul className="items">
          {list.map(renderItem)}
        </ul>
      )}
      {!compact && !running && failedItems.length > 0 && (
        <>
          <p className="grp-h"><CircleX width="14" height="14" aria-hidden="true" style={{ color: '#DC2626' }} />실패 항목 {failedItems.length}</p>
          <ul className="items">{failedItems.map(renderItem)}</ul>
          <p className="grp-h"><CircleCheck width="14" height="14" aria-hidden="true" style={{ color: '#16803D' }} />성공 항목 {run.items.filter((x) => x.status === 'success').length}{run.items.some((x) => x.status === 'skipped') ? ` · 건너뜀 ${run.items.filter((x) => x.status === 'skipped').length}` : ''}</p>
          <ul className="items">{run.items.filter((x) => x.status !== 'failed').map(renderItem)}</ul>
        </>
      )}
      {canActivate && !run.activated && !hideActivate && (
        <Note tone="info" icon={Info}>
          캠페인은 일시중지 상태로 생성됐어요. 광고비는 활성화 전까지 집행되지 않아요.
          <div style={{ marginTop: 8 }}><Button size="sm" variant="primary" icon={Rocket} onClick={() => actions.requestActivate(cp.id, run.id)}>광고 활성화</Button></div>
        </Note>
      )}
      {run.activated && !hideActivate && <Note tone="success" icon={CircleCheck}>{fmtDateTime(run.activated)}에 광고를 활성화했어요.</Note>}
    </>
  );

  const ctas = !running && (
    <>
      <Button size="sm" variant="secondary" onClick={() => actions.openCampaign(run.campaignId)}>캠페인 상세보기</Button>
      <Button size="sm" variant="secondary" onClick={() => actions.nav('history', { panel: { type: 'exec', execId: run.execId } })}>실행 내역 확인</Button>
      <Button size="sm" variant="ghost" icon={MessageSquarePlus} onClick={() => { if (run.convId) actions.openConv(run.convId); actions.focusComposer(); }}>추가 업무 요청</Button>
    </>
  );

  if (compact) {
    return (
      <div className="ccard" aria-live="polite">
        <div className="prog-h" style={{ background: '#F7F8FA' }}>
          <span className="motion"><AgentMotion phase={phase} size={40} /></span>
          <div className="st"><b>{head}</b><span>{running ? STAGE_TEXT[run.stage] : '광고 세팅 실행 결과'}</span></div>
          <StatusBadge map={EXEC_STATUS} status={statusKey} />
        </div>
        <div className="ccard-b stack-12">
          {body}
          {!running && !list.length && !failedItems.length && <p className="t-cap c3" style={{ margin: 0 }}>모든 항목을 생성했어요. 상세 내역은 결과 상세에서 볼 수 있어요.</p>}
          {!running && hideActivate && failedItems.length > 0 && <p className="t-cap" style={{ margin: 0, color: '#85560F' }}>실패한 항목 {failedItems.length}개는 아래 메시지에서 다시 시도할 수 있어요.</p>}
        </div>
        {ctas && <div className="ccard-f">{ctas}<span className="grow" /><Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => actions.openPanel({ type: 'run', runId: run.id })}>상세 내역</Button></div>}
      </div>
    );
  }
  return (
    <>
      <div className="psec" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <span className="motion" style={{ width: 52, height: 52, borderRadius: 12, display: 'grid', placeItems: 'center', flex: 'none' }}><AgentMotion phase={phase} size={46} /></span>
        <div className="grow">
          <div className="row" style={{ marginBottom: 2 }}><StatusBadge map={EXEC_STATUS} status={statusKey} /></div>
          <b style={{ fontWeight: 600 }}>{head}</b>
          {running && <div className="t-cap c3">{STAGE_TEXT[run.stage]}</div>}
        </div>
      </div>
      <div className="psec stack-12">
        <div className="psec-h" style={{ marginBottom: 0 }}><h3>전체 실행 결과</h3></div>
        {body}
      </div>
      {cp && (
        <div className="psec">
          <div className="psec-h"><h3>생성된 캠페인</h3></div>
          <dl className="kv">
            <dt>캠페인명</dt><dd style={{ overflowWrap: 'anywhere' }}>{cp.name}</dd>
            <dt>광고 계정</dt><dd>{accountById(state, cp.accountId)?.name}</dd>
            <dt>예산</dt><dd>일 예산 {won(cp.dailyBudget)}</dd>
            <dt>집행 상태</dt><dd><StatusBadge map={CAMPAIGN_STATUS} status={cp.status} /></dd>
          </dl>
        </div>
      )}
      {ctas && <div className="psec row-wrap">{ctas}</div>}
    </>
  );
}

export function RunPanel({ runId }) {
  const { state, actions } = useStore();
  const r = state.runs[runId];
  if (!r) return null;
  return (
    <>
      <PanelHeader title="광고 세팅 실행 결과" icon={ListChecks} onClose={actions.closePanel} />
      <div className="panel-b"><RunResult run={r} /></div>
    </>
  );
}
