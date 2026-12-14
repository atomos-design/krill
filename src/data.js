// KRILL prototype mock data — 모든 데이터는 프로토타입용 예시이며 실제 운영 데이터가 아니에요.

export const USER = { name: '이서연', team: '퍼포먼스 마케팅팀', initials: '서연' };
// 팀원 — 사람마다 KRILL 대화가 따로 있어요. perm: 광고 계정에서 이 사람이 할 수 있는 일
export const TEAM = [
  { id: 'u1', name: '이서연', initials: '서연', role: '마케터', team: '퍼포먼스 마케팅팀', color: '#163591', perm: 'write' },
  { id: 'u2', name: '박준호', initials: '준호', role: '팀장', team: '퍼포먼스 마케팅팀', color: '#0f766e', perm: 'write' },
  { id: 'u3', name: '최지은', initials: '지은', role: '마케터', team: '퍼포먼스 마케팅팀', color: '#7c3aed', perm: 'read' },
];

// 라이브러리 등록일 필터 기준일 (예시 데이터 기준)
export const DATA_TODAY = new Date(2026, 11, 10);

export const PLATFORM_META = {
  meta: { name: 'Meta Ads', short: 'Meta', mark: 'M', color: '#1d4ed8', desc: 'Facebook · Instagram 광고' },
  google: { name: 'Google Ads', short: 'Google', mark: 'G', color: '#0f766e', desc: '검색 · YouTube · 디스플레이 광고' },
  tiktok: { name: 'TikTok Ads', short: 'TikTok', mark: 'T', color: '#171717', desc: 'TikTok 피드 광고' },
  naver: { name: '네이버 검색광고', short: '네이버', mark: 'N', color: '#15803d', desc: '네이버 검색 · 쇼핑검색 광고' },
  kakao: { name: '카카오 광고', short: '카카오', mark: 'K', color: '#8a6d00', desc: '카카오톡 · 다음 디스플레이 광고' },
  atms: { name: 'ATMS 연동 광고 계정', short: 'ATMS', mark: 'A', color: '#163591', desc: 'ATMS에서 관리하는 광고 계정', logo: 'img/plg-atms.svg', logoBg: '#163591' },
};

// 라이브러리 광고 매체 (광고가 노출된 매체)
export const MEDIA_META = {
  Meta: { mark: 'M', color: '#1d4ed8' },
  TikTok: { mark: 'T', color: '#171717' },
  YouTube: { mark: 'Y', color: '#b91c1c' },
  Google: { mark: 'G', color: '#0f766e' },
};

export const PLATFORMS_INIT = [
  {
    id: 'meta', status: 'connected', connectedAt: '2026-10-02T10:20:00', connectedBy: '이서연',
    accounts: [
      { id: 'act_meta_1', name: '루미에르랩 공식몰', extId: 'act_284109377', perm: 'write', brand: '루미에르랩', brandShort: '루미에르랩', currency: 'KRW' },
      { id: 'act_meta_2', name: '그린데이 마켓', extId: 'act_772031854', perm: 'write', brand: '그린데이', brandShort: '그린데이', currency: 'KRW' },
      { id: 'act_meta_3', name: '루미에르랩 리셀러', extId: 'act_551209463', perm: 'read', brand: '루미에르랩', brandShort: '루미에르랩R', currency: 'KRW' },
      { id: 'act_meta_4', name: '디트론 공식몰', extId: 'act_618230945', perm: 'write', brand: '디트론', brandShort: '디트론', currency: 'KRW' },
      { id: 'act_meta_5', name: '정성곳간 공식몰', extId: 'act_903417726', perm: 'write', brand: '정성곳간', brandShort: '정성곳간', currency: 'KRW' },
      { id: 'act_meta_6', name: '정성곳간 선물관', extId: 'act_903417790', perm: 'write', brand: '정성곳간', brandShort: '정성곳간G', currency: 'KRW', conn: 'expired', expiredAt: '2026-12-08T09:00:00' },
    ],
  },
  {
    id: 'google', status: 'connected', connectedAt: '2026-10-15T14:05:00', connectedBy: '박준호',
    accounts: [{ id: 'act_g_1', name: '루미에르랩', extId: '812-440-1937', perm: 'read', brand: '루미에르랩', brandShort: '루미에르랩', currency: 'KRW' }],
  },
  { id: 'tiktok', status: 'disconnected', accounts: [] },
  { id: 'naver', status: 'disconnected', accounts: [] },
  { id: 'kakao', status: 'disconnected', accounts: [] },
  { id: 'atms', status: 'disconnected', accounts: [] },
];
// 처음 사용하는 사용자: 광고 계정이 하나도 연결되지 않은 상태로 시작해요
export const PLATFORMS_EMPTY = () => PLATFORMS_INIT.map((p) => ({ id: p.id, status: 'disconnected', accounts: [] }));

// 연결 시뮬레이션 시 발견되는 예시 계정
export const DISCOVERABLE = {
  tiktok: [
    { id: 'act_tt_1', name: '루미에르랩 TikTok', extId: '7290418823401', brand: '루미에르랩', brandShort: '루미에르랩' },
    { id: 'act_tt_2', name: '그린데이 TikTok', extId: '7290418829950', brand: '그린데이', brandShort: '그린데이' },
  ],
  naver: [{ id: 'act_nv_1', name: '루미에르랩 검색광고', extId: '2410587', brand: '루미에르랩', brandShort: '루미에르랩' }],
  meta: [{ id: 'act_meta_9', name: '루미에르랩 해외몰', extId: 'act_390551287', brand: '루미에르랩', brandShort: '루미에르랩G' }],
  google: [{ id: 'act_g_9', name: '그린데이', extId: '519-207-3381', brand: '그린데이', brandShort: '그린데이' }],
};

// 광고 매체 인증 뒤 접근할 수 있는 비즈니스 · 광고 계정 (연결 과정에서 보여 줘요)
// st: 운영 상태 · api: 매체가 승인한 권한 (write: 광고 관리 · read: 조회만)
const U = (a, biz, extra = {}) => ({ id: a.id, name: a.name, extId: a.extId, brand: a.brand, brandShort: a.brandShort, biz, api: a.perm || 'write', st: a.conn === 'expired' ? 'expired' : 'active', currency: 'KRW', tz: 'Asia/Seoul (GMT+9)', ...extra });
const META0 = PLATFORMS_INIT[0].accounts;
export const ACCOUNT_UNIVERSE = {
  meta: [
    U(META0[0], '루미에르랩 비즈니스'), U(META0[2], '루미에르랩 비즈니스'), U(DISCOVERABLE.meta[0], '루미에르랩 비즈니스', { st: 'disabled' }),
    U(META0[1], '그린데이 비즈니스'), U(META0[3], '디트론 비즈니스'), U(META0[4], '정성곳간 비즈니스'), U(META0[5], '정성곳간 비즈니스'),
  ],
  google: [U(PLATFORMS_INIT[1].accounts[0], '루미에르랩 MCC'), U(DISCOVERABLE.google[0], '그린데이 MCC', { api: 'write' })],
  tiktok: DISCOVERABLE.tiktok.map((a) => U(a, `${a.brand} 비즈니스 센터`)),
  naver: DISCOVERABLE.naver.map((a) => U(a, '루미에르랩 검색광고 관리자')),
  kakao: [],
  // ATMS에서 관리하는 계정은 실제로는 Meta 계정이라 Meta로 이미 연결했으면 다시 연결하지 않아요
  atms: [U(META0[0], 'ATMS · 아토모스 운영', { via: 'meta' }), U(META0[1], 'ATMS · 아토모스 운영', { via: 'meta' }), U(META0[3], 'ATMS · 아토모스 운영', { via: 'meta' })],
};
export const PLATFORM_JOBS = {
  meta: '성과 분석 · 광고 세팅 · 집행', google: '검색 · 유튜브 성과 분석 · 광고 세팅', tiktok: '숏폼 광고 성과 분석 · 세팅', naver: '검색 광고 성과 분석',
  kakao: '디스플레이 광고 성과 분석', atms: '위닝 소재 · 통합 성과 분석',
};

export const CATEGORIES = ['뷰티', '식품', '패션', '건강기능식품', '리빙', '반려동물'];
export const FORMATS = ['영상', '이미지', '카루셀'];
export const MEDIA = ['Meta', 'TikTok', 'YouTube', 'Google'];

export const CREATIVES = [
  {
    id: 'o1', source: 'own', accountId: 'act_meta_1', brand: '루미에르랩', title: '비타C 세럼 · 피부결 비포애프터',
    platform: 'Meta', category: '뷰티', format: '영상', ratio: '9:16', duration: 24, registeredAt: '2026-11-03', activeDays: 37, variants: 4,
    scene: 'serum', palette: { bg: '#f4e7dc', bg2: '#ead3c2', obj: '#fff8f0', accent: '#d9822b', ink: '#3b2516' }, hook: ['3일 만에', '달라진 피부결'],
    landingUrl: 'https://lumierelab.example.com/vita-serum', primaryText: '하루 두 방울로 맑아지는 피부 톤. 비타C 15% 세럼으로 겨울철 칙칙함을 관리해 보세요.', cta: '구매하기',
    perf: { period: '최근 30일', spend: 2840000, impressions: 412300, ctr: 2.4, purchases: 318, roas: 412, cpa: 8931 },
    analysis: {
      summary: '사용 3일 차 피부결 클로즈업으로 시작해 성분(비타C 15%)과 사용법을 빠르게 보여주는 구성이에요. 첫 장면에서 결과를 먼저 제시해 스크롤을 멈추게 해요.',
      appeals: [
        { t: '빠른 체감 효과', d: '"3일 만에"라는 짧은 기간을 전면에 내세워 효과 체감을 강조해요.' },
        { t: '성분 신뢰', d: '비타C 함량을 수치로 제시해 근거를 보여줘요.' },
        { t: '간편한 루틴', d: '"하루 두 방울"로 사용 부담을 낮춰요.' },
      ],
      structure: [
        { s: 0, e: 3, t: '결과 먼저 제시', d: '피부결 클로즈업과 "3일 만에" 자막' },
        { s: 3, e: 9, t: '문제 공감', d: '겨울철 칙칙한 피부 고민 장면' },
        { s: 9, e: 18, t: '제품 · 성분 소개', d: '세럼 텍스처와 비타C 15% 수치 강조' },
        { s: 18, e: 24, t: '혜택과 행동 유도', d: '첫 구매 할인 안내와 구매 버튼' },
      ],
      hooks: ['첫 1초 피부결 클로즈업', '자막 "3일 만에"로 기간 제시'],
      cta: { text: '구매하기', d: '마지막 3초에 첫 구매 할인과 함께 노출돼요.' },
      tone: '밝고 깨끗한 톤, 내레이션 없이 자막 중심',
    },
  },
  {
    id: 'o2', source: 'own', accountId: 'act_meta_1', brand: '루미에르랩', title: '딥 모이스처 크림 · 겨울 보습',
    platform: 'Meta', category: '뷰티', format: '이미지', ratio: '1:1', registeredAt: '2026-11-18', activeDays: 22, variants: 2,
    scene: 'cream', palette: { bg: '#e3ecf7', bg2: '#cfdcee', obj: '#ffffff', accent: '#3d6fb6', ink: '#1b2c46' }, hook: ['건조한 겨울,', '하루 종일 촉촉하게'],
    landingUrl: 'https://lumierelab.example.com/deep-cream', primaryText: '건조한 겨울, 아침에 바르면 저녁까지 촉촉하게. 딥 모이스처 크림을 만나보세요.', cta: '구매하기',
    perf: { period: '최근 30일', spend: 1320000, impressions: 268900, ctr: 1.7, purchases: 141, roas: 356, cpa: 9362 },
    analysis: {
      summary: '제품 단독 컷과 계절 키워드("건조한 겨울")를 조합한 단일 이미지예요. 메시지가 하나로 명확하지만 사용 장면은 없어요.',
      appeals: [
        { t: '계절 고민 해결', d: '겨울 건조함이라는 시기성 높은 고민을 짚어요.' },
        { t: '지속력', d: '"하루 종일"로 보습 지속 시간을 강조해요.' },
        { t: '깔끔한 제품 인상', d: '여백이 많은 구도로 제품에 시선을 모아요.' },
      ],
      structure: [{ s: 0, e: 0, t: '단일 이미지', d: '상단 헤드카피, 중앙 제품, 하단 브랜드명' }],
      hooks: ['계절 키워드로 시작하는 헤드카피'],
      cta: { text: '구매하기', d: '이미지 내 CTA는 없고 광고 버튼에 의존해요.' },
      tone: '차분한 블루 톤, 정돈된 제품 컷',
    },
  },
  {
    id: 'o3', source: 'own', accountId: 'act_meta_1', brand: '루미에르랩', title: '세럼 3종 비교 카루셀',
    platform: 'Meta', category: '뷰티', format: '카루셀', ratio: '4:5', slides: 5, registeredAt: '2026-12-01', activeDays: 9, variants: 3,
    scene: 'trio', palette: { bg: '#f1efe9', bg2: '#e2ddd1', obj: '#ffffff', accent: '#8c6d3f', ink: '#2e2418' }, hook: ['내 피부에 맞는', '세럼 찾기'],
    landingUrl: 'https://lumierelab.example.com/serum-set', primaryText: '비타C, 시카, 히알루론. 피부 고민별로 고르는 루미에르랩 세럼 3종.', cta: '더 알아보기',
    perf: { period: '최근 9일', spend: 410000, impressions: 75200, ctr: 2.1, purchases: 38, roas: 298, cpa: 10789 },
    analysis: {
      summary: '피부 고민별로 세럼을 한 장씩 소개하는 비교형 카루셀이에요. 첫 장에서 질문을 던지고 마지막 장에서 세트 구성을 안내해요.',
      appeals: [
        { t: '선택 도움', d: '고민별 추천으로 고르는 부담을 줄여요.' },
        { t: '라인업 인지', d: '3종을 한 번에 보여줘 브랜드 라인업을 알려요.' },
        { t: '세트 혜택', d: '마지막 장에서 세트 구매 혜택을 제시해요.' },
      ],
      structure: [
        { s: 1, e: 1, t: '1장 · 질문형 헤드카피', d: '"내 피부에 맞는 세럼 찾기"' },
        { s: 2, e: 4, t: '2~4장 · 고민별 제품', d: '칙칙함, 붉은기, 건조함별 세럼 소개' },
        { s: 5, e: 5, t: '5장 · 세트 구성', d: '3종 세트 가격과 혜택' },
      ],
      hooks: ['질문형 첫 장', '넘겨보게 만드는 번호 표시'],
      cta: { text: '더 알아보기', d: '구매보다 탐색을 유도하는 버튼이에요.' },
      tone: '베이지 톤, 정보형 레이아웃',
    },
  },
  {
    id: 'o4', source: 'own', accountId: 'act_meta_2', brand: '그린데이', title: '오트 그래놀라 · 아침 루틴',
    platform: 'Meta', category: '식품', format: '영상', ratio: '9:16', duration: 18, registeredAt: '2026-11-25', activeDays: 15, variants: 2,
    scene: 'food', palette: { bg: '#f6ecd5', bg2: '#ecdcb6', obj: '#fffdf6', accent: '#b5651d', ink: '#3a2a12' }, hook: ['아침 5분,', '든든한 한 그릇'],
    landingUrl: 'https://greenday.example.com/granola', primaryText: '바쁜 아침 5분이면 충분해요. 통곡물 오트 그래놀라로 든든하게 시작하세요.', cta: '구매하기',
    perf: { period: '최근 15일', spend: 690000, impressions: 132400, ctr: 1.9, purchases: 86, roas: 274, cpa: 8023 },
    analysis: {
      summary: '아침 준비 장면을 빠른 컷으로 보여주고 그래놀라 한 그릇이 완성되는 과정을 담았어요. 시간 절약 메시지가 중심이에요.',
      appeals: [
        { t: '시간 절약', d: '"아침 5분"으로 준비 시간을 구체적으로 제시해요.' },
        { t: '포만감', d: '"든든한"으로 끼니 대용 가능성을 전달해요.' },
        { t: '원재료', d: '통곡물과 견과류 클로즈업으로 품질을 보여줘요.' },
      ],
      structure: [
        { s: 0, e: 3, t: '바쁜 아침 장면', d: '알람과 시계 컷' },
        { s: 3, e: 11, t: '한 그릇 완성', d: '그래놀라와 우유를 붓는 과정' },
        { s: 11, e: 18, t: '제품과 혜택', d: '패키지와 정기배송 할인' },
      ],
      hooks: ['알람 소리와 함께 시작하는 첫 장면'],
      cta: { text: '구매하기', d: '정기배송 할인 문구와 함께 노출돼요.' },
      tone: '따뜻한 아침 햇살 톤',
    },
  },
  {
    id: 'e1', source: 'external', brand: '노바스킨', title: '시카 앰플 · 붉은기 진정',
    platform: 'TikTok', category: '뷰티', format: '영상', ratio: '9:16', duration: 31, registeredAt: '2026-10-14', activeDays: 57, variants: 6,
    scene: 'serum', palette: { bg: '#e2f0e6', bg2: '#c9e3d1', obj: '#ffffff', accent: '#2f8f5b', ink: '#13321f' }, hook: ['붉은기 고민,', '이렇게 진정시켜요'],
    analysis: {
      summary: '실사용자 시점의 셀프 촬영 형식으로, 세안 후 앰플을 바르는 과정을 보여줘요. 크리에이터가 직접 말하는 후기형 구성이에요.',
      appeals: [
        { t: '고민 공감', d: '붉은기라는 구체적 피부 고민을 첫 문장에서 짚어요.' },
        { t: '사용 과정 시연', d: '실제 바르는 장면으로 텍스처와 흡수감을 보여줘요.' },
        { t: '후기형 신뢰', d: '광고보다 리뷰처럼 보이는 연출을 써요.' },
      ],
      structure: [
        { s: 0, e: 3, t: '고민 제시', d: '얼굴 클로즈업과 "붉은기 고민" 자막' },
        { s: 3, e: 15, t: '루틴 시연', d: '세안부터 앰플 도포까지' },
        { s: 15, e: 26, t: '사용 소감', d: '크리에이터 내레이션' },
        { s: 26, e: 31, t: '제품 정보', d: '제품 컷과 할인 정보' },
      ],
      hooks: ['얼굴 클로즈업으로 시작', '질문형 내레이션'],
      cta: { text: '지금 구매하기', d: '마지막 5초에 할인 정보와 함께 나와요.' },
      tone: '자연광, 셀프 촬영 느낌',
    },
  },
  {
    id: 'e2', source: 'external', brand: '데일리핏', title: '멀티비타민 · 하루 한 알',
    platform: 'Meta', category: '건강기능식품', format: '이미지', ratio: '4:5', registeredAt: '2026-11-28', activeDays: 12, variants: 3,
    scene: 'supplement', palette: { bg: '#fff1d6', bg2: '#ffe2a8', obj: '#ffffff', accent: '#e07b00', ink: '#3d2600' }, hook: ['하루 한 알로', '챙기는 13가지'],
    analysis: {
      summary: '제품 병과 캡슐을 크게 배치하고 영양소 개수를 숫자로 강조한 정보형 이미지예요.',
      appeals: [
        { t: '간편함', d: '"하루 한 알"로 섭취 부담을 낮춰요.' },
        { t: '구성의 풍부함', d: '영양소 13가지를 숫자로 제시해요.' },
        { t: '선명한 색감', d: '오렌지 톤으로 활력 이미지를 연결해요.' },
      ],
      structure: [{ s: 0, e: 0, t: '단일 이미지', d: '헤드카피, 제품, 영양소 아이콘 배열' }],
      hooks: ['큰 숫자 "13가지"'],
      cta: { text: '자세히 보기', d: '광고 버튼만 사용해요.' },
      tone: '밝은 오렌지 톤, 정보 중심',
    },
  },
  {
    id: 'e3', source: 'external', brand: '무드앤코', title: '니트 가디건 · 출근룩',
    platform: 'Meta', category: '패션', format: '카루셀', ratio: '1:1', slides: 6, registeredAt: '2026-11-20', activeDays: 20, variants: 5,
    scene: 'fashion', palette: { bg: '#ece4f2', bg2: '#d9cbe6', obj: '#8c6fa8', accent: '#5d3f7a', ink: '#2a1a3a' }, hook: ['겨울 출근룩', '한 벌로 끝'],
    analysis: {
      summary: '같은 가디건으로 만든 6가지 코디를 한 장씩 보여주는 활용도 중심 카루셀이에요.',
      appeals: [
        { t: '활용도', d: '한 벌로 여러 코디가 가능하다는 점을 보여줘요.' },
        { t: '상황 제시', d: '출근이라는 구체적 착용 상황을 정해줘요.' },
        { t: '컬러 선택지', d: '마지막 장에서 컬러 6종을 보여줘요.' },
      ],
      structure: [
        { s: 1, e: 1, t: '1장 · 헤드카피', d: '"겨울 출근룩 한 벌로 끝"' },
        { s: 2, e: 5, t: '2~5장 · 요일별 코디', d: '월~목 코디 제안' },
        { s: 6, e: 6, t: '6장 · 컬러 구성', d: '6가지 컬러 칩' },
      ],
      hooks: ['요일별 코디로 넘겨보기 유도'],
      cta: { text: '쇼핑하기', d: '마지막 장 이후 버튼으로 연결돼요.' },
      tone: '라벤더 톤, 룩북 스타일',
    },
  },
  {
    id: 'e4', source: 'external', brand: '펫띵', title: '동결건조 간식 · 편식 강아지',
    platform: 'TikTok', category: '반려동물', format: '영상', ratio: '9:16', duration: 15, registeredAt: '2026-12-06', activeDays: 4, variants: 2,
    scene: 'pet', palette: { bg: '#fde8e0', bg2: '#f8cfc0', obj: '#ffffff', accent: '#d4552b', ink: '#3d1608' }, hook: ['편식하던 우리 집', '강아지가 달라졌어요'],
    analysis: {
      summary: '강아지가 간식에 반응하는 순간을 짧게 담은 15초 영상이에요. 보호자 내레이션으로 변화 이야기를 전해요.',
      appeals: [
        { t: '정서적 공감', d: '편식하는 반려견을 둔 보호자의 고민을 짚어요.' },
        { t: '반응 장면', d: '강아지가 간식을 먹는 장면을 중심에 둬요.' },
        { t: '원재료', d: '동결건조 원물 클로즈업으로 품질을 보여줘요.' },
      ],
      structure: [
        { s: 0, e: 3, t: '고민 제시', d: '밥그릇을 외면하는 강아지' },
        { s: 3, e: 10, t: '반응 장면', d: '간식에 달려오는 모습' },
        { s: 10, e: 15, t: '제품 정보', d: '패키지와 원재료' },
      ],
      hooks: ['밥그릇을 외면하는 첫 장면'],
      cta: { text: '자세히 보기', d: '마지막 장면에 노출돼요.' },
      tone: '따뜻한 홈 비디오 톤',
    },
  },
  {
    id: 'e5', source: 'external', brand: '코지룸', title: '무드 디퓨저 · 퇴근 후 휴식',
    platform: 'YouTube', category: '리빙', format: '영상', ratio: '16:9', duration: 45, registeredAt: '2026-09-30', activeDays: 71, variants: 2, reruns: 3,
    scene: 'living', palette: { bg: '#e6e2da', bg2: '#d3ccbf', obj: '#f7f4ee', accent: '#6b5b45', ink: '#2b241b' }, hook: ['퇴근 후', '10분의 휴식'],
    analysis: {
      summary: '퇴근 후 집에 돌아온 순간부터 디퓨저를 켜고 쉬는 장면까지 이어지는 무드형 영상이에요. 제품 설명보다 분위기를 전달해요.',
      appeals: [
        { t: '휴식 경험', d: '제품 기능보다 쉬는 시간의 감정을 강조해요.' },
        { t: '공간 연출', d: '조명과 소품으로 집 분위기를 보여줘요.' },
        { t: '향 표현', d: '자막으로 향의 노트를 설명해요.' },
      ],
      structure: [
        { s: 0, e: 8, t: '귀가 장면', d: '현관과 어두운 거실' },
        { s: 8, e: 25, t: '휴식 연출', d: '디퓨저와 조명, 독서' },
        { s: 25, e: 45, t: '제품 소개', d: '향 노트와 구성' },
      ],
      hooks: ['도입부 문 여는 소리'],
      cta: { text: '자세히 보기', d: '영상 종료 화면에 노출돼요.' },
      tone: '어둡고 따뜻한 조명, 느린 템포',
    },
  },
  {
    id: 'e6', source: 'external', brand: '스텝업', title: '데일리 러닝화 · 출퇴근',
    platform: 'Meta', category: '패션', format: '영상', ratio: '4:5', duration: 20, registeredAt: '2026-11-10', activeDays: 30, variants: 4,
    scene: 'shoes', palette: { bg: '#e4ecef', bg2: '#cad8de', obj: '#ffffff', accent: '#e4572e', ink: '#14252b' }, hook: ['발이 편한', '출퇴근 러닝화'],
    analysis: {
      summary: '출근길 계단과 지하철 환승 장면에서 신발을 클로즈업해 쿠션감을 보여주는 일상형 영상이에요.',
      appeals: [
        { t: '착용감', d: '쿠션을 누르는 클로즈업으로 편안함을 표현해요.' },
        { t: '일상 활용', d: '운동이 아닌 출퇴근 상황을 제시해요.' },
        { t: '무게', d: '한 손으로 드는 장면으로 가벼움을 보여줘요.' },
      ],
      structure: [
        { s: 0, e: 4, t: '출근길', d: '계단을 오르는 발 클로즈업' },
        { s: 4, e: 14, t: '기능 시연', d: '쿠션 누르기, 무게 비교' },
        { s: 14, e: 20, t: '컬러와 혜택', d: '컬러 4종과 무료 교환' },
      ],
      hooks: ['계단 오르는 발 클로즈업'],
      cta: { text: '구매하기', d: '마지막 장면에 무료 교환과 함께 나와요.' },
      tone: '도시 일상, 빠른 컷 전환',
    },
  },
  {
    id: 'e7', source: 'external', brand: '바른한끼', title: '저당 도시락 · 출시 이벤트',
    platform: 'Meta', category: '식품', format: '이미지', ratio: '1:1', registeredAt: '2026-12-08', activeDays: 2, variants: 1,
    scene: 'food', palette: { bg: '#e5f1df', bg2: '#cfe4c4', obj: '#ffffff', accent: '#4b8b2b', ink: '#1c3010' }, hook: ['당은 줄이고', '맛은 그대로'],
    analysis: {
      summary: '도시락 한 상을 위에서 내려다본 구도로 담고, 대비형 카피로 저당 특징을 전달해요.',
      appeals: [
        { t: '건강한 선택', d: '저당이라는 기능적 가치를 앞세워요.' },
        { t: '맛 보장', d: '"맛은 그대로"로 건강식에 대한 우려를 줄여요.' },
        { t: '출시 혜택', d: '출시 기념 할인 배지를 붙였어요.' },
      ],
      structure: [{ s: 0, e: 0, t: '단일 이미지', d: '탑뷰 도시락과 대비형 헤드카피' }],
      hooks: ['대비형 카피 "줄이고 / 그대로"'],
      cta: { text: '구매하기', d: '광고 버튼만 사용해요.' },
      tone: '산뜻한 그린 톤',
    },
  },
  {
    id: 'e8', source: 'external', brand: '포레스트티', title: '유자 캐모마일 · 숙면 티',
    platform: 'Google', category: '식품', format: '이미지', ratio: '1:1', registeredAt: '2026-11-22', activeDays: 18, variants: 2,
    scene: 'tea', palette: { bg: '#fdf0c9', bg2: '#f8df94', obj: '#ffffff', accent: '#c98a00', ink: '#3a2a00' }, hook: ['잠들기 전', '따뜻한 한 잔'],
    analysis: {
      summary: '찻잔과 유자 슬라이스를 배치한 디스플레이 배너형 이미지예요. 시간대(잠들기 전)를 제시해 사용 상황을 떠올리게 해요.',
      appeals: [
        { t: '사용 시점 제시', d: '"잠들기 전"으로 마시는 상황을 정해줘요.' },
        { t: '따뜻한 감성', d: '김이 오르는 찻잔으로 온기를 표현해요.' },
        { t: '원료', d: '유자와 캐모마일을 함께 보여줘요.' },
      ],
      structure: [{ s: 0, e: 0, t: '단일 이미지', d: '찻잔, 유자, 헤드카피' }],
      hooks: ['시간대 키워드로 시작하는 카피'],
      cta: { text: '자세히 보기', d: '배너 클릭으로 연결돼요.' },
      tone: '노란 톤, 차분한 구도',
    },
  },
  {
    id: 'e9', source: 'external', brand: '클린랩', title: '욕실 세정제 · 1분 물때 제거',
    platform: 'TikTok', category: '리빙', format: '영상', ratio: '9:16', duration: 22, registeredAt: '2026-11-05', activeDays: 35, variants: 5,
    scene: 'cleaning', palette: { bg: '#dff1f7', bg2: '#bfe2ee', obj: '#ffffff', accent: '#0b7fa8', ink: '#08303f' }, hook: ['뿌리고 1분,', '물때가 사라져요'],
    analysis: {
      summary: '물때가 낀 욕실 타일에 세정제를 뿌리고 닦아내는 과정을 한 화면 분할로 보여주는 시연형 영상이에요.',
      appeals: [
        { t: '즉각적인 변화', d: '닦기 전후를 한 화면에 보여줘요.' },
        { t: '시간 절약', d: '"1분"으로 소요 시간을 구체적으로 제시해요.' },
        { t: '손쉬운 사용', d: '뿌리고 닦기만 하면 되는 과정을 보여줘요.' },
      ],
      structure: [
        { s: 0, e: 3, t: '문제 장면', d: '물때 낀 타일 클로즈업' },
        { s: 3, e: 15, t: '시연', d: '분사, 1분 대기, 닦기' },
        { s: 15, e: 22, t: '제품 정보', d: '용량과 묶음 할인' },
      ],
      hooks: ['물때 클로즈업과 "1분" 자막'],
      cta: { text: '구매하기', d: '묶음 할인 문구와 함께 나와요.' },
      tone: '밝은 화이트 톤, 시연 중심',
    },
  },
  {
    id: 'e10', source: 'external', brand: '비비드', title: '롱래스팅 쿠션 · 마스크 테스트',
    platform: 'Meta', category: '뷰티', format: '영상', ratio: '9:16', duration: 27, registeredAt: '2026-11-15', activeDays: 25, variants: 7, reruns: 2,
    scene: 'makeup', palette: { bg: '#f8e1e4', bg2: '#f0c4ca', obj: '#ffffff', accent: '#c2425a', ink: '#3d0f18' }, hook: ['마스크에도', '묻어나지 않는'],
    analysis: {
      summary: '쿠션을 바른 뒤 마스크를 썼다 벗는 테스트 장면이 중심인 증명형 영상이에요. 변형 소재가 많아 메시지를 여러 버전으로 실험하는 것으로 보여요.',
      appeals: [
        { t: '지속력 증명', d: '마스크 테스트로 묻어남이 적다는 점을 보여줘요.' },
        { t: '상황 공감', d: '마스크를 쓰는 일상을 짚어요.' },
        { t: '커버력', d: '반쪽 비교 화면으로 커버 전후를 보여줘요.' },
      ],
      structure: [
        { s: 0, e: 4, t: '테스트 예고', d: '"마스크에도" 자막과 마스크 컷' },
        { s: 4, e: 18, t: '테스트 진행', d: '바르기, 마스크 착용, 벗기' },
        { s: 18, e: 27, t: '결과와 제품', d: '마스크 안쪽 비교와 컬러 구성' },
      ],
      hooks: ['테스트를 예고하는 첫 장면'],
      cta: { text: '구매하기', d: '컬러 선택 안내와 함께 나와요.' },
      tone: '핑크 톤, 테스트 리포트 형식',
    },
  },
  {
    id: 'e11', source: 'external', brand: '핏업', title: '프로틴 쉐이크 · 운동 후 30분',
    platform: 'YouTube', category: '건강기능식품', format: '영상', ratio: '9:16', duration: 19, registeredAt: '2026-12-03', activeDays: 7, variants: 2,
    scene: 'shaker', palette: { bg: '#e3e7f6', bg2: '#c9d1ee', obj: '#ffffff', accent: '#3949ab', ink: '#151c40' }, hook: ['운동 후 30분', '단백질 25g'],
    analysis: {
      summary: '헬스장에서 운동을 마친 뒤 쉐이크를 만드는 과정을 보여주는 짧은 영상이에요. 단백질 함량을 큰 숫자로 강조해요.',
      appeals: [
        { t: '섭취 타이밍', d: '"운동 후 30분"으로 먹는 시점을 정해줘요.' },
        { t: '함량', d: '단백질 25g을 숫자로 제시해요.' },
        { t: '맛', d: '초코 맛 클로즈업으로 맛을 강조해요.' },
      ],
      structure: [
        { s: 0, e: 4, t: '운동 마무리', d: '덤벨 내려놓는 장면' },
        { s: 4, e: 12, t: '쉐이크 제조', d: '분말, 물, 흔들기' },
        { s: 12, e: 19, t: '함량과 제품', d: '영양 정보와 패키지' },
      ],
      hooks: ['덤벨 내려놓는 소리'],
      cta: { text: '자세히 보기', d: '마지막 장면에 나와요.' },
      tone: '인디고 톤, 리듬감 있는 편집',
    },
  },
  {
    id: 'e12', source: 'external', brand: '하루새벽', title: '숙면 베개 · 4단계 높이',
    platform: 'Meta', category: '리빙', format: '카루셀', ratio: '4:5', slides: 4, registeredAt: '2026-10-28', activeDays: 43, variants: 2, reruns: 4,
    scene: 'pillow', palette: { bg: '#e8e6f3', bg2: '#d2cfe8', obj: '#ffffff', accent: '#4f46a5', ink: '#1d1940' }, hook: ['내 목에 맞게', '높이를 조절해요'],
    analysis: {
      summary: '베개 높이 조절 단계를 한 장씩 설명하는 기능형 카루셀이에요. 수면 자세별 추천 높이를 제시해요.',
      appeals: [
        { t: '맞춤 조절', d: '4단계 높이 조절을 핵심으로 내세워요.' },
        { t: '수면 자세별 추천', d: '옆으로, 바로 누운 자세별 높이를 안내해요.' },
        { t: '체험 보장', d: '마지막 장에서 체험 기간을 안내해요.' },
      ],
      structure: [
        { s: 1, e: 1, t: '1장 · 헤드카피', d: '"내 목에 맞게"' },
        { s: 2, e: 3, t: '2~3장 · 높이 조절 방법', d: '층 분리 구조와 자세별 추천' },
        { s: 4, e: 4, t: '4장 · 체험 안내', d: '체험 기간과 반품 정책' },
      ],
      hooks: ['단계 번호로 넘겨보기 유도'],
      cta: { text: '더 알아보기', d: '탐색 유도형 버튼이에요.' },
      tone: '퍼플 톤, 설명형',
    },
  },
];

export const OBJECTIVES = [
  { id: 'sales', label: '판매 · 구매 전환' },
  { id: 'traffic', label: '트래픽' },
  { id: 'awareness', label: '인지도' },
  { id: 'leads', label: '잠재 고객' },
  { id: 'engagement', label: '참여' },
];
export const OPTIMIZATIONS = ['구매', '장바구니 담기', '결제 시작', '랜딩페이지 조회', '링크 클릭', '도달'];
export const REGIONS = ['대한민국 전체', '서울', '수도권 (서울 · 경기 · 인천)', '부산 · 경남', '대구 · 경북', '광주 · 전라'];
export const PLACEMENTS = [
  { id: 'auto', label: 'Advantage+ 게재 위치 (자동)' },
  { id: 'feed', label: '수동 · Facebook · Instagram 피드' },
  { id: 'reels', label: '수동 · Instagram 릴스 · 스토리' },
  { id: 'feed_reels', label: '수동 · 피드 + 릴스 · 스토리' },
];
export const CTAS = [
  { id: 'shop_now', label: '구매하기' },
  { id: 'learn_more', label: '더 알아보기' },
  { id: 'sign_up', label: '가입하기' },
  { id: 'get_offer', label: '혜택 받기' },
];
export const GENDERS = [
  { id: 'all', label: '전체' },
  { id: 'female', label: '여성' },
  { id: 'male', label: '남성' },
];

export const CAMPAIGNS_INIT = [
  {
    id: 'cp1', productId: null, name: '겨울 수분크림 리타겟팅', platform: 'meta', accountId: 'act_meta_1', objective: 'sales', dailyBudget: 80000, status: 'active',
    createdAt: '2026-11-12T17:40:00', updatedAt: '2026-12-08T10:05:00', source: 'aglow', startDate: '2026-11-13', endDate: null,
    adsets: [{ name: '장바구니 이탈_30일_전국', age: [25, 44], gender: 'female', region: '대한민국 전체' }],
    ads: [{ name: '수분크림_1x1_01', creativeId: 'o2', status: 'active' }, { name: '비타세럼_9x16_01', creativeId: 'o1', status: 'active' }],
    execIds: ['ex6', 'ex2'], convId: null,
  },
  {
    id: 'cp2', productId: 'np4', name: '비타 세럼 신규 고객 확보', platform: 'meta', accountId: 'act_meta_1', objective: 'sales', dailyBudget: 120000, status: 'paused',
    createdAt: '2026-11-28T14:23:00', updatedAt: '2026-12-02T09:12:00', source: 'aglow', startDate: '2026-11-29', endDate: '2026-12-31',
    adsets: [{ name: 'F25-44_전국_자동 게재', age: [25, 44], gender: 'female', region: '대한민국 전체' }],
    ads: [{ name: '비타세럼_9x16_01', creativeId: 'o1', status: 'paused' }, { name: '세럼3종_카루셀_01', creativeId: 'o3', status: 'paused' }],
    execIds: ['ex1'], convId: 'c1',
  },
  {
    id: 'cp3', productId: 'np5', name: '그래놀라 연말 기획전', platform: 'meta', accountId: 'act_meta_2', objective: 'traffic', dailyBudget: 50000, status: 'draft',
    createdAt: '2026-12-05T16:12:00', updatedAt: '2026-12-09T11:30:00', source: 'aglow', startDate: '2026-12-15', endDate: '2026-12-28',
    adsets: [{ name: 'A25-54_전국_자동 게재', age: [25, 54], gender: 'all', region: '대한민국 전체' }],
    ads: [{ name: '그래놀라_9x16_01', creativeId: 'o4', status: 'draft' }],
    execIds: ['ex4'], convId: null,
  },
  {
    id: 'cp4', productId: 'np4', name: '블랙프라이데이 세럼 번들', platform: 'meta', accountId: 'act_meta_1', objective: 'sales', dailyBudget: 200000, status: 'failed',
    createdAt: '2026-11-20T09:41:00', updatedAt: '2026-11-20T09:42:00', source: 'aglow', startDate: '2026-11-21', endDate: '2026-11-30',
    adsets: [{ name: 'F20-49_전국_자동 게재', age: [20, 49], gender: 'female', region: '대한민국 전체' }],
    ads: [{ name: '세럼번들_4x5_01', creativeId: 'o3', status: 'failed' }],
    execIds: ['ex3'], convId: null,
  },
  {
    id: 'cp5', productId: null, name: '브랜드 키워드 검색', platform: 'google', accountId: 'act_g_1', objective: 'traffic', dailyBudget: 30000, status: 'active',
    createdAt: '2026-09-02T11:00:00', updatedAt: '2026-11-30T15:20:00', source: 'synced', startDate: '2026-09-03', endDate: null,
    adsets: [{ name: '브랜드 키워드 그룹', age: [18, 65], gender: 'all', region: '대한민국 전체' }],
    ads: [{ name: '반응형 검색 광고 01', creativeId: null, status: 'active' }],
    execIds: [], convId: null,
  },
  {
    id: 'cp6', productId: 'np5', name: '연말 감사 세일 리마케팅', platform: 'meta', accountId: 'act_meta_2', objective: 'sales', dailyBudget: 70000, status: 'pending',
    createdAt: '2026-12-09T17:45:00', updatedAt: '2026-12-09T17:46:00', source: 'aglow', startDate: '2026-12-12', endDate: '2026-12-31',
    adsets: [{ name: '장바구니 이탈_30일_전국', age: [25, 54], gender: 'all', region: '대한민국 전체' }],
    ads: [{ name: '연말세일_그래놀라_01', creativeId: 'o4', status: 'draft' }],
    execIds: ['ex7'], convId: 'c3', draftId: 'd_seed',
  },
];

export const EXECUTIONS_INIT = [
  {
    id: 'ex7', title: '연말 감사 세일 리마케팅 세팅', type: '광고 세팅', requester: '이서연', accountId: 'act_meta_2',
    at: '2026-12-09T17:46:00', status: 'waiting', campaignId: 'cp6', convId: 'c3',
    changes: [{ k: '캠페인', b: '—', a: '생성 예정 (일시중지)' }, { k: '광고 세트', b: '—', a: '1개 생성 예정' }, { k: '광고', b: '—', a: '1개 생성 예정' }],
    approval: null, approvalNote: '사용자 승인 대기 중',
    log: [
      { at: '2026-12-09T17:45:10', s: 'done', t: '요청 내용 확인 · 구매 전환 · 일 예산 70,000원' },
      { at: '2026-12-09T17:45:22', s: 'done', t: '광고 계정 확인 · 그린데이 마켓 (광고 생성·수정 권한)' },
      { at: '2026-12-09T17:45:41', s: 'done', t: '캠페인 구성 완료 · 캠페인 1 · 광고 세트 1 · 광고 1' },
      { at: '2026-12-09T17:46:00', s: 'wait', t: '실행 전 사용자 확인 대기' },
    ],
  },
  {
    id: 'ex2', title: '겨울 수분크림 리타겟팅 일 예산 변경', type: '예산 변경', requester: '이서연', accountId: 'act_meta_1',
    at: '2026-12-08T10:05:00', status: 'done', campaignId: 'cp1', convId: null,
    changes: [{ k: '일 예산', b: '60,000원', a: '80,000원' }],
    approval: { by: '이서연', at: '2026-12-08T10:04:40', method: '채팅 내 변경 승인' },
    log: [
      { at: '2026-12-08T10:04:12', s: 'done', t: '변경 요청 확인 · 일 예산 60,000원 → 80,000원' },
      { at: '2026-12-08T10:04:40', s: 'done', t: '사용자 승인' },
      { at: '2026-12-08T10:05:00', s: 'done', t: 'Meta 캠페인 예산 변경 완료' },
    ],
  },
  {
    id: 'ex4', title: '그래놀라 기획전 캠페인 복제', type: '캠페인 복제', requester: '이서연', accountId: 'act_meta_2',
    at: '2026-12-05T16:12:00', status: 'partial', campaignId: 'cp3', convId: null,
    changes: [{ k: '캠페인', b: '그래놀라 가을 기획전', a: '그래놀라 연말 기획전 (초안)' }, { k: '광고 세트', b: '1개', a: '1개 복제' }, { k: '광고', b: '2개', a: '1개 복제 · 1개 실패' }],
    approval: { by: '이서연', at: '2026-12-05T16:11:30', method: '실행 전 확인 모달' },
    log: [
      { at: '2026-12-05T16:11:30', s: 'done', t: '사용자 승인' },
      { at: '2026-12-05T16:11:44', s: 'done', t: '캠페인 복제 완료' },
      { at: '2026-12-05T16:11:52', s: 'done', t: '광고 세트 복제 완료' },
      { at: '2026-12-05T16:12:00', s: 'err', t: '광고 1개 복제 실패 · 원본 소재가 삭제되어 불러올 수 없어요' },
    ],
  },
  {
    id: 'ex5', title: '경쟁사 스킨케어 소재 분석', type: '소재 분석', requester: '이서연', accountId: null,
    at: '2026-12-04T11:31:00', status: 'done', campaignId: null, convId: 'c2',
    changes: [], approval: null, approvalNote: '승인 불필요 · 조회 업무',
    log: [
      { at: '2026-12-04T11:30:20', s: 'done', t: '광고 라이브러리 탐색 · 뷰티 카테고리 5개 소재' },
      { at: '2026-12-04T11:31:00', s: 'done', t: '소재 3개 분석 완료' },
    ],
  },
  {
    id: 'ex1', title: '비타 세럼 신규 고객 확보 캠페인 세팅', type: '광고 세팅', requester: '이서연', accountId: 'act_meta_1',
    at: '2026-11-28T14:23:00', status: 'done', campaignId: 'cp2', convId: 'c1',
    changes: [{ k: '캠페인', b: '—', a: '1개 생성 (일시중지)' }, { k: '광고 세트', b: '—', a: '1개 생성' }, { k: '광고', b: '—', a: '2개 생성' }],
    approval: { by: '이서연', at: '2026-11-28T14:21:48', method: '실행 전 확인 모달' },
    log: [
      { at: '2026-11-28T14:21:48', s: 'done', t: '사용자 승인' },
      { at: '2026-11-28T14:22:10', s: 'done', t: '캠페인 생성 완료 · 일시중지' },
      { at: '2026-11-28T14:22:31', s: 'done', t: '광고 세트 생성 완료' },
      { at: '2026-11-28T14:23:00', s: 'done', t: '광고 2개 생성 완료' },
    ],
  },
  {
    id: 'ex3', title: '블랙프라이데이 세럼 번들 세팅', type: '광고 세팅', requester: '박준호', accountId: 'act_meta_1',
    at: '2026-11-20T09:42:00', status: 'failed', campaignId: 'cp4', convId: null,
    changes: [{ k: '캠페인', b: '—', a: '생성 실패' }],
    approval: { by: '박준호', at: '2026-11-20T09:41:20', method: '실행 전 확인 모달' },
    log: [
      { at: '2026-11-20T09:41:20', s: 'done', t: '사용자 승인' },
      { at: '2026-11-20T09:42:00', s: 'err', t: '캠페인 생성 실패 · 광고 계정의 결제 수단을 확인할 수 없어요' },
    ],
  },
  {
    id: 'ex6', title: '겨울 수분크림 리타겟팅 광고 활성화', type: '광고 활성화', requester: '이서연', accountId: 'act_meta_1',
    at: '2026-11-12T18:00:00', status: 'done', campaignId: 'cp1', convId: null,
    changes: [{ k: '집행 상태', b: '일시중지', a: '활성화' }],
    approval: { by: '이서연', at: '2026-11-12T17:59:41', method: '광고 활성화 확인 모달' },
    log: [
      { at: '2026-11-12T17:59:41', s: 'done', t: '사용자 활성화 승인' },
      { at: '2026-11-12T18:00:00', s: 'done', t: '캠페인 · 광고 2개 활성화 완료' },
    ],
  },
];

export const SEED_DRAFT = {
  id: 'd_seed', convId: 'c3', platform: 'meta', kind: 'setup', status: 'pending', campaignId: 'cp6', runId: null, execId: 'ex7', taskId: 't3', createdAt: '2026-12-09T17:46:00', baseLabel: 'KRILL 제안',
  product: '오트 그래놀라',
  fields: {
    name: '연말 감사 세일 리마케팅', objective: 'sales', accountId: 'act_meta_2', budgetType: 'daily', budget: 70000,
    adsetName: '장바구니 이탈_30일_전국', age: [25, 54], gender: 'all', region: '대한민국 전체', placements: 'auto',
    startDate: '2026-12-12', endDate: '2026-12-31', optimization: '구매',
    adName: '연말세일_그래놀라', creatives: ['o4'], primaryText: '올해의 마지막 감사 세일, 그래놀라 전 품목 최대 30% 할인.',
    landingUrl: 'https://greenday.example.com/event/thanks', cta: 'shop_now',
  },
  changeLog: [],
};
SEED_DRAFT.original = JSON.parse(JSON.stringify(SEED_DRAFT.fields));

// 업무(Task) — 대화 안에서 독립적으로 진행되는 Mock 업무
export const TASKS_INIT = {
  t3: {
    id: 't3', convId: 'c3', kind: 'setup', title: '연말 감사 세일 리마케팅 세팅', status: 'awaiting_approval', activity: '사용자 확인 대기',
    createdAt: '2026-12-09T17:45:10', updatedAt: '2026-12-09T17:46:00', draftId: 'd_seed',
    steps: [
      { label: '광고 계정 확인', status: 'done', detail: '그린데이 마켓 · 광고 생성·수정 권한', at: '2026-12-09T17:45:22' },
      { label: '기존 광고 소재 탐색', status: 'done', detail: '자사 소재 1개', at: '2026-12-09T17:45:34' },
      { label: '광고 캠페인 구성', status: 'done', detail: '캠페인 1 · 광고 세트 1 · 광고 1', at: '2026-12-09T17:45:58' },
    ],
  },
  t2: {
    id: 't2', convId: 'c2', kind: 'search', title: '스킨케어 광고 소재 탐색', status: 'done', activity: '업무 완료',
    createdAt: '2026-12-04T11:30:20', updatedAt: '2026-12-04T11:31:00',
    steps: [
      { label: '광고 라이브러리 탐색', status: 'done', detail: '뷰티 카테고리 5개 소재', at: '2026-12-04T11:30:40' },
      { label: '공개 신호 기준 정렬', status: 'done', detail: '게재 기간 · 변형 소재 수', at: '2026-12-04T11:31:00' },
    ],
  },
  t1: {
    id: 't1', convId: 'c1', kind: 'execute', title: '비타 세럼 신규 고객 확보 생성', status: 'done', activity: '업무 완료',
    createdAt: '2026-11-28T14:21:48', updatedAt: '2026-11-28T14:23:00',
    steps: [
      { label: '캠페인 생성', status: 'done', detail: '일시중지 상태', at: '2026-11-28T14:22:10' },
      { label: '광고 세트 생성', status: 'done', detail: 'F25-44_전국_자동 게재', at: '2026-11-28T14:22:31' },
      { label: '광고 소재 등록', status: 'done', detail: '광고 2개', at: '2026-11-28T14:23:00' },
    ],
  },
};

const ab = (id, at, type, extra = {}) => ({ id, from: 'abloo', at, type, ...extra });
const me = (id, at, text, extra = {}) => ({ id, from: 'user', at, type: 'text', text, ...extra });

export const CONVERSATIONS_INIT = [
  {
    id: 'c3', title: '연말 감사 세일 리마케팅', createdAt: '2026-12-09T17:44:00', updatedAt: '2026-12-09T17:46:05', unread: 1,
    ctx: { lastCreativeIds: ['o4'], lastDraftId: 'd_seed', lastCampaignId: 'cp6' },
    messages: [
      ab('c3m0', '2026-12-09T17:44:00', 'text', { text: '좋은 저녁이에요. 오늘은 어떤 일을 함께할까요?' }),
      me('c3m1', '2026-12-09T17:44:40', '그린데이 마켓으로 연말 감사 세일 리마케팅 캠페인 세팅해 줘. 일 예산 7만 원, 12월 12일부터 31일까지.'),
      ab('c3m2', '2026-12-09T17:45:05', 'text', { text: '좋아요. 연결된 광고 계정과 기존 소재를 확인해 볼게요.' }),
      ab('c3m3', '2026-12-09T17:45:10', 'task', { taskId: 't3' }),
      ab('c3m4', '2026-12-09T17:46:00', 'text', { text: '요청하신 조건으로 광고를 구성했어요. 광고를 생성하기 전에 예산과 일정을 확인해 주세요.' }),
      ab('c3m5', '2026-12-09T17:46:05', 'setup', { draftId: 'd_seed' }),
    ],
  },
  {
    id: 'c2', title: '경쟁사 스킨케어 소재 분석', createdAt: '2026-12-04T11:29:00', updatedAt: '2026-12-04T11:31:30', unread: 0,
    ctx: { lastCreativeIds: ['e1', 'e10', 'o1'] },
    messages: [
      ab('c2m0', '2026-12-04T11:29:00', 'text', { text: '좋은 아침이에요. 오늘은 어떤 일을 함께할까요?' }),
      me('c2m1', '2026-12-04T11:30:10', '요즘 스킨케어 광고 중에 오래 집행된 소재 찾아 줘'),
      ab('c2m2', '2026-12-04T11:30:20', 'task', { taskId: 't2' }),
      ab('c2m3', '2026-12-04T11:31:00', 'creatives', { ids: ['e1', 'e10', 'o1'], note: '게재 기간이 길고 변형 소재가 많은 순서예요.' }),
      ab('c2m4', '2026-12-04T11:31:30', 'text', { text: '세 소재 모두 첫 3초 안에 피부 클로즈업이나 테스트 장면으로 결과를 먼저 보여줘요. 외부 광고는 실제 성과를 확인할 수 없어서 공개된 게재 기간과 변형 수로만 골랐어요.' }),
    ],
  },
  {
    id: 'c1', title: '비타 세럼 신규 고객 캠페인', createdAt: '2026-11-28T14:15:00', updatedAt: '2026-11-28T14:23:10', unread: 0,
    ctx: { lastCreativeIds: ['o1', 'o3'], lastCampaignId: 'cp2' },
    messages: [
      ab('c1m0', '2026-11-28T14:15:00', 'text', { text: '좋은 오후예요. 오늘은 어떤 일을 함께할까요?' }),
      me('c1m1', '2026-11-28T14:16:00', '비타 세럼으로 신규 고객 대상 구매 전환 캠페인 세팅해 줘. 일 예산 12만 원, 25~44세 여성.'),
      ab('c1m2', '2026-11-28T14:19:30', 'text', { text: '요청하신 조건으로 광고를 구성했어요. 광고를 생성하기 전에 예산과 일정을 확인해 주세요.' }),
      { id: 'c1m3', from: 'system', at: '2026-11-28T14:21:48', type: 'system', text: '이서연님이 광고 생성을 승인했어요' },
      ab('c1m4', '2026-11-28T14:21:50', 'task', { taskId: 't1' }),
      ab('c1m5', '2026-11-28T14:23:10', 'text', { text: '업무가 완료됐어요. 캠페인은 일시중지 상태로 만들었고, 활성화는 따로 승인해 주시면 진행할게요.' }),
      ab('c1m6', '2026-11-28T14:23:12', 'execRef', { execId: 'ex1' }),
    ],
  },
];

