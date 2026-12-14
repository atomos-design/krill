import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  SquarePen, MessageSquare, LayoutGrid, Megaphone, ListChecks, Link2, Bell, Settings, PanelLeftClose, PanelLeftOpen, RotateCcw, Info, Pause,
  Menu, MessageSquareMore, PenLine, LogOut, ListTodo, MonitorPlay, FolderKanban, Store, CircleAlert, CircleCheck, TriangleAlert, CircleX, Monitor, Tablet, Smartphone, Maximize2, X, Ban, Trash2, ChevronLeft, SlidersHorizontal, Lock, PlayCircle, Forward, ShieldCheck, Pencil, Undo2, UserRound, Eye, Users, UserPlus, Clock, Puzzle, CreditCard,
  AlarmClock, Sparkles, ChartNoAxesCombined,
} from 'lucide-react';
import { G, InstCtx, store, useStore, MAIN, threadOf, memberOf, nameOf, prefOf, canAct, targetTitle, projectOfCampaignId } from './store.jsx';
import { BpCtx, bpOf, Button, IconButton, Modal, Note, Dropdown, Tooltip, useBreakpoint, Seg, Decision } from './ui.jsx';
import { Logo, LogoMark, Wordmark } from './brand.jsx';
import { USER, TEAM } from './data.js';
import { won, clone } from './utils.js';
import { RecentWorks, WorkDetailPanel, WorksPanel } from './worksui.jsx';
import { FlowTests } from './flowui.jsx';
import { ChatView, TaskStrip, RecentTasks, NotificationsPanel, PickAccount, PickAttach, MoreMenu, ChoiceList, myNotis, handoffBrief, RichText, hasWork, WorkPrefsForm } from './chat.jsx';
import { Dive, OnbGate, AiNameModal, StartPicker } from './onboarding.jsx';
import { modeOf, normWork, workSummary, workErrors } from './autonomy.js';
import { Library, CreativePanel } from './library.jsx';
import { CampaignPanel } from './campaigns.jsx';
import { ExecPanel } from './history.jsx';
import { Accounts, ConnectModal, DisconnectModal, UpgradeModal } from './accounts.jsx';
import { DraftPanel, RunPanel, ApproveModal, ActivateModal, CreativePickerModal } from './draft.jsx';
import { WorkMonitor, AgentWorkPanel, stopJobText } from './agents.jsx';
import { ProjectsPage, WorkspacesPage, WsFormModal, ProductFormModal, STOP_PROJECT_TEXT, projectsNeedingCheck } from './multi.jsx';
import { PLANS, DEFAULT_PLAN } from './team.js';
import { PluginsPage, PluginPanel, PluginConnectModal, PluginDisconnectModal } from './pluginsui.jsx';
import { PLUGINS, connsOf } from './plugins.js';
import { RoutinePage, RoutineTests } from './briefui.jsx';
import { PerfPage, PerfTests } from './perfui.jsx';
import { EnvConnectModal } from './envui.jsx';
import { briefUnread } from './store.jsx';
import { BillingPage, PlanChangeModal, CreditChargeModal, PayMethodModal, ReceiptModal, CancelSubModal, PlanBrief } from './billingui.jsx';
const plugOn = (s) => PLUGINS.filter((p) => connsOf(s.plug, p.id).length).length;

const NAV = [
  { id: 'chat', label: '채팅', icon: MessageSquare, bnav: true },
  { id: 'projects', label: '프로젝트', icon: FolderKanban, bnav: true },
  { id: 'library', label: '광고 라이브러리', short: '라이브러리', icon: LayoutGrid, bnav: true },
  { id: 'perf', label: '성과 관리', short: '성과', icon: ChartNoAxesCombined, bnav: true },
  { id: 'work', label: '에이전트 업무', short: '에이전트', icon: MonitorPlay, bnav: true },
];
const liveJobs = (s) => Object.values(s.jobs || {}).filter((j) => j.convId === threadOf(s.userId) && ['running', 'reviewing', 'user_control'].includes(j.status)).length;

// 설정 메뉴 — 데스크톱 · 태블릿 · 모바일 모두 같은 항목이에요
const SETTINGS_MENU = [
  { id: 'settings', label: '진행 방식 설정', icon: SlidersHorizontal },
  { id: 'billing', label: '플랜 및 사용량', icon: CreditCard },
  { id: 'routine', label: '업무 루틴', icon: AlarmClock },
  { id: 'aiName', label: 'AI 이름 바꾸기', icon: PenLine },
  { id: 'restartOnb', label: '처음 사용자 화면으로 시작', icon: Sparkles },
  { id: 'startPro', label: '숙련된 사용자 화면으로 시작', icon: MonitorPlay },
  { id: 'logout', label: '로그아웃', icon: LogOut },
];
const runSettings = (actions, id) => (id === 'dive' ? actions.showDive() : id === 'logout' ? actions.signOut() : id === 'billing' ? actions.openBilling({ tab: 'plan' }) : id === 'routine' ? actions.openRoutine({ tab: 'settings', briefId: null }) : actions.setModal({ type: id }));

// ---------- per-device UI instance ----------
function useInstance(id, initialBp, initialUser = 'u1') {
  const [ui, setUi] = useState(() => ({ route: 'chat', convId: threadOf(initialUser), userId: initialUser, focusMsg: null, panel: null, navOpen: false, sidebarCollapsed: false, composer: { attachments: [], accountId: null, preset: null, focus: 0 }, ...(() => { try { const c = JSON.parse(localStorage.getItem('krill-work-ctx') || 'null'); return { workProject: c?.projectId || null, workWork: c?.workId || null }; } catch (e) { return { workProject: null, workWork: null }; } })(), workJob: null, workTab: null, diveDemo: (() => { try { return location.hash === '#onboarding'; } catch (e) { return false; } })() }));
  const uiRef = useRef(ui);
  uiRef.current = ui;
  const bpRef = useRef(initialBp);
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const actions = useMemo(() => {
    const upd = (p) => setUi((u) => ({ ...u, ...(typeof p === 'function' ? p(u) : p) }));
    const toast = (text, type = 'success', action, sub) => {
      const tid = `t${Math.random().toString(36).slice(2, 8)}`;
      setToasts((t) => [...t.slice(-2), { id: tid, text, type, action, sub }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== tid)), action ? 6500 : 3200);
    };
    const A = {
      toast,
      setModal,
      closeModal: () => setModal(null),
      dismissToast: (tid) => setToasts((t) => t.filter((x) => x.id !== tid)),
      // 실행 내역은 프로젝트 화면의 '실행 내역' 보기에 있어요 (예전 'history' 경로도 여기로 와요)
      nav: (route0, opts = {}) => {
        const hist = route0 === 'history';
        const route = hist ? 'projects' : route0;
        upd({ route, panel: opts.panel || null, navOpen: false, ...(route === 'work' ? { workJob: null, workBatch: null } : {}), ...(route === 'projects' ? { projectId: null, projBatch: null } : {}), ...(hist ? { projView: 'history' } : {}) });
      },
      openWs: (id) => upd({ wsOpen: id }),
      // 플러그인 상세는 플러그인 화면 오른쪽 패널로 열어요
      // 플랜 및 사용량 (설정) — tab: 내 플랜 · 사용량 · 크레딧 관리 · 결제 관리, view: 'compare'면 플랜 비교
      openBilling: ({ tab, view } = {}) => { setModal(null); upd((u) => ({ route: 'billing', panel: null, navOpen: false, billTab: tab || u.billTab || 'plan', billView: view === undefined ? null : view })); },
      openRoutine: ({ tab, briefId, focus } = {}) => { setModal(null); upd((u) => ({ route: 'routine', panel: null, navOpen: false, routineTab: tab || u.routineTab || 'settings', briefId: briefId === undefined ? u.briefId : briefId, briefFocus: focus || null })); },
      openPerf: ({ tab, detail, filter } = {}) => { setModal(null); upd((u) => ({ route: 'perf', panel: null, navOpen: false, perfTab: tab || u.perfTab || 'overview', perfDetail: detail === undefined ? u.perfDetail : detail, ...(filter ? { perfF: filter, perfFn: Date.now() } : {}) })); },
      openPlugin: (pluginId) => { setModal(null); upd({ route: 'plugins', navOpen: false, panel: { type: 'plugin', pluginId } }); },
      setProjFmt: (fmt) => { try { localStorage.setItem('krill-proj-fmt', fmt); } catch (e) { /* noop */ } upd({ projFmt: fmt }); },
      openProject: (projectId) => { setModal(null); setToasts((t) => t.filter((x) => !x.noti)); upd({ route: 'projects', panel: null, navOpen: false, projectId: projectId || null }); },
      openProjects: ({ batchId, view } = {}) => upd({ route: 'projects', panel: null, navOpen: false, projectId: null, projBatch: batchId || null, projView: view || 'projects' }),
      setProjView: (view) => upd({ projView: view }),
      // 캠페인은 프로젝트 안에서 열어요 (stay: 지금 보던 목록 그대로 두고 패널만 열기)
      openCampaign: (cid, { stay } = {}) => {
        const st = store.get();
        const c = st.campaigns.find((x) => x.id === cid);
        if (!c) return;
        const pr = projectOfCampaignId(st, cid);
        const panel = ['draft', 'pending'].includes(c.status) ? { type: 'draft', draftId: G.ensureDraftForCampaign(cid) } : { type: 'campaign', campaignId: cid };
        setModal(null);
        upd((u) => ({ route: 'projects', navOpen: false, panel, ...(stay && u.route === 'projects' ? {} : { projectId: pr?.id || null }) }));
      },
      // KRILL과의 대화는 하나예요: 어디서 열어도 같은 스레드로 가요
      openConv: (_cid, opts = {}) => (setToasts((t) => t.filter((x) => !x.noti)), upd({ route: 'chat', panel: null, navOpen: false, focusMsg: opts.msgId ? { id: opts.msgId, n: Date.now() } : null })),
      openTask: (taskId) => { const t = store.get().tasks[taskId]; setToasts((x) => x.filter((y) => !y.noti)); upd({ route: 'chat', panel: null, navOpen: false, focusMsg: t?.msgId ? { id: t.msgId, n: Date.now() } : null }); },
      newChat: (preset) => upd((u) => ({ route: 'chat', panel: null, navOpen: false, composer: preset ? { ...u.composer, preset: { text: preset, n: Date.now() } } : { ...u.composer, focus: Date.now() } })),
      goChat: () => { setToasts((t) => t.filter((x) => !x.noti)); upd({ route: 'chat', panel: null, navOpen: false }); },
      back: () => upd({ route: 'chat', panel: null }),
      goList: () => upd({ route: 'chat', panel: null }),
      openPanel: (p) => upd({ panel: p }),
      // 최근 업무: 업무가 시작된 대화 위치로 가고 오른쪽에 업무 상세를 열어요
      openWorkItem: (workId, msgId, opts = {}) => { setModal(null); setToasts((t) => t.filter((x) => !x.noti)); upd((u) => ({ route: 'chat', navOpen: false, panel: { type: 'workItem', workId, from: u.panel?.type === 'works' ? 'works' : u.panel?.from === 'works' && opts.keepFocus ? 'works' : null }, ...(msgId ? { focusMsg: { id: msgId, n: Date.now() } } : {}) })); },
      openWorks: () => upd({ panel: { type: 'works' }, navOpen: false }),
      // 패널은 두고 대화의 메시지로 이동해요 (태블릿 · 모바일은 패널이 대화를 가려서 닫아요)
      openConvKeep: (msgId) => upd({ route: 'chat', navOpen: false, ...(bpRef.current !== 'desktop' ? { panel: null } : {}), focusMsg: msgId ? { id: msgId, n: Date.now() } : null }),
      closePanel: () => upd({ panel: null }),
      toggleSidebar: () => upd((u) => ({ sidebarCollapsed: !u.sidebarCollapsed })),
      setNavOpen: (v) => upd({ navOpen: v }),
      showDive: () => { setModal(null); upd({ diveDemo: true, navOpen: false }); },
      // 에이전트 업무 확인: projectId를 생략하면 지금 고른 프로젝트를 유지해요
      openWork: ({ projectId, jobId, batchId, workId, view } = {}) => {
        setModal(null); setToasts((t) => t.filter((x) => !x.noti));
        upd((u) => {
          const workProject = projectId === undefined ? u.workProject : projectId;
          const workWork = workId !== undefined ? workId : projectId !== undefined && projectId !== u.workProject ? null : u.workWork;
          // 새로고침 뒤에도 보던 프로젝트 · 상위 업무로 돌아와요
          try { localStorage.setItem('krill-work-ctx', JSON.stringify({ projectId: workProject || null, workId: workWork || null })); } catch (e) { /* noop */ }
          return { route: 'work', panel: null, navOpen: false, workProject, workWork, workBatch: batchId === undefined ? u.workBatch : batchId, workJob: jobId || null, ...(view ? { workViewReq: { v: view, n: Date.now() } } : {}) };
        });
      },
      hideDive: () => upd({ diveDemo: false }),
      // 온보딩: 브랜드 경험 → 로그인 → 개인화
      finishBrand: () => { G.finishBrand(); upd({ diveStart: 0, route: 'chat', panel: null }); },
      backToBrand: () => { G.backToBrand(); upd({ diveStart: 3 }); },
      signOut: () => { setModal(null); setToasts([]); G.signOut(); upd({ route: 'chat', panel: null, navOpen: false }); },
      setComposer: (patch) => upd((u) => ({ composer: { ...u.composer, ...patch } })),
      presetComposer: (text) => upd((u) => ({ route: 'chat', composer: { ...u.composer, preset: { text, n: Date.now() } } })),
      focusComposer: () => upd((u) => ({ composer: { ...u.composer, focus: Date.now() } })),
      send: (text, opts = {}) => {
        const u = uiRef.current;
        const atts = opts.quick ? [] : u.composer.attachments;
        G.send(threadOf(u.userId), { text, attachments: atts, accountId: u.composer.accountId });
        upd((x) => ({ route: 'chat', focusMsg: null, composer: opts.quick ? x.composer : { ...x.composer, attachments: [] } }));
      },
      answer: (cid, mid, v, label) => G.answer(cid, mid, v, label),
      attachCreatives: (ids, { prompt, stay } = {}) => {
        upd((u) => {
          const cur = u.composer.attachments.filter((a) => a.type !== 'creative' || !ids.includes(a.id));
          return {
            composer: { ...u.composer, attachments: [...cur, ...ids.map((x) => ({ type: 'creative', id: x }))], preset: prompt ? { text: prompt, n: Date.now() } : u.composer.preset, focus: Date.now() },
            ...(stay ? {} : { route: 'chat', panel: null }),
          };
        });
        toast(`소재 ${ids.length}개를 입력창에 첨부했어요.`);
      },
      requestInChat: (text, ids = []) => {
        const u = uiRef.current;
        G.send(threadOf(u.userId), { text, attachments: ids.map((x) => ({ type: 'creative', id: x })), accountId: u.composer.accountId });
        upd({ route: 'chat', panel: null, navOpen: false, focusMsg: null });
      },
      requestExecute: (draftId) => setModal({ type: 'approve', draftId }),
      executeDraft: (draftId) => {
        setModal(null);
        const d = store.get().drafts[draftId];
        G.approveCreate(draftId, uiRef.current.userId);
        const cid = store.get().drafts[draftId].convId;
        const u = uiRef.current;
        if (u.panel?.type === 'draft') upd({ panel: null });
        if (u.route !== 'chat') toast('광고 생성을 시작했어요. 진행 상황을 대화로 알려드릴게요.', 'info', { label: '대화 보기', run: () => A.openConv(cid) });
      },
      requestActivate: (campaignId, runId, msgId, convId) => setModal({ type: 'activate', campaignId, runId, msgId, convId }),
      activate: (campaignId, opts) => { setModal(null); G.activate(campaignId, { ...opts, by: uiRef.current.userId }); toast('광고를 활성화했어요.'); },
      laterActivate: (cid, mid) => G.laterActivate(cid, mid),
      pause: (campaignId) => { setModal(null); G.pause(campaignId); toast('캠페인을 일시중지했어요.'); },
      approveBudget: (cid, mid) => { setModal(null); G.approveBudget(cid, mid, { by: uiRef.current.userId }); },
      rejectApproval: (cid, mid) => G.rejectApproval(cid, mid),
      retrySearch: (cid, mid, text) => G.retrySearch(cid, mid, text),
      retryItem: (runId, itemId, cid) => { setModal(null); G.retryItem(runId, itemId, cid); },
      cancelTask: (taskId) => { setModal(null); G.cancelTask(taskId); toast('업무를 취소했어요.', 'info'); },

      toggleFav: (fid) => { const on = G.toggleFav(fid); toast(on ? '즐겨찾기에 저장했어요.' : '즐겨찾기에서 뺐어요.', 'info'); },
      setDraftField: (draftId, key, value) => { const ch = G.applyDraftPatch(draftId, { [key]: value }, 'panel'); if (ch.length) toast(`${ch[0].label} 변경을 채팅 요약에도 반영했어요.`); },
      revertField: (draftId, key) => { G.applyDraftPatch(draftId, { [key]: clone(store.get().drafts[draftId].original[key]) }, 'revert'); toast('변경 전 값으로 되돌렸어요.', 'info'); },
      saveDraft: (draftId) => { G.saveDraft(draftId); toast('초안을 저장했어요. 프로젝트에서 이어서 볼 수 있어요.'); },
      ensureDraftForCampaign: (cpId) => G.ensureDraftForCampaign(cpId),
      connectPlatform: (pid, opts) => { G.connectPlatform(pid, opts); toast('광고 계정을 연결했어요.'); },
      disconnectPlatform: (pid) => { setModal(null); G.disconnectPlatform(pid); toast('연결을 해제했어요.', 'info'); },
      upgradePerm: (aid) => { setModal(null); G.upgradePerm(aid); toast('광고 생성 및 수정 권한을 부여했어요.'); },
      setSettings: (p) => G.setSettings(p),
      markAllRead: () => G.markAllRead(),
      resetAll: () => { setModal(null); G.resetAll(); upd({ route: 'chat', panel: null, focusMsg: null }); toast('대화와 업무를 비웠어요. 새로 시작해 보세요.', 'info'); },
      loadDemo: () => { setModal(null); G.loadDemo(); upd({ route: 'chat', panel: null, focusMsg: null }); toast('지난 업무 기록이 담긴 예시 대화를 불러왔어요.', 'info'); },
      // 업무 넘기기
      handoff: (opts) => { setModal(null); G.handoff({ ...opts, from: uiRef.current.userId }); toast(`${nameOf(opts.to)}님에게 보냈어요. 결정하면 대화로 알려드릴게요.`); upd({ route: 'chat', panel: null }); },
      addMember: (m) => { const id = G.addMember({ ...m, by: uiRef.current.userId }); toast(`${m.name.trim()}님에게 초대를 보냈어요.`); return id; },
      updateMember: (id, patch) => { G.updateMember(id, patch); toast('권한을 바꿨어요.', 'info'); },
      removeMember: (id) => { const ok = G.removeMember(id); toast(ok ? '팀에서 내보냈어요.' : '진행 중인 요청이 있어 내보낼 수 없어요.', 'info'); },
      cancelHandoff: (hid) => { G.cancelHandoff(hid); toast('요청을 취소했어요.', 'info'); },
      decideHandoff: (hid, decision, note) => {
        setModal(null);
        G.decideHandoff(hid, decision, { note });
        toast({ approve: '승인했어요. 결과는 요청한 분 대화로 이어져요.', changes: '수정 요청을 보냈어요.', decline: '반려 의견을 보냈어요.', accept: '업무를 맡았어요.', return: '업무를 돌려보냈어요.' }[decision], decision === 'decline' || decision === 'return' ? 'info' : 'success');
      },
      // 프로토타입: 팀원 화면으로 바꿔 보기
      switchUser: (uid, msgId) => { setModal(null); setToasts([]); upd({ userId: uid, convId: threadOf(uid), route: 'chat', panel: null, navOpen: false, focusMsg: msgId ? { id: msgId, n: Date.now() } : null }); },
      startOnboarding: () => { G.startOnboarding(); upd({ route: 'chat', panel: null, navOpen: false, focusMsg: null }); },
      restartOnboarding: () => { setModal(null); setToasts([]); G.restartOnboarding(); upd({ userId: 'u1', convId: threadOf('u1'), route: 'chat', panel: null, navOpen: false, diveDemo: false, diveStart: 0, focusMsg: null }); },
      // 설정 > 처음 사용자 화면 · 숙련된 사용자 화면으로 바로 시작
      startAs: (mode) => {
        setModal(null); setToasts([]);
        if (mode === 'pro') G.startAs('pro'); else { G.restartOnboarding(); G.startAs('new'); }
        upd({ userId: 'u1', convId: threadOf('u1'), route: 'chat', panel: null, navOpen: false, diveDemo: false, diveStart: 0, focusMsg: null });
      },
      setWork: (patch) => { G.setWork(patch, uiRef.current.userId); toast(`업무 진행 방식을 바꿨어요 · ${workSummary(prefOf(store.get(), uiRef.current.userId))}`, 'info'); },
    };
    return A;
  }, []);

  // 이 화면이 보고 있는 대화 → 읽음 처리
  useEffect(() => {
    G.setViewer(id, ui.route === 'chat' ? threadOf(ui.userId) : null);
  }, [ui.route, ui.userId]);
  useEffect(() => () => G.setViewer(id, null), []);
  // 업무 완료 · 확인 필요 알림
  useEffect(() => store.on((e) => {
    if (e.type === 'modal') { setModal(e.modal); return; }
    if (e.type !== 'notify') return;
    const n = e.n;
    const u = uiRef.current;
    if ((n.to || 'u1') !== u.userId) return;
    if (u.route === 'chat') return;
    const tid = `n${Math.random().toString(36).slice(2, 8)}`;
    setToasts((t) => [...t.slice(-2), { id: tid, noti: n, action: { label: '확인하기', run: () => (n.msgId ? actions.openConv(n.convId, { msgId: n.msgId }) : n.taskId ? actions.openTask(n.taskId) : actions.openConv(n.convId)) } }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== tid)), n.kind === 'action' ? 8000 : 5500);
  }), []);
  return { ui, actions, modal, toasts, bpRef };
}

// ---------- toasts ----------
const NK = { action: [CircleAlert, 'k-action', '확인 필요'], done: [CircleCheck, 'k-done', '업무 완료'], partial: [TriangleAlert, 'k-partial', '부분 완료'], failed: [CircleX, 'k-failed', '실패'] };
function Toasts() {
  const { toasts, actions } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        if (t.noti) {
          const [I, k, lb] = NK[t.noti.kind] || NK.done;
          return (
            <div className={`ntoast ${k}`} key={t.id}>
              <span className="nt-ic"><I aria-hidden="true" /></span>
              <span className="grow"><span className="nt-k">{lb}</span><b>{t.noti.title}</b><span className="nt-b">{t.noti.body}</span></span>
              <button onClick={() => { t.action.run(); actions.dismissToast(t.id); }}>{t.action.label}</button>
              <button className="nt-x" aria-label="알림 닫기" onClick={() => actions.dismissToast(t.id)}><X aria-hidden="true" /></button>
            </div>
          );
        }
        const I = { success: CircleCheck, warning: TriangleAlert, error: CircleX, info: Info }[t.type] || Info;
        return (
          <div className="toast" key={t.id}>
            <I className={`t-${t.type === 'success' ? 'ok' : t.type === 'warning' ? 'warn' : t.type === 'error' ? 'err' : 'info'}`} aria-hidden="true" />
            <span>{t.text}</span>
            {t.action && <button onClick={() => { t.action.run(); actions.dismissToast(t.id); }}>{t.action.label}</button>}
          </div>
        );
      })}
    </div>
  );
}

// ---------- navigation ----------
const unreadTotal = (s) => s.conversations.filter((c) => c.id === threadOf(s.userId)).reduce((a, c) => a + (c.unread || 0), 0);

function Sidebar() {
  const { state, actions } = useStore();
  const me = memberOf(state.userId);
  const notiN = myNotis(state).filter((n) => !n.read).length;
  const ur = unreadTotal(state);
  return (
    <aside className="sb" aria-label="주 메뉴">
      <div className="sb-top">
        <Logo onClick={() => actions.goChat()} />
        <IconButton icon={PanelLeftClose} label="사이드바 접기" onClick={actions.toggleSidebar} />
      </div>
      <nav className="sb-nav" aria-label="주요 메뉴">
        {NAV.map((n) => (
          <button key={n.id} className="nav-item" aria-current={state.route === n.id ? 'page' : undefined} onClick={() => (n.id === 'chat' ? actions.goChat() : actions.nav(n.id))}>
            <n.icon aria-hidden="true" /><span>{n.label}</span>
            {n.id === 'chat' && ur > 0 && <span className="nbadge">{ur}</span>}
            {n.id === 'projects' && projectsNeedingCheck(state) > 0 && <span className="cnt">확인 필요 {projectsNeedingCheck(state)}</span>}
            {n.id === 'work' && liveJobs(state) > 0 && <span className="cnt is-live">실행 중 {liveJobs(state)}</span>}
          </button>
        ))}
      </nav>
      <div className="sb-scroll">
        <div className="sb-sec">최근 업무</div>
        <div style={{ padding: '0 8px' }}><RecentWorks /></div>
      </div>
      <div className="sb-util" role="group" aria-label="도구">
        <button className="util" aria-current={state.route === 'workspaces' ? 'page' : undefined} onClick={() => actions.nav('workspaces')}><Store aria-hidden="true" />업체 및 제품</button>
        <button className="util" aria-current={state.route === 'accounts' ? 'page' : undefined} onClick={() => actions.nav('accounts')}><Link2 aria-hidden="true" />광고 계정 연동</button>
        <button className="util" aria-current={state.route === 'plugins' ? 'page' : undefined} onClick={() => actions.nav('plugins')}><Puzzle aria-hidden="true" />플러그인<span className="cnt">연결 {plugOn(state)}</span></button>
        <button className="util" aria-current={state.route === 'routine' ? 'page' : undefined} onClick={() => actions.openRoutine({ tab: briefUnread(state) ? 'history' : state.routineTab || 'settings', briefId: null })}><AlarmClock aria-hidden="true" />업무 루틴{briefUnread(state) > 0 ? <span className="cnt is-new">새 브리핑 {briefUnread(state)}</span> : null}</button>
        <button className="util" onClick={() => actions.setModal({ type: 'team' })}><Users aria-hidden="true" />팀원<span className="cnt">{state.members.filter((m) => m.status === 'active').length}명</span></button>
      </div>
      <div className="sb-bottom">
        <Dropdown
          placement="top"
          width={228}
          items={SETTINGS_MENU}
          onSelect={(x) => runSettings(actions, x)}
          renderTrigger={(t) => (
            <button className="profile" onClick={t.toggle} aria-expanded={t.open} aria-haspopup="menu" aria-label={`설정 · ${me.name}`}>
              <span className="avatar" style={{ background: me.color }}>{me.initials}</span>
              <span className="grow" style={{ minWidth: 0 }}><b>{me.name}</b><span className="t-cap c3">{me.role} · {me.team}</span></span>
              <Settings width="16" height="16" className="c3" aria-hidden="true" />
            </button>
          )}
        />
        <div className="powered">KRILL BY <b>ATOMOS</b></div>
      </div>
    </aside>
  );
}

function Rail({ desktop }) {
  const { state, actions } = useStore();
  const notiN = myNotis(state).filter((n) => !n.read).length;
  const ur = unreadTotal(state);
  const item = (key, label, Icon, on, cur, badge) => (
    <Tooltip key={key} text={label} side="right">
      <button className="rail-i" aria-label={badge ? `${label} ${badge}` : label} aria-current={cur ? 'page' : undefined} onClick={on}>
        <Icon aria-hidden="true" />{badge > 0 && <i className="ibadge">{badge}</i>}
      </button>
    </Tooltip>
  );
  return (
    <nav className="rail" aria-label="주 메뉴">
      {desktop ? item('open', '사이드바 펼치기', PanelLeftOpen, actions.toggleSidebar) : <span className="rail-logo"><LogoMark size={26} /></span>}
      {item('chat', '채팅', MessageSquare, () => actions.goChat(), state.route === 'chat', ur)}
      {NAV.slice(1).map((n) => item(n.id, n.label, n.icon, () => actions.nav(n.id), state.route === n.id))}
      <span className="rail-sep" />
      {item('workspaces', '업체 및 제품', Store, () => actions.nav('workspaces'), state.route === 'workspaces')}
      {item('accounts', '광고 계정 연동', Link2, () => actions.nav('accounts'), state.route === 'accounts')}
      {item('plugins', '플러그인', Puzzle, () => actions.nav('plugins'), state.route === 'plugins')}
      {item('routine', '업무 루틴', AlarmClock, () => actions.openRoutine({ tab: briefUnread(state) ? 'history' : 'settings', briefId: null }), state.route === 'routine', briefUnread(state))}
      {item('team', '팀원', Users, () => actions.setModal({ type: 'team' }))}
      <span className="grow" />
      <Dropdown
        placement="top"
        width={228}
        items={SETTINGS_MENU}
        onSelect={(x) => runSettings(actions, x)}
        sheetOnMobile={false}
        renderTrigger={(t) => (
          <Tooltip text="설정" side="right">
            <button className="rail-i" aria-label="설정" aria-haspopup="menu" aria-expanded={t.open} onClick={t.toggle}><Settings aria-hidden="true" /></button>
          </Tooltip>
        )}
      />
      <span className="avatar" title={memberOf(state.userId).name} style={{ background: memberOf(state.userId).color }}>{memberOf(state.userId).initials}</span>
    </nav>
  );
}

function BottomNav() {
  const { state, actions } = useStore();
  const ur = unreadTotal(state);
  return (
    <nav className="bnav" aria-label="하단 메뉴">
      {NAV.filter((n) => n.bnav).map((n) => (
        <button key={n.id} aria-current={state.route === n.id ? 'page' : undefined} onClick={() => (n.id === 'chat' ? actions.goChat() : actions.nav(n.id))}>
          <span className="bi"><n.icon aria-hidden="true" />{n.id === 'chat' && ur > 0 && <i className="ibadge">{ur}</i>}{n.id === 'projects' && projectsNeedingCheck(state) > 0 && <i className="ibadge">{projectsNeedingCheck(state)}</i>}{n.id === 'work' && liveJobs(state) > 0 && <i className="idot" />}</span>
          <span>{n.short || n.label}</span>
        </button>
      ))}
    </nav>
  );
}

// 모바일 메뉴: 화면이 오른쪽으로 밀리며 왼쪽에 전체 메뉴가 나타나요
export function MenuButton() {
  const { state, actions } = useStore();
  return (
    <button type="button" className="mm-btn" aria-label="전체 메뉴 열기" aria-expanded={!!state.navOpen} onClick={() => actions.setNavOpen(true)}>
      <Menu aria-hidden="true" />
    </button>
  );
}

function MobileMenu() {
  const { state, actions } = useStore();
  const open = !!state.navOpen;
  const me = memberOf(state.userId);
  const notiN = myNotis(state).filter((n) => !n.read).length;
  const ur = unreadTotal(state);
  const ref = useRef(null);
  const close = () => actions.setNavOpen(false);
  const go = (fn) => () => { close(); fn(); };
  const [setOpen, setSetOpen] = useState(false);
  useEffect(() => { if (open) ref.current?.querySelector('.mm-i[aria-current="page"], .mm-i')?.focus(); else setSetOpen(false); }, [open]);
  const tools = [
    { id: 'workspaces', label: '업체 및 제품', icon: Store, run: () => actions.nav('workspaces'), cur: state.route === 'workspaces' },
    { id: 'accounts', label: '광고 계정 연동', icon: Link2, run: () => actions.nav('accounts'), cur: state.route === 'accounts' },
    { id: 'plugins', label: '플러그인', icon: Puzzle, run: () => actions.nav('plugins'), cur: state.route === 'plugins', cnt: `연결 ${plugOn(state)}` },
    { id: 'routine', label: '업무 루틴', icon: AlarmClock, run: () => actions.openRoutine({ tab: briefUnread(state) ? 'history' : 'settings', briefId: null }), cur: state.route === 'routine', cnt: briefUnread(state) ? `새 브리핑 ${briefUnread(state)}` : '' },
    { id: 'team', label: '팀원', icon: Users, run: () => actions.setModal({ type: 'team' }), cnt: `${state.members.filter((m) => m.status === 'active').length}명` },
  ];
  return (
    <nav className="mmenu" aria-label="전체 메뉴" ref={ref} aria-hidden={!open} {...(open ? {} : { inert: '' })} onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
      <div className="mm-top">
        <Wordmark size={24} />
        <span className="grow" />
      </div>
      <div className="mm-sec">메뉴</div>
      <div className="mm-list">
        {NAV.map((n) => (
          <button key={n.id} type="button" className="mm-i" aria-current={state.route === n.id ? 'page' : undefined} onClick={go(() => (n.id === 'chat' ? actions.goChat() : actions.nav(n.id)))}>
            <n.icon aria-hidden="true" /><span className="grow">{n.label}</span>
            {n.id === 'chat' && ur > 0 && <span className="nbadge">{ur}</span>}
            {n.id === 'projects' && projectsNeedingCheck(state) > 0 && <span className="mm-cnt">확인 필요 {projectsNeedingCheck(state)}</span>}
            {n.id === 'work' && liveJobs(state) > 0 && <span className="mm-cnt">실행 중 {liveJobs(state)}</span>}
          </button>
        ))}
      </div>
      <p className="mm-hint">KRILL과의 대화는 하나의 채팅으로 이어지고, 맡긴 일은 업무 카드로 나눠서 보여 드려요. 광고 라이브러리는 이 메뉴에서 열 수 있어요.</p>
      <hr className="mm-div" />
      <div className="mm-sec">도구</div>
      <div className="mm-list">
        {tools.map((t) => (
          <button key={t.id} type="button" className="mm-i" aria-current={t.cur ? 'page' : undefined} onClick={go(t.run)}>
            <t.icon aria-hidden="true" /><span className="grow">{t.label}</span>{t.cnt && <span className="mm-cnt">{t.cnt}</span>}
          </button>
        ))}
      </div>
      <hr className="mm-div" />
      <div className="mm-sec">최근 업무</div>
      <div className="mm-tasks"><RecentWorks onPick={close} /></div>
      <span className="grow" />
      <button type="button" className="mm-foot" aria-expanded={setOpen} aria-controls="mm-settings" aria-label={`설정 · ${me.name}`} onClick={() => setSetOpen((v) => !v)}>
        <span className="avatar" style={{ background: me.color }}>{me.initials}</span>
        <span className="grow" style={{ minWidth: 0 }}><b>{me.name}</b><span>{me.role} · {me.team}</span></span>
        <Settings aria-hidden="true" className="mm-gear" />
      </button>
      {setOpen && (
        <div className="mm-links" id="mm-settings" role="group" aria-label="설정">
          {SETTINGS_MENU.map((it) => <button key={it.id} type="button" onClick={go(() => runSettings(actions, it.id))}><it.icon aria-hidden="true" />{it.label}</button>)}
        </div>
      )}
      <div className="powered">KRILL BY <b>ATOMOS</b></div>
    </nav>
  );
}

function MobileBar({ back }) {
  const { state, actions } = useStore();
  const notiN = myNotis(state).filter((n) => !n.read).length;
  return (
    <header className="m-top">
      {back ? <IconButton icon={ChevronLeft} label="뒤로" tip={false} onClick={actions.goList} /> : <MenuButton />}
      <span className="logo-word"><Wordmark size={18} /></span>
      <span className="grow" />
      <button className="ibtn" aria-label={`알림${notiN ? ` ${notiN}개` : ''}`} onClick={() => actions.openPanel({ type: 'notifications' })}><Bell aria-hidden="true" />{notiN > 0 && <i className="ibadge">{notiN}</i>}</button>
    </header>
  );
}

// ---------- panel & modals ----------
function Panel() {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const p = state.panel;
  if (!p) return null;
  let body = null;
  if (p.type === 'draft') body = <DraftPanel draftId={p.draftId} edit={p.edit} />;
  if (p.type === 'run') body = <RunPanel runId={p.runId} />;
  if (p.type === 'creative') body = <CreativePanel creativeId={p.creativeId} tab={p.tab} />;
  if (p.type === 'campaign') body = <CampaignPanel campaignId={p.campaignId} />;
  if (p.type === 'exec') body = <ExecPanel execId={p.execId} />;
  if (p.type === 'notifications') body = <NotificationsPanel />;
  if (p.type === 'agentWork') body = <AgentWorkPanel />;
  if (p.type === 'plugin') body = <PluginPanel pluginId={p.pluginId} />;
  if (p.type === 'workItem') body = <WorkDetailPanel workId={p.workId} />;
  if (p.type === 'works') body = <WorksPanel />;
  return (
    <>
      {bp === 'tablet' && <div className="scrim" onClick={actions.closePanel} aria-hidden="true" />}
      <aside className={`panel ${bp !== 'desktop' ? 'is-overlay' : ''}`} aria-label="상세 패널" key={`${p.type}-${p.draftId || p.runId || p.creativeId || p.campaignId || p.execId || p.convId || p.pluginId || p.workId || ''}`}>{body}</aside>
    </>
  );
}

function SettingsModal() {
  const { state, actions } = useStore();
  const s = state.settings;
  const OUT = [
    { id: 'success', label: '모두 성공', sub: '캠페인 · 광고 세트 · 광고를 모두 생성해요' },
    { id: 'partial', label: '부분 완료', sub: '마지막 광고 소재 등록이 실패해요' },
    { id: 'fail', label: '실패', sub: '캠페인 생성 단계에서 실패해요' },
  ];
  const pr = prefOf(state, state.userId);
  // 금액을 입력하는 동안에는 저장하지 않고, 입력을 멈추면 바로 적용해요
  const [draft, setDraft] = useState(pr);
  const key = (w) => JSON.stringify((({ extraUsed, ...x }) => x)(normWork(w)));
  useEffect(() => {
    if (Object.keys(workErrors(draft)).length || key(draft) === key(pr)) return undefined;
    const t = setTimeout(() => actions.setWork(draft), 700);
    return () => clearTimeout(t);
  }, [draft]);
  return (
    <Modal open onClose={actions.closeModal} title="설정" size="lg" footer={<Button variant="primary" onClick={actions.closeModal}>완료</Button>}>
      <div className="stack-24">
        <section>
          <h3 className="h-card" style={{ marginBottom: 4 }}>업무 진행 방식</h3>
          <p className="c2" style={{ margin: '0 0 12px' }}>에이전트들은 기본적으로 알아서 진행하고, 아래에서 정한 경우에만 확인을 요청해요. 바꾸면 바로 적용돼요.</p>
          <WorkPrefsForm value={draft} onChange={setDraft} primaryCopy />
          <p className="t-cap c3" style={{ margin: '10px 0 0' }}>설정한 조건 밖의 광고비 집행과 추가 결제는 어떤 설정에서도 먼저 여쭤봐요.</p>
          <div className="restart-row">
            <span className="grow"><b>처음부터 다시 설정하기</b><span>처음 사용자 화면으로 돌아가 온보딩부터 다시 보고, 업무 진행 방식을 다시 정해요.</span></span>
            <Button variant="secondary" size="sm" icon={RotateCcw} onClick={() => actions.setModal({ type: 'restartOnb' })}>처음 사용자 화면으로 시작</Button>
          </div>
        </section>
        <section>
          <h3 className="h-card" style={{ marginBottom: 4 }}>플랜 및 사용량</h3>
          <p className="c2" style={{ margin: '0 0 12px' }}>플랜은 에이전트 팀의 업무 처리 능력이고, 크레딧은 에이전트가 쓰는 업무 자원이에요. 광고비는 크레딧과 따로 관리해요.</p>
          <PlanBrief />
        </section>
        <section>
          <h3 className="h-card" style={{ marginBottom: 4 }}>실행 결과 테스트</h3>
          <p className="c2" style={{ margin: '0 0 12px' }}>광고 생성 결과와 오류 상황을 바꿔 여러 상태를 확인할 수 있어요.</p>
          <span className="field-label">광고 생성 실행 결과</span>
          <div className="stack-8" role="radiogroup" aria-label="광고 생성 실행 결과">
            {OUT.map((o) => (
              <label key={o.id} className="opt" style={{ padding: '10px 12px' }}>
                <input type="radio" name={`outcome-${o.id}`} checked={s.outcome === o.id} onChange={() => actions.setSettings({ outcome: o.id })} style={{ accentColor: '#0038FF' }} />
                <span className="o-t"><b>{o.label}</b><span>{o.sub}</span></span>
              </label>
            ))}
          </div>
          <RoutineTests />
          <PerfTests />
          <FlowTests />
          <label className="check" style={{ marginTop: 16 }}><input type="checkbox" checked={s.libraryError} onChange={(e) => actions.setSettings({ libraryError: e.target.checked })} />광고 소재 탐색 · 라이브러리 오류 상태로 보기</label>
        </section>
        <section>
          <h3 className="h-card" style={{ marginBottom: 4 }}>데이터</h3>
          <p className="c2" style={{ margin: '0 0 12px' }}>KRILL과의 대화는 하나로 이어지고, 이 브라우저에 저장돼요.</p>
          <div className="row-wrap">
            <Button variant="secondary" icon={Sparkles} onClick={() => actions.setModal({ type: 'restartOnb' })}>처음 사용자 화면으로 시작</Button>
            <Button variant="secondary" icon={MonitorPlay} onClick={() => actions.setModal({ type: 'startPro' })}>숙련된 사용자 화면으로 시작</Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}


// ---------- 업무 넘기기 · 결정 ----------
function HandoffModal({ target }) {
  const { state, actions } = useStore();
  const me = state.userId;
  const people = state.members.filter((m) => m.id !== me);
  const first = people.find((m) => canAct(state, m.id, target));
  const [to, setTo] = useState(first?.id || null);
  const [adding, setAdding] = useState(false);
  const toM = to && state.members.find((m) => m.id === to);
  const [kind, setKind] = useState('approval');
  const [note, setNote] = useState('');
  const isDraft = target.type === 'draft';
  const title = targetTitle(state, target, kind);
  const LB = { draft: '광고 생성 승인', activate: '광고 활성화 승인', budget: '예산 변경 승인' };
  return (
    <Decision
      onClose={actions.closeModal}
      title="다른 사람에게 넘기기"
      footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" icon={Forward} disabled={!to || !canAct(state, to, target) || adding} onClick={() => actions.handoff({ to, kind, target, note: note.trim() })}>보내기</Button></>}
    >
      <div className="stack-20">
        <section>
          <span className="field-label">누구에게</span>
          <ChoiceList label="받는 사람" numbered={false} selected={to} onPick={(o) => setTo(o.id)} options={people.map((m) => ({ id: m.id, label: m.name, badge: m.role, sub: m.status === 'invited' ? '초대 수락을 기다리고 있어요' : canAct(state, m.id, target) ? '이 광고 계정에서 승인할 수 있어요' : '이 광고 계정은 읽기 권한만 있어 승인할 수 없어요', disabled: m.status !== 'invited' && !canAct(state, m.id, target) }))} />
          {adding ? (
            <div className="tm-add" style={{ marginTop: 12 }}><MemberForm compact onDone={(id) => { setAdding(false); setTo(id); }} onCancel={() => setAdding(false)} /></div>
          ) : (
            <button type="button" className="add-link" onClick={() => setAdding(true)}><UserPlus aria-hidden="true" />새 팀원 추가</button>
          )}
        </section>
        <section>
          <span className="field-label">무엇을</span>
          <ChoiceList label="넘길 범위" numbered={false} selected={kind} onPick={(o) => setKind(o.id)} options={[
            { id: 'approval', label: `${LB[target.type]}만 요청하기`, sub: '업무는 제가 계속 맡고, 결정만 받아요. 승인되면 이 대화에서 이어서 진행해요.' },
            { id: 'task', label: '업무 전체 넘기기', sub: isDraft ? '담당자를 바꿔요. 세팅과 지난 대화 요약을 함께 보내요.' : '승인 요청만 넘길 수 있어요.', disabled: !isDraft },
          ]} />
        </section>
        <section>
          <label className="field-label" htmlFor="ho-note">전달 메모 <span className="c3" style={{ fontWeight: 400 }}>(선택)</span></label>
          <textarea id="ho-note" className="textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 이번 주 신상품 런칭 건이에요. 예산 확인 부탁드려요." />
        </section>
        {toM?.status === 'invited' && <Note tone="warning" icon={Clock}>{toM.name}님이 초대를 수락하면 바로 보낼 수 있어요.</Note>}
        <Note tone="info" icon={Info}>{to ? `KRILL이 ${nameOf(to)}님 대화로 '${title}' ${kind === 'task' ? '업무를 넘겨요' : '결정 요청을 보내요'}. 판단에 필요한 요약과 검토 메모를 함께 정리해 드려요.` : '받을 사람을 골라 주세요.'}</Note>
      </div>
    </Decision>
  );
}

function BriefKv({ h }) {
  const { state } = useStore();
  const { rows } = handoffBrief(state, h);
  return <dl className="kv">{rows.filter(([, v]) => typeof v === 'string').map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd style={{ overflowWrap: 'anywhere' }}>{v}</dd></React.Fragment>)}</dl>;
}
function HoApprove({ id }) {
  const { state, actions } = useStore();
  const h = state.handoffs[id];
  const [ok, setOk] = useState(false);
  if (!h) return null;
  const t = h.target.type;
  const what = { draft: '광고 생성', activate: '광고 활성화', budget: '예산 변경' }[t];
  return (
    <Decision onClose={actions.closeModal} title={`${what}을 승인할까요?`} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" icon={ShieldCheck} disabled={!ok} onClick={() => actions.decideHandoff(id, 'approve')}>승인하기</Button></>}>
      <div className="stack-16">
        <Note tone={t === 'draft' ? 'info' : 'warning'} icon={t === 'draft' ? Info : CircleAlert}>{t === 'draft' ? `승인하면 ${nameOf(h.from)}님 대화에서 광고 생성이 시작돼요. 일시중지 상태로 만들어져 아직 광고비가 나가지 않아요.` : t === 'activate' ? '승인하면 광고가 게재되고 광고비가 집행돼요.' : '승인하면 바로 바뀐 예산이 적용돼요.'}</Note>
        <p className="c2" style={{ margin: 0 }}>{nameOf(h.from)}님 요청 · {h.title}</p>
        <BriefKv h={h} />
        <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} data-autofocus />예산과 일정을 확인했어요.</label>
        <p className="t-cap c3" style={{ margin: 0 }}>승인 기록에는 {nameOf(h.to)}님 이름이 남아요.</p>
      </div>
    </Decision>
  );
}
function HoNote({ id, decision }) {
  const { state, actions } = useStore();
  const h = state.handoffs[id];
  const [note, setNote] = useState('');
  if (!h) return null;
  const C = {
    changes: { title: '수정을 요청할까요?', label: '수정 요청 보내기', need: true, chips: ['일 예산을 조금 줄여 주세요', '일정을 다시 확인해 주세요', '신규 상품 소재로 교체해 주세요', '타깃 연령을 좁혀 주세요'], ph: '어떤 점을 바꾸면 좋을지 적어 주세요', desc: `${nameOf(h.from)}님에게 전달돼요. 세팅은 그대로 남아 있어 고친 뒤 다시 요청할 수 있어요.` },
    decline: { title: '반려할까요?', label: '반려하기', need: false, chips: ['이번 주에는 집행하지 않을게요', '예산 계획과 맞지 않아요'], ph: '반려 이유 (선택)', desc: `${nameOf(h.from)}님에게 반려 의견이 전달돼요. 세팅은 지워지지 않아요.` },
    return: { title: '업무를 돌려보낼까요?', label: '돌려보내기', need: false, chips: ['이번 주는 일정이 꽉 차 있어요', '서연님이 이어서 맡아 주세요'.replace('서연', memberOf(h.from).initials)], ph: '돌려보내는 이유 (선택)', desc: `${nameOf(h.from)}님이 업무를 계속 맡게 돼요.` },
  }[decision];
  return (
    <Decision onClose={actions.closeModal} title={C.title} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant={decision === 'decline' ? 'danger-solid' : 'primary'} disabled={C.need && !note.trim()} onClick={() => actions.decideHandoff(id, decision, note.trim())}>{C.label}</Button></>}>
      <div className="stack-12">
        <p className="c2" style={{ margin: 0 }}>{C.desc}</p>
        <div className="quick" role="group" aria-label="자주 쓰는 의견">{C.chips.map((c) => <button key={c} type="button" className="qchip" onClick={() => setNote(c)}>{c}</button>)}</div>
        <textarea className="textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={C.ph} aria-label={C.ph} data-autofocus />
      </div>
    </Decision>
  );
}
// ---------- 팀원 ----------
const PERM_OPTS = [
  { id: 'write', label: '승인 가능', sub: '광고를 만들고 고치고, 넘겨받은 요청을 승인할 수 있어요' },
  { id: 'read', label: '읽기만', sub: '세팅과 성과를 볼 수 있지만 승인할 수 없어요' },
];
const ROLES = ['팀장', '마케터', '디자이너'];
function MemberForm({ onDone, onCancel, compact }) {
  const { state, actions } = useStore();
  const meM = memberOf(state.userId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('마케터');
  const [perm, setPerm] = useState(meM.perm === 'write' ? 'write' : 'read');
  const [tried, setTried] = useState(false);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const dup = state.members.some((m) => m.email && m.email === email.trim());
  const ok = name.trim().length >= 2 && emailOk && !dup;
  const submit = () => { setTried(true); if (!ok) return; const id = actions.addMember({ name, email, role, perm }); onDone?.(id); };
  return (
    <div className={`mform ${compact ? 'is-compact' : ''}`}>
      <div className="mform-row">
        <label><span className="field-label">이름</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 김하늘" data-autofocus /></label>
        <label><span className="field-label">이메일</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@atomos.co.kr" aria-invalid={tried && (!emailOk || dup)} /></label>
      </div>
      {tried && !ok && <p className="field-err" style={{ margin: 0 }}><CircleAlert aria-hidden="true" />{name.trim().length < 2 ? '이름을 2자 이상 입력해 주세요.' : dup ? '이미 팀에 있는 이메일이에요.' : '이메일 형식을 확인해 주세요.'}</p>}
      <div><span className="field-label">역할</span><Seg label="역할" value={role} onChange={setRole} options={ROLES.map((r) => ({ id: r, label: r }))} /></div>
      <div>
        <span className="field-label">광고 계정 권한</span>
        <ChoiceList label="광고 계정 권한" numbered={false} selected={perm} onPick={(o) => setPerm(o.id)} options={PERM_OPTS.map((o) => (o.id === 'write' && meM.perm !== 'write' ? { ...o, disabled: true, sub: '내 권한보다 높은 권한은 줄 수 없어요' } : o))} />
      </div>
      <p className="t-cap c3" style={{ margin: 0 }}>초대를 수락하기 전까지는 업무를 넘길 수 없어요..</p>
      <div className="mform-f">
        <Button variant="secondary" onClick={onCancel}>취소</Button>
        <Button variant="primary" icon={UserPlus} onClick={submit}>초대 보내기</Button>
      </div>
    </div>
  );
}
function TeamModal({ add: addInit }) {
  const { state, actions } = useStore();
  const [adding, setAdding] = useState(!!addInit);
  const me = state.userId;
  const busy = (id) => Object.values(state.handoffs || {}).some((h) => h.status === 'pending' && (h.to === id || h.from === id));
  return (
    <Modal open onClose={actions.closeModal} title="팀원" size="lg" footer={!adding && <Button variant="primary" onClick={actions.closeModal}>완료</Button>}>
      <div className="stack-16">
        <p className="c2" style={{ margin: 0 }}>업무를 넘길 수 있는 팀원이에요. 광고 계정 권한이 '승인 가능'인 팀원만 넘겨받은 요청을 승인할 수 있어요.</p>
        <ul className="team-l">
          {state.members.map((m) => (
            <li key={m.id} className={`tm ${m.status === 'invited' ? 'is-invited' : ''}`}>
              <span className="ho-av" style={{ background: m.color, width: 36, height: 36 }} aria-hidden="true">{m.initials}</span>
              <div className="tm-m">
                <b>{m.name}<em className="ch-tag is-cur">{m.role}</em>{m.id === me && <em className="tm-me">나</em>}</b>
                <span>{m.status === 'invited' ? `초대 대기 · ${m.email}` : m.email || m.team}</span>
              </div>
              <select className="select tm-perm" value={m.perm} disabled={m.id === me || (m.id !== me && memberOf(me).perm !== 'write')} onChange={(e) => { actions.updateMember(m.id, { perm: e.target.value }); }} aria-label={`${m.name} 광고 계정 권한`}>
                <option value="write">승인 가능</option>
                <option value="read">읽기만</option>
              </select>
              <button type="button" className="proto-link" disabled={m.id === me || m.status === 'invited'} onClick={() => actions.switchUser(m.id)} title="이 팀원의 화면으로 바꿔 봐요"><Eye aria-hidden="true" />{m.id === me ? '보는 중' : '화면 보기'}</button>
              {m.id !== me && m.id !== 'u1' && <IconButton icon={Trash2} label={busy(m.id) ? `${m.name}님과 진행 중인 요청이 있어 내보낼 수 없어요` : `${m.name}님 내보내기`} size="sm" disabled={busy(m.id)} onClick={() => actions.removeMember(m.id)} />}
            </li>
          ))}
        </ul>
        {adding ? (
          <section className="tm-add">
            <h3 className="h-card" style={{ margin: '0 0 12px' }}>팀원 추가</h3>
            <MemberForm onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
          </section>
        ) : (
          <Button variant="secondary" icon={UserPlus} onClick={() => setAdding(true)}>팀원 추가</Button>
        )}
      </div>
    </Modal>
  );
}

function ModalRoot() {
  const { state, actions, modal } = useStore();
  if (!modal) return null;
  const confirm = (title, body, label, onOk, danger) => (
    <Modal open onClose={actions.closeModal} title={title} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant={danger ? 'danger-solid' : 'primary'} onClick={onOk}>{label}</Button></>}>
      <p className="c2" style={{ marginTop: 0 }}>{body}</p>
    </Modal>
  );
  switch (modal.type) {
    case 'approve': return <ApproveModal draftId={modal.draftId} />;
    case 'activate': return <ActivateModal campaignId={modal.campaignId} runId={modal.runId} msgId={modal.msgId} convId={modal.convId} />;
    case 'pickCreative': return <CreativePickerModal {...modal} />;
    case 'pickAttach': return <PickAttach />;
    case 'pickAccount': return <PickAccount />;
    case 'connect': return <EnvConnectModal platformId={modal.platformId} />;
    case 'disconnect': return <DisconnectModal platformId={modal.platformId} />;
    case 'upgrade': return <UpgradeModal accountId={modal.accountId} name={modal.name} />;
    case 'settings': return <SettingsModal />;
    case 'stopProject': return confirm('프로젝트를 중단할까요?', STOP_PROJECT_TEXT(state, modal.projectId), '프로젝트 중단', () => { actions.closeModal(); G.stopProject(modal.projectId, state.userId); actions.toast('프로젝트를 중단했어요. 다른 프로젝트는 계속 진행해요.', 'info'); });
    case 'stopJob': { const j = state.jobs?.[modal.jobId]; return confirm(j?.driven ? '업무를 취소할까요?' : '업무를 중단할까요?', stopJobText(state, modal.jobId), j?.driven ? '업무 취소' : '업무 중단', () => { actions.closeModal(); G.stopJob(modal.jobId, state.userId); actions.toast(`'${j?.title}' 업무를 ${j?.driven ? '취소' : '중단'}했어요.`, 'info'); }, true); }
    case 'restartOnb': return confirm('처음 사용자 화면으로 시작할까요?', '심해 탐험 온보딩부터 다시 시작해요. 지금까지의 대화, 맡긴 업무, KRILL이 만든 캠페인과 실행 내역, 업무 루틴과 브리핑 기록은 사라져요.', '처음 사용자로 시작', () => actions.startAs('new'), true);
    case 'startPro': return confirm('숙련된 사용자 화면으로 시작할까요?', '지난 대화와 진행 중인 프로젝트, Pro 플랜, 업무 루틴과 브리핑 기록이 채워진 상태로 바로 시작해요. 지금까지의 대화와 맡긴 업무는 이 내용으로 바뀌어요.', '숙련된 사용자로 시작', () => actions.startAs('pro'), true);
    case 'reset': return confirm('대화를 처음부터 시작할까요?', 'KRILL과 나눈 대화, 맡긴 업무, KRILL이 만든 캠페인과 실행 내역이 모두 사라져요. 업무 진행 방식 설정은 그대로 남아요.', '처음부터 시작', actions.resetAll, true);
    case 'handoff': return <HandoffModal target={modal.target} />;
    case 'hoApprove': return <HoApprove id={modal.id} />;
    case 'hoChanges': return <HoNote id={modal.id} decision="changes" />;
    case 'hoDecline': return <HoNote id={modal.id} decision="decline" />;
    case 'hoReturn': return <HoNote id={modal.id} decision="return" />;
    case 'persona':
    case 'team': return <TeamModal add={modal.add} />;
    case 'aiName': return <AiNameModal />;
    case 'wsForm': return <WsFormModal wsId={modal.wsId} />;
    case 'pluginConnect': return <PluginConnectModal pluginId={modal.pluginId} wsId={modal.wsId} convId={modal.convId} msgId={modal.msgId} more={modal.more} />;
    case 'pluginDisconnect': return <PluginDisconnectModal connId={modal.connId} />;
    case 'planChange': return <PlanChangeModal planId={modal.planId} convId={modal.convId} />;
    case 'credits': return <CreditChargeModal amount={modal.amount} convId={modal.convId} />;
    case 'payMethod': return <PayMethodModal />;
    case 'receipt': return <ReceiptModal paymentId={modal.paymentId} />;
    case 'cancelSub': return <CancelSubModal />;
    case 'productForm': return <ProductFormModal wsId={modal.wsId} productId={modal.productId} />;
    case 'demo': return confirm('예시 대화를 불러올까요?', '지금 대화와 업무 대신, 지난 업무 기록이 담긴 예시 대화로 바꿔요. 여러 메시지 유형을 한 번에 살펴볼 때 쓰세요.', '불러오기', actions.loadDemo);
    case 'cancelTask': { const t = state.tasks[modal.taskId]; return confirm('업무를 취소할까요?', `'${t?.title}' 업무를 멈추고, 구성 중이던 세팅은 만들지 않아요.`, '업무 취소', () => actions.cancelTask(modal.taskId), true); }
    case 'confirmPause': { const cp = state.campaigns.find((c) => c.id === modal.campaignId); return confirm('캠페인을 일시중지할까요?', `'${cp?.name}' 캠페인의 광고 게재와 광고비 집행이 멈춰요.`, '일시중지', () => actions.pause(cp.id)); }
    case 'confirmBudget': {
      const c = state.conversations.find((x) => x.id === modal.convId);
      const m = c?.messages.find((x) => x.id === modal.msgId);
      const cp = m && state.campaigns.find((x) => x.id === m.campaignId);
      if (!m) return null;
      return (
        <Modal open onClose={actions.closeModal} title="예산을 변경할까요?" footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={() => actions.approveBudget(modal.convId, modal.msgId)}>변경 승인</Button></>}>
          <div className="stack-12">
            <dl className="kv"><dt>캠페인</dt><dd>{cp?.name}</dd><dt>일 예산</dt><dd>{won(m.prev)} → <b>{won(m.next)}</b> ({m.delta})</dd><dt>적용 시점</dt><dd>승인 즉시</dd></dl>
            {cp?.status === 'active' && <Note tone="warning" icon={Info}>활성화된 캠페인이라 승인하면 바로 바뀐 예산으로 광고비가 집행돼요.</Note>}
          </div>
        </Modal>
      );
    }
    default: return null;
  }
}

// ---------- shell ----------
function Shell() {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const r = state.route;
  const rootRef = useRef(null);
  let screen;
  if (r === 'chat') screen = <ChatView />;
  else if (r === 'library') screen = <Library />;
  else if (r === 'work') screen = <WorkMonitor />;
  else if (r === 'projects') screen = <ProjectsPage />;
  else if (r === 'workspaces') screen = <WorkspacesPage />;
  else if (r === 'plugins') screen = <PluginsPage />;
  else if (r === 'billing') screen = <BillingPage />;
  else if (r === 'routine') screen = <RoutinePage />;
  else if (r === 'perf') screen = <PerfPage />;
  else screen = <Accounts />;
  const showBottom = bp === 'mobile' && ['chat', 'projects', 'work', 'library', 'workspaces', 'plugins', 'billing', 'routine', 'perf'].includes(r) && !(r === 'work' && state.workJob);
  const mobileBar = bp === 'mobile' && r !== 'chat';
  return (
    <div className={`ab-app bp-${bp} ${bp === 'mobile' && state.navOpen ? 'menu-open' : ''}`} ref={rootRef} onKeyDown={(e) => { if (e.key === 'Escape' && state.panel && !document.querySelector('.overlay,.sheet,.fullscreen')) actions.closePanel(); }}>
      {bp === 'desktop' && (state.sidebarCollapsed ? <Rail desktop /> : <Sidebar />)}
      {bp === 'tablet' && <Rail />}
      {bp === 'mobile' && <MobileMenu />}
      <main className="main" {...(bp === 'mobile' && state.navOpen ? { inert: '' } : {})}>
        {state.userId !== 'u1' && (
          <div className="persona-bar" role="note">
            <span className="grow ellipsis"><b>{memberOf(state.userId).name}님({memberOf(state.userId).role})</b> 화면을 보고 있어요</span>
            <button type="button" onClick={() => actions.switchUser('u1')}>이서연 화면으로</button>
          </div>
        )}
        {mobileBar && <MobileBar back={['accounts'].includes(r)} />}
        {screen}
        {showBottom && <BottomNav />}
      </main>
      {bp === 'mobile' && state.navOpen && <button type="button" className="mm-shield" aria-label="메뉴 닫기" onClick={() => actions.setNavOpen(false)} />}
      <Panel />
      <ModalRoot />
      <Toasts />
      {!state.prefs.introDone && state.userId === 'u1' && (state.prefs.startMode || state.prefs.onbDone ? <Dive start={state.diveStart || 0} key={`dive-${state.diveStart || 0}`} /> : <StartPicker />)}
      {state.prefs.introDone && state.userId === 'u1' && (!state.prefs.authed || !state.prefs.onbDone) && <OnbGate />}
      {state.diveDemo && state.prefs.introDone && <Dive preview onClose={actions.hideDive} />}
    </div>
  );
}

export function Instance({ id, width, height, user = 'u1' }) {
  const ref = useRef(null);
  const [w, setW] = useState(width || (typeof window !== 'undefined' ? window.innerWidth : 1440));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const bp = bpOf(w);
  const inst = useInstance(id, bpOf(width || w), user);
  const firstUser = useRef(true);
  useEffect(() => { if (firstUser.current) { firstUser.current = false; return; } inst.actions.switchUser(user); }, [user]);
  inst.bpRef.current = bp;
  const ctx = useMemo(() => ({ id, ui: inst.ui, actions: inst.actions, modal: inst.modal, toasts: inst.toasts }), [inst.ui, inst.modal, inst.toasts]);
  return (
    <div className="ab-root" ref={ref} style={height ? { height } : undefined}>
      <BpCtx.Provider value={bp}>
        <InstCtx.Provider value={ctx}>
          <Shell />
        </InstCtx.Provider>
      </BpCtx.Provider>
    </div>
  );
}

// ---------- 개발용 디바이스 프리뷰 (서비스 UI와 분리) ----------
const DEVICES = [
  { id: 'pc', label: 'PC', icon: Monitor, w: 1440, h: 900 },
  { id: 'tab', label: 'Tablet', icon: Tablet, w: 1024, h: 768 },
  { id: 'mob', label: 'Mobile', icon: Smartphone, w: 390, h: 844 },
];
function DevPreview({ onExit }) {
  const [on, setOn] = useState({ pc: true, tab: true, mob: true });
  const [who, setWho] = useState({ pc: 'u1', tab: 'u1', mob: 'u1' });
  const devMembers = useSyncExternalStore(store.subscribe, () => store.get().members);
  const [focus, setFocus] = useState(null);
  const box = useRef(null);
  const [cw, setCw] = useState(1200);
  const [ch, setCh] = useState(700);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => { setCw(box.current.clientWidth); setCh(box.current.clientHeight); });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const list = DEVICES.filter((d) => (focus ? d.id === focus : on[d.id]));
  const gap = 24;
  const avail = cw - 48 - gap * (list.length - 1);
  const sum = list.reduce((a, d) => a + d.w, 0);
  const maxH = Math.max(...list.map((d) => d.h));
  const scale = Math.min(1, avail / sum, (ch - 72) / maxH);
  return (
    <div className="dev">
      <div className="dev-bar">
        <span className="dev-tag">DEV</span>
        <b>디바이스 프리뷰</b>
        <span className="dev-d">세 화면이 같은 대화와 업무 상태를 공유해요. 한 화면에서 보낸 메시지가 다른 화면에도 나타나요.</span>
        <span className="grow" />
        {DEVICES.map((d) => (
          <label key={d.id} className="dev-ck"><input type="checkbox" checked={on[d.id]} onChange={(e) => { setFocus(null); setOn({ ...on, [d.id]: e.target.checked || !Object.values({ ...on, [d.id]: false }).some(Boolean) }); }} /><d.icon aria-hidden="true" />{d.label}</label>
        ))}
        <button className="dev-btn" onClick={() => { setFocus(null); setOn({ pc: true, tab: false, mob: true }); setWho({ pc: 'u1', tab: 'u1', mob: 'u2' }); }}><UserRound aria-hidden="true" />이서연 PC · 박준호 모바일</button>
        {focus && <button className="dev-btn" onClick={() => setFocus(null)}>나란히 보기</button>}
        <button className="dev-btn" onClick={onExit}><X aria-hidden="true" />프리뷰 닫기</button>
      </div>
      <div className="dev-stage" ref={box}>
        {list.map((d) => (
          <div key={d.id} className="dev-frame" style={{ width: d.w * scale }}>
            <div className="dev-lb">
              <d.icon aria-hidden="true" /><b>{d.label}</b>
              <select className="dev-who" value={who[d.id]} onChange={(e) => setWho((x) => ({ ...x, [d.id]: e.target.value }))} aria-label={`${d.label} 화면을 볼 사람`}>
                {devMembers.filter((m) => m.status === 'active').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <span>{d.w}×{d.h} · {Math.round(scale * 100)}%</span>
              <span className="grow" />
              {!focus && list.length > 1 && <button onClick={() => setFocus(d.id)}><Maximize2 aria-hidden="true" />크게 보기</button>}
            </div>
            <div className="dev-screen" style={{ width: d.w * scale, height: d.h * scale }}>
              <div style={{ width: d.w, height: d.h, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
                <Instance id={d.id} width={d.w} height={d.h} user={who[d.id]} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [dev, setDev] = useState(() => { try { return location.hash === '#preview'; } catch (e) { return false; } });
  useEffect(() => {
    const f = () => { try { setDev(location.hash === '#preview'); } catch (e) { /* noop */ } };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  useEffect(() => {
    if (dev) return undefined;
    const vv = window.visualViewport;
    const setH = () => document.documentElement.style.setProperty('--app-h', `${vv ? vv.height : window.innerHeight}px`);
    setH();
    vv?.addEventListener('resize', setH);
    window.addEventListener('resize', setH);
    return () => { vv?.removeEventListener('resize', setH); window.removeEventListener('resize', setH); };
  }, [dev]);
  const toggle = (v) => { setDev(v); try { history.replaceState(null, '', v ? '#preview' : '#'); } catch (e) { /* sandbox */ } };
  if (dev) return <DevPreview onExit={() => toggle(false)} />;
  return (
    <>
      <Instance id="main" />
    </>
  );
}
