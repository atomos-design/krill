import React, { useMemo, useState } from 'react';
import { Search, X, Plus, MoreHorizontal, Info, Pause, Rocket, MessageSquarePlus, ArrowRight, SlidersHorizontal, Megaphone, RotateCcw, ExternalLink } from 'lucide-react';
import { useStore, accountById, MAIN, projectOfCampaignId } from './store.jsx';
import { Button, IconButton, Dropdown, Seg, StatusBadge, CAMPAIGN_STATUS, EXEC_STATUS, Empty, Note, useBreakpoint } from './ui.jsx';
import { PlatformMark } from './brand.jsx';
import { CreativeArt } from './thumb.jsx';
import { creativeById, objLabel } from './agent.js';
import { PLATFORM_META, GENDERS } from './data.js';
import { won, fmtDate, fmtDateTime } from './utils.js';
import { PanelHeader } from './draft.jsx';
import { EXAMPLE_PROMPT, findMsgFor } from './chat.jsx';
import { StatusBoard, MonthCalendar } from './history.jsx';

const STATUS_ORDER = ['draft', 'pending', 'paused', 'active', 'failed'];
const BOARD_ORDER = ['active', 'pending', 'paused', 'draft', 'failed'];

// 캠페인 목록 — 프로젝트 화면의 '캠페인' 보기. 캠페인마다 속한 프로젝트를 함께 보여 줘요.
export function CampaignList({ fmt = 'list' }) {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('all');
  const [pf, setPf] = useState('all');
  const all = state.campaigns;
  const count = (s) => all.filter((c) => (s === 'paused' ? ['paused', 'running'].includes(c.status) : c.status === s)).length;
  const prOf = (c) => projectOfCampaignId(state, c.id);
  const list = useMemo(() => all
    .filter((c) => (st === 'all' || c.status === st || (st === 'paused' && c.status === 'running')) && (pf === 'all' || c.platform === pf) && (!q.trim() || `${c.name} ${prOf(c)?.title || ''}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)), [all, st, pf, q, state.projects]);
  const sel = state.panel?.type === 'campaign' ? state.panel.campaignId : null;
  const open = (c) => actions.openCampaign(c.id, { stay: true });
  // 보드는 상태 칸으로 나뉘니 상태 필터 없이 검색 · 매체 조건만 적용해요
  const boardList = all.filter((c) => (pf === 'all' || c.platform === pf) && (!q.trim() || `${c.name} ${prOf(c)?.title || ''}`.toLowerCase().includes(q.trim().toLowerCase())));
  const rowMenu = (c) => (
    <Dropdown
      align="right"
      items={[
        { id: 'open', label: '상세 보기' },
        { id: 'project', label: '프로젝트 보기', disabled: !prOf(c) },
        { id: 'budget', label: '예산 변경 요청', disabled: !['active', 'paused'].includes(c.status) },
        { id: 'clone', label: '복제 요청', disabled: !['active', 'paused'].includes(c.status) },
        { id: 'ask', label: 'AI에게 요청하기' },
      ]}
      onSelect={(id) => {
        if (id === 'open') open(c);
        if (id === 'project') actions.openProject(prOf(c)?.id);
        if (id === 'budget') actions.newChat(`'${c.name}' 캠페인 일 예산을 변경해 줘`);
        if (id === 'clone') actions.newChat(`'${c.name}' 캠페인을 복제해 줘`);
        if (id === 'ask') actions.newChat(`'${c.name}' 캠페인 `);
      }}
      renderTrigger={(t) => <IconButton icon={MoreHorizontal} label={`${c.name} 더보기`} size="sm" side="top" onClick={(e) => { e.stopPropagation(); t.toggle(); }} aria-expanded={t.open} aria-haspopup="menu" />}
    />
  );
  const projLink = (c) => {
    const pr = prOf(c);
    return pr ? <button type="button" className="mp-link ellipsis" onClick={(e) => { e.stopPropagation(); actions.openProject(pr.id); }}>{pr.title}</button> : <span className="c3">—</span>;
  };
  return (
    <>
      <div className="toolbar">
        <div className="input-icon search">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder="캠페인명 · 프로젝트 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="캠페인 검색" />
          {q && <span className="clear"><IconButton icon={X} label="검색어 지우기" size="sm" tip={false} onClick={() => setQ('')} /></span>}
        </div>
        <Dropdown
          trigger={{ label: pf === 'all' ? '광고 매체' : PLATFORM_META[pf].name, set: pf !== 'all', aria: '광고 매체 필터' }}
          items={[{ id: 'all', label: '전체 매체', checked: pf === 'all' }, ...Object.keys(PLATFORM_META).map((p) => ({ id: p, label: PLATFORM_META[p].name, checked: pf === p }))]}
          onSelect={setPf}
        />
      </div>
      {fmt !== 'board' && (
        <div style={{ marginBottom: 16, overflowX: 'auto' }}>
          <Seg label="캠페인 상태" value={st} onChange={setSt} options={[{ id: 'all', label: '전체', count: all.length }, ...STATUS_ORDER.map((s) => ({ id: s, label: CAMPAIGN_STATUS[s].label, count: count(s) }))]} />
        </div>
      )}
      {fmt === 'board' ? (
        <StatusBoard list={boardList} order={BOARD_ORDER} map={CAMPAIGN_STATUS} statusOf={(c) => (c.status === 'running' ? 'paused' : c.status)} selId={sel} open={open} label="캠페인 상태별 보드" emptyText="해당하는 캠페인이 없어요" card={(c) => (
          <>
            <b>{c.name}</b>
            <span className="meta">{prOf(c)?.title || '프로젝트 없음'} · {PLATFORM_META[c.platform].short}</span>
            <span className="chg">{objLabel(c.objective)} · {c.dailyBudget ? `일 ${won(c.dailyBudget)}` : c.lifetimeBudget ? `총 ${won(c.lifetimeBudget)}` : '예산 없음'}</span>
            <span className="foot"><span>{fmtDateTime(c.updatedAt)}</span><span className="ellipsis">{accountById(state, c.accountId)?.name || '—'}</span></span>
          </>
        )} />
      ) : fmt === 'calendar' ? (
        <MonthCalendar list={list} selId={sel} open={open} map={CAMPAIGN_STATUS} dateOf={(c) => c.createdAt} unit="캠페인" label="캠페인 생성일" emptyText="이 날 만든 캠페인이 없어요." subOf={(c) => `${prOf(c)?.title || '프로젝트 없음'} · ${objLabel(c.objective)} · ${c.dailyBudget ? `일 ${won(c.dailyBudget)}` : '예산 없음'}`} />
      ) : list.length === 0 ? (
        <Empty small title="조건에 맞는 캠페인이 없어요" desc="필터를 바꾸거나 KRILL에게 새 캠페인 세팅을 요청해 보세요." actions={<><Button variant="secondary" onClick={() => { setSt('all'); setPf('all'); setQ(''); }}>필터 초기화</Button><Button variant="primary" icon={Plus} onClick={() => actions.newChat(EXAMPLE_PROMPT)}>새 캠페인 요청</Button></>} />
      ) : bp === 'mobile' ? (
        <div className="mlist">
          {list.map((c) => (
            <div key={c.id} className="mitem" role="button" tabIndex={0} onClick={() => open(c)} onKeyDown={(e) => e.key === 'Enter' && open(c)}>
              <div className="row"><PlatformMark id={c.platform} /><b className="grow ellipsis" style={{ fontWeight: 600 }}>{c.name}</b><StatusBadge map={CAMPAIGN_STATUS} status={c.status} /></div>
              <div className="t-cap c3 ellipsis">{prOf(c)?.title || '프로젝트 없음'} · 일 예산 {won(c.dailyBudget)}</div>
              <div className="t-cap c3">{accountById(state, c.accountId)?.name} · {objLabel(c.objective)} · 수정 {fmtDateTime(c.updatedAt)}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`tbl-wrap ${state.panel ? 'with-panel' : ''}`}>
          <table className="tbl">
            <thead>
              <tr><th>캠페인명</th><th>프로젝트</th><th>광고 매체</th><th className="opt-col">광고 계정</th><th className="opt-col">광고 목적</th><th className="r">일 예산</th><th>캠페인 상태</th><th>최근 수정일</th><th><span className="sr-only">더보기</span></th></tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} onClick={() => open(c)} aria-selected={sel === c.id || (state.panel?.type === 'draft' && state.drafts[state.panel.draftId]?.campaignId === c.id)}>
                  <td style={{ maxWidth: 260 }}>
                    <button className="row-btn" onClick={(e) => { e.stopPropagation(); open(c); }}><span className="ellipsis">{c.name}</span></button>
                    {c.source === 'synced' && <div className="t-cap c3">광고 계정에서 동기화</div>}{c.source === 'account' && <div className="t-cap c3">광고 계정의 기존 캠페인</div>}
                  </td>
                  <td style={{ maxWidth: 200 }}>{projLink(c)}</td>
                  <td><span className="row"><PlatformMark id={c.platform} />{PLATFORM_META[c.platform].short}</span></td>
                  <td className="nowrap opt-col">{accountById(state, c.accountId)?.name || '—'}</td>
                  <td className="nowrap opt-col">{objLabel(c.objective)}</td>
                  <td className="r num nowrap">{c.dailyBudget ? won(c.dailyBudget) : c.lifetimeBudget ? `총 ${won(c.lifetimeBudget)}` : '—'}</td>
                  <td><StatusBadge map={CAMPAIGN_STATUS} status={c.status} /></td>
                  <td className="nowrap c2">{fmtDateTime(c.updatedAt)}</td>
                  <td onClick={(e) => e.stopPropagation()}>{rowMenu(c)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function CampaignPanel({ campaignId }) {
  const { state, actions } = useStore();
  const cp = state.campaigns.find((c) => c.id === campaignId);
  if (!cp) return null;
  const acc = accountById(state, cp.accountId);
  const ro = !acc || acc.perm !== 'write' || cp.source === 'synced';
  const execs = cp.execIds.map((id) => state.executions.find((e) => e.id === id)).filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1));
  const lastFail = execs.find((e) => e.status === 'failed');
  const conv = cp.convId && state.conversations.find((c) => c.id === cp.convId);
  const ask = (t) => actions.newChat(t);
  const g = cp.adsets[0];
  const pr = projectOfCampaignId(state, cp.id);
  return (
    <>
      <PanelHeader title={cp.name} icon={Megaphone} onClose={actions.closePanel} />
      <div className="panel-b">
        <div className="psec">
          <div className="row" style={{ marginBottom: 12 }}>
            <StatusBadge map={CAMPAIGN_STATUS} status={cp.status} />
            <span className="t-cap c3">{cp.source === 'synced' ? '광고 계정에서 동기화' : cp.source === 'account' ? '광고 계정의 기존 캠페인' : 'KRILL로 생성'}</span>
          </div>
          {cp.status === 'active' && <Note tone="success" icon={Info}>광고가 게재 중이에요. 변경이 필요하면 AI에게 요청하세요.</Note>}
          {cp.status === 'paused' && <Note tone="neutral" icon={Pause}>일시중지 상태예요. 활성화 전까지 광고비가 집행되지 않아요.</Note>}
          {cp.status === 'failed' && <Note tone="error" icon={Info}>캠페인 생성에 실패했어요. {lastFail?.log.find((l) => l.s === 'err')?.t.split(' · ')[1] || '실행 내역에서 원인을 확인해 주세요.'}</Note>}
          {cp.status === 'running' && <Note tone="info" icon={Info}>광고 세팅을 실행하고 있어요.</Note>}
          {ro && <Note tone="neutral" icon={Info} style={{ marginTop: 8 }}>{acc ? '읽기 권한으로 연결된 계정이라 KRILL에서 수정하거나 활성화할 수 없어요.' : '광고 계정 연결이 해제됐어요.'}</Note>}
        </div>
        <div className="psec">
          <dl className="kv">
            <dt>프로젝트</dt><dd>{pr ? <button type="button" className="mp-link" onClick={() => actions.openProject(pr.id)}>{pr.title}</button> : '—'}</dd>
            <dt>광고 매체</dt><dd>{PLATFORM_META[cp.platform].name}</dd>
            <dt>광고 계정</dt><dd>{acc?.name || '—'}{acc && <span className="c3"> · {acc.extId}</span>}</dd>
            <dt>광고 목적</dt><dd>{objLabel(cp.objective)}</dd>
            <dt>예산</dt><dd>{cp.dailyBudget ? `일 예산 ${won(cp.dailyBudget)}` : `총 예산 ${won(cp.lifetimeBudget)}`}</dd>
            <dt>일정</dt><dd>{fmtDate(cp.startDate)} ~ {cp.endDate ? fmtDate(cp.endDate) : '종료일 없음'}</dd>
            <dt>생성일</dt><dd>{fmtDateTime(cp.createdAt)}</dd>
            <dt>최근 수정일</dt><dd>{fmtDateTime(cp.updatedAt)}</dd>
          </dl>
        </div>
        <div className="psec">
          <div className="psec-h"><h3>캠페인 구조</h3></div>
          <div className="t-label">광고 세트 {cp.adsets.length}</div>
          {cp.adsets.map((s) => (
            <div key={s.name} className="surface" style={{ padding: 12, margin: '6px 0 12px' }}>
              <b style={{ fontWeight: 600 }}>{s.name}</b>
              <div className="t-cap c3">{GENDERS.find((x) => x.id === s.gender)?.label} · {s.age[0]}~{s.age[1]}세 · {s.region}</div>
            </div>
          ))}
          <div className="t-label">광고 {cp.ads.length}</div>
          <ul className="items">
            {cp.ads.map((a) => {
              const c = a.creativeId && creativeById(a.creativeId);
              return (
                <li key={a.name} className="item" style={{ gridTemplateColumns: '36px minmax(0,1fr) auto', alignItems: 'center' }}>
                  <span style={{ width: 36, height: 45, borderRadius: 5, overflow: 'hidden', background: '#F7F8FA', border: '1px solid #E5E5E5' }}>{c && <CreativeArt c={c} ratio="4:5" />}</span>
                  <span><span className="nm">{a.name}</span><span className="sub">{c ? c.title : '텍스트 광고'}</span></span>
                  <StatusBadge map={CAMPAIGN_STATUS} status={a.status === 'draft' ? 'draft' : a.status} />
                </li>
              );
            })}
          </ul>
        </div>
        <div className="psec">
          <div className="psec-h"><h3>AI에게 요청하기</h3></div>
          <div className="row-wrap">
            <button className="chip" disabled={ro || !['active', 'paused'].includes(cp.status)} onClick={() => ask(`'${cp.name}' 캠페인 일 예산을 변경해 줘`)}>예산 변경</button>
            <button className="chip" disabled={ro || !['active', 'paused'].includes(cp.status)} onClick={() => ask(`'${cp.name}' 캠페인을 복제해 줘`)}>캠페인 복제</button>
            <button className="chip" onClick={() => ask(`'${cp.name}' 캠페인에 쓴 소재를 분석해 줘`)}>소재 분석</button>
            <button className="chip" onClick={() => ask(`'${cp.name}' 캠페인 `)}>직접 요청하기</button>
          </div>
        </div>
        <div className="psec">
          <div className="psec-h"><h3>관련 실행 내역</h3></div>
          {execs.length ? (
            <ul className="items">
              {execs.map((e) => (
                <li key={e.id} className="item" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                  <button className="row-btn" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 0 }} onClick={() => actions.nav('history', { panel: { type: 'exec', execId: e.id } })}>
                    <span className="nm">{e.title}</span><span className="sub" style={{ fontWeight: 400 }}>{e.type} · {fmtDateTime(e.at)}</span>
                  </button>
                  <StatusBadge map={EXEC_STATUS} status={e.status} />
                </li>
              ))}
            </ul>
          ) : <p className="c3" style={{ margin: 0 }}>KRILL에서 실행한 업무가 없어요.</p>}
          {conv && <Button size="sm" variant="ghost" iconRight={ArrowRight} style={{ marginTop: 8 }} onClick={() => actions.openConv(MAIN, { msgId: findMsgFor(state, { draftId: cp.draftId, campaignId: cp.id }) })}>대화에서 보기</Button>}
        </div>
      </div>
      <div className="panel-f">
        <Button variant="secondary" icon={MessageSquarePlus} onClick={() => ask(`'${cp.name}' 캠페인 `)}>AI 채팅으로 요청</Button>
        {cp.status === 'active' && !ro && <Button variant="secondary" icon={Pause} onClick={() => actions.setModal({ type: 'confirmPause', campaignId: cp.id })}>일시중지</Button>}
        {cp.status === 'paused' && !ro && <Button variant="primary" icon={Rocket} disabled={!cp.ads.some((a) => a.status === 'paused')} onClick={() => actions.requestActivate(cp.id)}>광고 활성화</Button>}
        {cp.status === 'failed' && (() => {
          const runId = cp.draftId && state.drafts[cp.draftId]?.runId;
          return <Button variant="primary" icon={RotateCcw} onClick={() => (runId ? actions.openPanel({ type: 'run', runId }) : ask(`'${cp.name}' 캠페인을 다시 세팅해 줘`))}>{runId ? '실패 항목 확인' : '다시 요청하기'}</Button>;
        })()}
      </div>
    </>
  );
}
