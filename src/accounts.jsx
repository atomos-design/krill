import React, { useState } from 'react';
import { Eye, PenSquare, Check, X, Plus, Link2, Info, LoaderCircle, TriangleAlert, ShieldCheck, CircleAlert } from 'lucide-react';
import { G, useStore } from './store.jsx';
import { Button, StatusBadge, CONN_STATUS, Modal, Note, Empty } from './ui.jsx';
import { PlatformMark } from './brand.jsx';
import { PLATFORM_META, DISCOVERABLE } from './data.js';
import { universeOf, connectedAccts } from './env.js';
import { wsOfAcct } from './workspaces.js';
import { fmtDate, sleep } from './utils.js';

function Perm({ on, label }) {
  return <span className={`perm ${on ? 'on' : 'off'}`}>{on ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}{label}<span className="sr-only">{on ? ' 있음' : ' 없음'}</span></span>;
}

export function Accounts() {
  const { state, actions } = useStore();
  const ps = state.platforms;
  const connected = ps.filter((p) => p.status === 'connected');
  const anyWrite = ps.some((p) => p.accounts.some((a) => a.perm === 'write'));
  const st = (p) => (p.status !== 'connected' ? 'disconnected' : p.accounts.some((a) => a.perm === 'write') ? 'connected' : 'limited');
  return (
    <div className="page">
      <div className="page-in" style={{ maxWidth: 1040 }}>
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">광고 계정 연동</h1>
            <p>광고 매체 계정을 연결하면 KRILL이 캠페인을 조회하고, 승인한 범위 안에서 광고를 세팅해요.</p>
          </div>
        </div>
        <div className="legend">
          <div className="lg"><Eye aria-hidden="true" /><div><b>읽기 권한</b><span>캠페인, 광고 소재, 성과 데이터를 조회해요. 광고를 만들거나 바꾸지 않아요.</span></div></div>
          <div className="lg"><PenSquare aria-hidden="true" /><div><b>광고 생성 및 수정 권한</b><span>캠페인 생성, 예산 변경, 활성화를 실행해요. 모든 실행은 사용자 승인 후 진행돼요.</span></div></div>
        </div>
        {!connected.length ? (
          <div className="card" style={{ marginBottom: 16 }}>
            <Empty title="연결된 광고 계정이 없어요" desc="광고 계정을 연결하면 AI 채팅으로 캠페인 조회와 광고 세팅을 요청할 수 있어요." actions={<Button variant="primary" icon={Link2} onClick={() => actions.setModal({ type: 'connect', platformId: 'meta' })}>Meta Ads 연결하기</Button>} />
          </div>
        ) : !anyWrite ? (
          <Note tone="warning" icon={TriangleAlert} style={{ marginBottom: 16 }}>광고 생성 및 수정 권한이 있는 계정이 없어요. 지금은 조회와 분석만 할 수 있고, 광고 세팅은 실행할 수 없어요.</Note>
        ) : null}
        {ps.map((p) => {
          const pm = PLATFORM_META[p.id];
          const discover = universeOf(p.id).filter((a) => !connectedAccts(state).some((x) => x.id === a.id));
          return (
            <section className="plat" key={p.id} aria-label={pm.name}>
              <div className="plat-h">
                <PlatformMark id={p.id} size="lg" />
                <div className="info">
                  <b>{pm.name} <StatusBadge map={CONN_STATUS} status={st(p)} /></b>
                  <span>{pm.desc}{p.status === 'connected' ? ` · 계정 ${p.accounts.length}개 · ${fmtDate(p.connectedAt)} 연결 (${p.connectedBy})` : ''}</span>
                </div>
                {p.status === 'connected' ? (
                  <div className="row">
                    <Button size="sm" variant="secondary" icon={Plus} disabled={!discover.length} onClick={() => actions.setModal({ type: 'connect', platformId: p.id })}>계정 추가</Button>
                    <Button size="sm" variant="ghost" onClick={() => actions.setModal({ type: 'disconnect', platformId: p.id })}>연결 해제</Button>
                  </div>
                ) : (
                  <Button size="sm" variant="primary" icon={Link2} onClick={() => actions.setModal({ type: 'connect', platformId: p.id })}>연결하기</Button>
                )}
              </div>
              {p.status === 'connected' && (
                <div className="plat-accts">
                  <div className="acct head"><span>계정명</span><span className="hide-m">계정 ID</span><span className="hide-m">권한 범위</span><span /></div>
                  {p.accounts.map((a) => (
                    <div className="acct" key={a.id}>
                      <span>
                        <b style={{ fontWeight: 500 }}>{a.name}</b>{a.conn === 'expired' && <span className="badge b-warning" style={{ marginLeft: 6 }}><CircleAlert aria-hidden="true" />연결 만료</span>}<span className="t-cap c3" style={{ display: 'block' }}>{wsOfAcct(a)?.name ? `${wsOfAcct(a).name} · ` : '업체 미지정 · '}{a.currency} · Asia/Seoul{a.conn === 'expired' ? ` · ${fmtDate(a.expiredAt)} 만료` : ''}</span>
                        <span className="show-m row-wrap" style={{ gap: 10, marginTop: 4 }}><Perm on label="읽기" /><Perm on={a.perm === 'write'} label="광고 생성 및 수정" /></span>
                      </span>
                      <span className="hide-m c2 num">{a.extId}</span>
                      <span className="hide-m row-wrap" style={{ gap: 12 }}><Perm on label="읽기" /><Perm on={a.perm === 'write'} label="광고 생성 및 수정" /></span>
                      <span>
                        {a.conn === 'expired' ? <Button size="sm" variant="primary" icon={Link2} onClick={() => G.reconnectAccount(a.id)}>다시 연결</Button> : a.perm === 'write' ? <span className="t-cap c3">전체 권한</span> : <Button size="sm" variant="soft" onClick={() => actions.setModal({ type: 'upgrade', accountId: a.id, name: a.name })}>권한 요청</Button>}
                      </span>
                    </div>
                  ))}
                  {p.accounts.every((a) => a.perm !== 'write') && (
                    <div style={{ padding: '0 20px 16px' }}><Note tone="warning" icon={CircleAlert}>이 매체는 읽기 권한만 있어요. 광고를 세팅하려면 광고 생성 및 수정 권한을 요청해 주세요.</Note></div>
                  )}
                </div>
              )}
              {p.status !== 'connected' && (
                <div className="plat-accts" style={{ padding: '14px 20px' }}><span className="c3">연결된 계정이 없어요. 연결하면 {pm.short} 캠페인 조회와 광고 세팅을 KRILL에서 요청할 수 있어요.</span></div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function ConnectModal({ platformId }) {
  const { state, actions } = useStore();
  const pm = PLATFORM_META[platformId];
  const p = state.platforms.find((x) => x.id === platformId);
  const found = (DISCOVERABLE[platformId] || []).filter((a) => !p.accounts.find((x) => x.id === a.id));
  const [step, setStep] = useState(1);
  const [write, setWrite] = useState(true);
  const [pick, setPick] = useState(found.map((a) => a.id));
  const start = async () => { setStep(2); await sleep(1600); setStep(3); };
  const done = async () => { setStep(4); await sleep(700); actions.connectPlatform(platformId, { write, accountIds: pick }); actions.closeModal(); };
  return (
    <Modal
      open
      onClose={step === 2 || step === 4 ? undefined : actions.closeModal}
      title={`${pm.name} 계정 연결`}
      icon={<PlatformMark id={platformId} size="lg" />}
      footer={step === 1 ? (
        <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={start}>연결 시작</Button></>
      ) : step === 3 ? (
        <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" disabled={!pick.length} onClick={done}>{pick.length}개 계정 연결</Button></>
      ) : step === 4 ? <Button variant="primary" loading>연결 중</Button> : null}
    >
      {step === 1 && (
        <div className="stack-16">
          <p className="c2" style={{ margin: 0 }}>KRILL에 허용할 권한을 선택해 주세요. 권한은 나중에 바꿀 수 있어요.</p>
          <div className="stack-8">
            <label className="opt" style={{ cursor: 'default' }}><input type="checkbox" checked disabled style={{ accentColor: '#0038FF' }} /><span className="o-t"><b>읽기 (필수)</b><span>캠페인, 광고 소재, 성과 데이터 조회</span></span></label>
            <label className="opt"><input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} style={{ accentColor: '#0038FF' }} /><span className="o-t"><b>광고 생성 및 수정</b><span>캠페인 생성, 예산 변경, 광고 활성화 · 모든 실행은 사용자 승인 후 진행</span></span></label>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="empty" style={{ padding: '24px 0' }}>
          <LoaderCircle className="spin" width="28" height="28" color="#0038FF" aria-hidden="true" />
          <p className="h-card">{pm.short} 인증을 기다리고 있어요</p>
          <p className="c2">실제 서비스에서는 {pm.short} 로그인 창에서 권한을 승인해요.</p>
        </div>
      )}
      {step === 3 && (
        <div className="stack-12">
          {found.length ? (
            <>
              <p className="c2" style={{ margin: 0 }}>접근할 수 있는 광고 계정 {found.length}개를 찾았어요. 연결할 계정을 선택해 주세요.</p>
              {found.map((a) => (
                <label className="opt" key={a.id}>
                  <input type="checkbox" checked={pick.includes(a.id)} onChange={(e) => setPick(e.target.checked ? [...pick, a.id] : pick.filter((x) => x !== a.id))} style={{ accentColor: '#0038FF' }} />
                  <span className="o-t"><b>{a.name}</b><span>{a.extId} · {write ? '읽기 · 광고 생성 및 수정' : '읽기'}</span></span>
                </label>
              ))}
            </>
          ) : <Note tone="neutral" icon={Info}>추가로 연결할 수 있는 광고 계정이 없어요.</Note>}
        </div>
      )}
      {step === 4 && <p className="c2">계정을 연결하고 있어요.</p>}
    </Modal>
  );
}

export function DisconnectModal({ platformId }) {
  const { actions } = useStore();
  const pm = PLATFORM_META[platformId];
  return (
    <Modal open onClose={actions.closeModal} title={`${pm.name} 연결을 해제할까요?`} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="danger-solid" onClick={() => actions.disconnectPlatform(platformId)}>연결 해제</Button></>}>
      <p className="c2" style={{ marginTop: 0 }}>연결을 해제하면 KRILL에서 {pm.short} 캠페인 조회와 광고 세팅을 할 수 없어요. 이미 만든 캠페인은 광고 계정에 그대로 남아 있어요.</p>
    </Modal>
  );
}

export function UpgradeModal({ accountId, name }) {
  const { actions } = useStore();
  return (
    <Modal open onClose={actions.closeModal} title="광고 생성 및 수정 권한 요청" icon={<ShieldCheck width="24" height="24" color="#163591" aria-hidden="true" />} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={() => actions.upgradePerm(accountId)}>권한 요청</Button></>}>
      <div className="stack-12">
        <p className="c2" style={{ margin: 0 }}>'{name}' 계정에 광고 생성 및 수정 권한을 요청해요. 실제 서비스에서는 광고 계정 관리자의 승인이 필요해요.</p>
        <Note tone="neutral" icon={Info}>권한이 생겨도 KRILL은 모든 실행 전에 사용자 확인을 받아요.</Note>
      </div>
    </Modal>
  );
}
