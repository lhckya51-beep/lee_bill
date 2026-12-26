import {
  Category,
  Department,
  Expense,
  MonthlyHistoryPoint,
  Profile,
} from '../types/expense';

export const DEMO_SAMPLE_RECEIPT_IMAGE =
  '/src/assets/images/starbucks_receipt_sample_1798272712743.jpg';

export const DEMO_DEPARTMENTS: Department[] = [
  { id: 'dept-sales', name: '영업팀', monthly_budget: 6_000_000 },
  { id: 'dept-dev', name: '개발팀', monthly_budget: 6_000_000 },
  { id: 'dept-mgmt', name: '경영지원팀', monthly_budget: 5_000_000 },
  { id: 'dept-design', name: '디자인팀', monthly_budget: 3_000_000 },
];

export const DEMO_CATEGORIES: Category[] = [
  { id: 'cat-meal', name: '식대', color_hex: '#2563EB', sort_order: 1 },
  { id: 'cat-transit', name: '교통비', color_hex: '#60A5FA', sort_order: 2 },
  { id: 'cat-supply', name: '소모품', color_hex: '#16A34A', sort_order: 3 },
  { id: 'cat-entertain', name: '접대비', color_hex: '#D9480F', sort_order: 4 },
  { id: 'cat-etc', name: '기타', color_hex: '#64748B', sort_order: 5 },
];

export const DEMO_ADMIN_PROFILE: Profile = {
  id: 'user-kim',
  email: 'seoyeon.kim@smartexpence.co.kr',
  name: '김서연',
  department_id: 'dept-mgmt',
  role: 'admin',
  department: DEMO_DEPARTMENTS[2],
};

export const DEMO_EMPLOYEE_PROFILE: Profile = {
  id: 'user-park',
  email: 'jihoon.park@smartexpence.co.kr',
  name: '박지훈',
  department_id: 'dept-sales',
  role: 'employee',
  department: DEMO_DEPARTMENTS[0],
};

export const DEMO_HISTORICAL_MONTHLY: MonthlyHistoryPoint[] = [
  { monthKey: '2026-07', label: '7월', amount: 13_200_000, budget: 20_000_000 },
  { monthKey: '2026-08', label: '8월', amount: 15_400_000, budget: 20_000_000 },
  { monthKey: '2026-09', label: '9월', amount: 12_800_000, budget: 20_000_000 },
  { monthKey: '2026-10', label: '10월', amount: 16_500_000, budget: 20_000_000 },
  { monthKey: '2026-11', label: '11월', amount: 15_800_000, budget: 20_000_000 },
  { monthKey: '2026-12', label: '12월', amount: 14_820_000, budget: 20_000_000 },
];

const DEPT_MAP = new Map(DEMO_DEPARTMENTS.map((d) => [d.id, d]));
const CAT_MAP = new Map(DEMO_CATEGORIES.map((c) => [c.id, c]));

function makeExpense(params: {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  department_id: string;
  category_id: string;
  spent_at: string;
  merchant_name: string;
  business_number: string;
  total_amount: number;
  memo: string;
  status: Expense['status'];
  reject_reason?: string | null;
  ai_confidence?: number | null;
  receipt_file_name?: string | null;
  receipt_file_size?: number | null;
  demo_receipt_url?: string;
}): Expense {
  const supply = Math.round(params.total_amount / 1.1);
  const vat = params.total_amount - supply;
  const dept = DEPT_MAP.get(params.department_id);
  const cat = CAT_MAP.get(params.category_id);
  return {
    id: params.id,
    user_id: params.user_id,
    user_name: params.user_name,
    user_email: params.user_email,
    department_id: params.department_id,
    department_name: dept?.name || '경영지원팀',
    category_id: params.category_id,
    category_name: cat?.name || '기타',
    category_color: cat?.color_hex || '#64748B',
    spent_at: params.spent_at,
    merchant_name: params.merchant_name,
    business_number: params.business_number,
    supply_amount: supply,
    vat_amount: vat,
    total_amount: params.total_amount,
    receipt_path: null,
    receipt_file_name:
      params.receipt_file_name ?? `receipt_${params.spent_at.slice(0, 10).replace(/-/g, '')}.jpg`,
    receipt_file_size: params.receipt_file_size ?? 1_240_000,
    memo: params.memo,
    status: params.status,
    reject_reason: params.reject_reason ?? null,
    ai_confidence: params.ai_confidence ?? 96,
    reviewed_by:
      params.status === 'approved' || params.status === 'rejected'
        ? 'user-kim'
        : null,
    reviewer_name:
      params.status === 'approved' || params.status === 'rejected'
        ? '김서연'
        : undefined,
    reviewed_at:
      params.status === 'approved' || params.status === 'rejected'
        ? `${params.spent_at.slice(0, 10)} 17:30`
        : null,
    created_at: params.spent_at,
    updated_at: params.spent_at,
    demo_receipt_url: params.demo_receipt_url ?? DEMO_SAMPLE_RECEIPT_IMAGE,
  };
}

/**
 * December 2026 Demo Dataset (42 records)
 * Approved + Pending totals by department:
 *  - 영업팀 (budget 6,000,000): 5,520,000 (92% -> 예산 초과 주의!)
 *  - 개발팀 (budget 6,000,000): 4,380,000 (73%)
 *  - 경영지원팀 (budget 5,000,000): 3,270,000 (65%)
 *  - 디자인팀 (budget 3,000,000): 1,650,000 (55%)
 *  Total (approved + pending) = 14,820,000 (74.1% of 20,000,000)
 * Status counts: pending=8, approved=30, rejected=3, draft=1 (Total=42)
 */
export const DEMO_EXPENSES: Expense[] = [
  // Featured rows matching Screen 2 & Screen 3 TOP 4
  makeExpense({
    id: 'exp-1001',
    user_id: 'user-kim',
    user_name: '김서연',
    user_email: 'seoyeon.kim@smartexpence.co.kr',
    department_id: 'dept-mgmt',
    category_id: 'cat-meal',
    spent_at: '2026-12-26 11:42',
    merchant_name: '스타벅스 강남역점',
    business_number: '201-81-21515',
    total_amount: 18_500,
    memo: '신규 프로젝트 킥오프 회의 다과',
    status: 'pending',
    ai_confidence: 96,
    receipt_file_name: 'receipt_20261226_starbucks.jpg',
    receipt_file_size: 1_468_006,
  }),
  makeExpense({
    id: 'exp-1002',
    user_id: 'user-park',
    user_name: '박지훈',
    user_email: 'jihoon.park@smartexpence.co.kr',
    department_id: 'dept-sales',
    category_id: 'cat-entertain',
    spent_at: '2026-12-25 19:20',
    merchant_name: '청담본가 역삼점',
    business_number: '211-88-40219',
    total_amount: 485_000,
    memo: '핵심 고객사 연말 재계약 미팅 식사',
    status: 'pending',
    ai_confidence: 94,
    receipt_file_name: 'receipt_20261225_cheongdam.jpg',
    receipt_file_size: 1_820_400,
  }),
  makeExpense({
    id: 'exp-1003',
    user_id: 'user-lee',
    user_name: '이민수',
    user_email: 'minsu.lee@smartexpence.co.kr',
    department_id: 'dept-dev',
    category_id: 'cat-supply',
    spent_at: '2026-12-24 14:15',
    merchant_name: '교보문고 광화문점',
    business_number: '102-81-11670',
    total_amount: 76_000,
    memo: '클라우드 아키텍처 기술 도서 구입',
    status: 'approved',
    ai_confidence: 98,
    receipt_file_name: 'receipt_20261224_kyobo.jpg',
    receipt_file_size: 980_210,
  }),
  makeExpense({
    id: 'exp-1004',
    user_id: 'user-choi',
    user_name: '최유진',
    user_email: 'yujin.choi@smartexpence.co.kr',
    department_id: 'dept-design',
    category_id: 'cat-transit',
    spent_at: '2026-12-23 22:48',
    merchant_name: '카카오T 택시',
    business_number: '120-88-00767',
    total_amount: 34_200,
    memo: '야근 후 귀가 택시비 (영수증 확인)',
    status: 'rejected',
    reject_reason: '심야 귀가 택시비 지원 시간(23:00 이후) 미충족으로 반려합니다.',
    ai_confidence: 95,
    receipt_file_name: 'receipt_20261223_kakaot.png',
    receipt_file_size: 642_100,
  }),
  makeExpense({
    id: 'exp-1005',
    user_id: 'user-jung',
    user_name: '정현우',
    user_email: 'hyunwoo.jung@smartexpence.co.kr',
    department_id: 'dept-dev',
    category_id: 'cat-meal',
    spent_at: '2026-12-22 18:55',
    merchant_name: '배달의민족 법인결제',
    business_number: '120-87-65763',
    total_amount: 42_000,
    memo: '배포 작업 석식 주문 (참석자 기재 필요)',
    status: 'draft',
    ai_confidence: 91,
    receipt_file_name: 'receipt_20261222_baemin.jpg',
    receipt_file_size: 810_500,
  }),
  makeExpense({
    id: 'exp-1006',
    user_id: 'user-park',
    user_name: '박지훈',
    user_email: 'jihoon.park@smartexpence.co.kr',
    department_id: 'dept-sales',
    category_id: 'cat-transit',
    spent_at: '2026-12-20 08:15',
    merchant_name: '코레일 (서울-부산 KTX)',
    business_number: '314-82-10024',
    total_amount: 119_600,
    memo: '부산 지사 영업 미팅 왕복 승차권',
    status: 'approved',
    ai_confidence: 99,
    receipt_file_name: 'receipt_20261220_korail.pdf',
    receipt_file_size: 420_000,
  }),
  makeExpense({
    id: 'exp-1007',
    user_id: 'user-lee',
    user_name: '이민수',
    user_email: 'minsu.lee@smartexpence.co.kr',
    department_id: 'dept-dev',
    category_id: 'cat-supply',
    spent_at: '2026-12-21 15:30',
    merchant_name: '애플스토어 가로수길',
    business_number: '120-81-84429',
    total_amount: 249_000,
    memo: '테스트용 액세서리 및 충전 어댑터 구매',
    status: 'pending',
    ai_confidence: 93,
    receipt_file_name: 'receipt_20261221_apple.jpg',
    receipt_file_size: 1_550_000,
  }),
  makeExpense({
    id: 'exp-1008',
    user_id: 'user-park',
    user_name: '박지훈',
    user_email: 'jihoon.park@smartexpence.co.kr',
    department_id: 'dept-sales',
    category_id: 'cat-entertain',
    spent_at: '2026-12-19 20:10',
    merchant_name: 'JW메리어트 서울',
    business_number: '214-81-72011',
    total_amount: 390_000,
    memo: '해외 파트너사 임원 만찬',
    status: 'pending',
    ai_confidence: 97,
    receipt_file_name: 'receipt_20261219_jwmarriott.jpg',
    receipt_file_size: 1_912_000,
  }),
  // Duplicate alert trigger row for Starbucks Gangnam Station on same day & amount
  makeExpense({
    id: 'exp-1009',
    user_id: 'user-kim',
    user_name: '김서연',
    user_email: 'seoyeon.kim@smartexpence.co.kr',
    department_id: 'dept-mgmt',
    category_id: 'cat-meal',
    spent_at: '2026-12-26 11:45',
    merchant_name: '스타벅스 강남역점',
    business_number: '201-81-21515',
    total_amount: 18_500,
    memo: '중복 업로드 확인 필요 (영수증 동일 의심)',
    status: 'pending',
    ai_confidence: 95,
    receipt_file_name: 'receipt_20261226_starbucks_dup.jpg',
    receipt_file_size: 1_410_200,
  }),
  // Remaining pending (3 more -> total pending = 8)
  makeExpense({
    id: 'exp-1010',
    user_id: 'user-choi',
    user_name: '최유진',
    user_email: 'yujin.choi@smartexpence.co.kr',
    department_id: 'dept-design',
    category_id: 'cat-supply',
    spent_at: '2026-12-18 13:20',
    merchant_name: '알파문구 테헤란로점',
    business_number: '220-81-99104',
    total_amount: 145_000,
    memo: '브랜드 시안 출력용 용지 및 마커 구매',
    status: 'pending',
  }),
  makeExpense({
    id: 'exp-1011',
    user_id: 'user-jung',
    user_name: '정현우',
    user_email: 'hyunwoo.jung@smartexpence.co.kr',
    department_id: 'dept-dev',
    category_id: 'cat-meal',
    spent_at: '2026-12-17 12:30',
    merchant_name: '봉피양 선릉점',
    business_number: '220-86-11294',
    total_amount: 186_000,
    memo: '개발팀 스프린트 회고 오찬',
    status: 'pending',
  }),
  makeExpense({
    id: 'exp-1012',
    user_id: 'user-han',
    user_name: '한도윤',
    user_email: 'doyoon.han@smartexpence.co.kr',
    department_id: 'dept-mgmt',
    category_id: 'cat-etc',
    spent_at: '2026-12-16 10:05',
    merchant_name: '우체국 등기발송',
    business_number: '101-83-00412',
    total_amount: 64_000,
    memo: '계약서 원본 등기 우편 일괄 발송',
    status: 'pending',
  }),
  // Remaining rejected (2 more -> total rejected = 3)
  makeExpense({
    id: 'exp-1013',
    user_id: 'user-han',
    user_name: '한도윤',
    user_email: 'doyoon.han@smartexpence.co.kr',
    department_id: 'dept-mgmt',
    category_id: 'cat-etc',
    spent_at: '2026-12-14 16:40',
    merchant_name: 'GS25 역삼타워점',
    business_number: '116-81-18745',
    total_amount: 19_800,
    memo: '개인 간식 구매 건',
    status: 'rejected',
    reject_reason: '법인카드 사적 사용 항목으로 분류되어 반려합니다.',
  }),
  makeExpense({
    id: 'exp-1014',
    user_id: 'user-park',
    user_name: '박지훈',
    user_email: 'jihoon.park@smartexpence.co.kr',
    department_id: 'dept-sales',
    category_id: 'cat-meal',
    spent_at: '2026-12-11 21:05',
    merchant_name: '포차천국 강남점',
    business_number: '211-12-54221',
    total_amount: 128_000,
    memo: '영수증 첨부 누락',
    status: 'rejected',
    reject_reason: '증빙 영수증 원본이 식별 불가하여 재촬영 후 제출 바랍니다.',
  }),

  // Approved records carefully balanced so dept approved+pending totals hit:
  // 영업팀: 5,520,000 (currently pending+approved = 485,000+119,600+390,000 = 994,600 -> need 4,525,400)
  // 개발팀: 4,380,000 (currently pending+approved = 76,000+249,000+186,000 = 511,000 -> need 3,869,000)
  // 경영지원팀: 3,270,000 (currently pending+approved = 18,500+18,500+64,000 = 101,000 -> need 3,169,000)
  // 디자인팀: 1,650,000 (currently pending+approved = 145,000 -> need 1,505,000)
  // Need 28 more approved records (already have 2: exp-1003, exp-1006 -> 30 total)

  // 영업팀 approved (8 rows -> total = 4,525,400)
  makeExpense({ id: 'exp-2001', user_id: 'user-park', user_name: '박지훈', user_email: 'jihoon.park@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-meal', spent_at: '2026-12-18 12:15', merchant_name: '우래옥 강남점', business_number: '201-81-31920', total_amount: 642_000, memo: '연말 주요 고객사 팀 미팅 식사', status: 'approved' }),
  makeExpense({ id: 'exp-2002', user_id: 'user-song', user_name: '송지아', user_email: 'jia.song@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-transit', spent_at: '2026-12-16 09:00', merchant_name: 'SRT 수서역', business_number: '305-86-31990', total_amount: 518_400, memo: '대구·광주 지방 영업팀 출장 교통비', status: 'approved' }),
  makeExpense({ id: 'exp-2003', user_id: 'user-park', user_name: '박지훈', user_email: 'jihoon.park@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-entertain', spent_at: '2026-12-15 19:30', merchant_name: '신라호텔 팔선', business_number: '203-81-43363', total_amount: 840_000, memo: '대기업 제휴 파트너사 초청 만찬', status: 'approved' }),
  makeExpense({ id: 'exp-2004', user_id: 'user-song', user_name: '송지아', user_email: 'jia.song@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-transit', spent_at: '2026-12-12 07:40', merchant_name: '대한항공 국내선', business_number: '110-81-14794', total_amount: 685_000, memo: '제주 워크숍 및 지사 방문 항공권', status: 'approved' }),
  makeExpense({ id: 'exp-2005', user_id: 'user-park', user_name: '박지훈', user_email: 'jihoon.park@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-meal', spent_at: '2026-12-10 12:30', merchant_name: '삼원가든 압구정', business_number: '211-81-59220', total_amount: 590_000, memo: '분기 목표 달성 영업팀 회식', status: 'approved' }),
  makeExpense({ id: 'exp-2006', user_id: 'user-song', user_name: '송지아', user_email: 'jia.song@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-transit', spent_at: '2026-12-08 17:10', merchant_name: '카카오T 블랙', business_number: '120-88-00767', total_amount: 420_000, memo: '임원 및 해외 바이어 의전 이동', status: 'approved' }),
  makeExpense({ id: 'exp-2007', user_id: 'user-park', user_name: '박지훈', user_email: 'jihoon.park@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-meal', spent_at: '2026-12-04 13:00', merchant_name: '파크하얏트 코너스톤', business_number: '220-86-00921', total_amount: 510_000, memo: 'VIP 고객사 브런치 미팅', status: 'approved' }),
  makeExpense({ id: 'exp-2008', user_id: 'user-song', user_name: '송지아', user_email: 'jia.song@smartexpence.co.kr', department_id: 'dept-sales', category_id: 'cat-etc', spent_at: '2026-12-02 15:20', merchant_name: '킨텍스 전시지원센터', business_number: '128-81-55210', total_amount: 320_000, memo: 'B2B 박람회 부스 비품 임대료', status: 'approved' }),

  // 개발팀 approved (8 rows -> total = 3,869,000)
  makeExpense({ id: 'exp-2009', user_id: 'user-lee', user_name: '이민수', user_email: 'minsu.lee@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-supply', spent_at: '2026-12-19 10:10', merchant_name: '네이버스토어 로지텍', business_number: '220-81-62517', total_amount: 720_000, memo: '신규 입사 개발자 키보드·마우스 지급', status: 'approved' }),
  makeExpense({ id: 'exp-2010', user_id: 'user-jung', user_name: '정현우', user_email: 'hyunwoo.jung@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-meal', spent_at: '2026-12-17 19:00', merchant_name: '배달의민족 법인결제', business_number: '120-87-65763', total_amount: 540_000, memo: '12월 정기 배포 야근 식대(8명)', status: 'approved' }),
  makeExpense({ id: 'exp-2011', user_id: 'user-lee', user_name: '이민수', user_email: 'minsu.lee@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-supply', spent_at: '2026-12-14 11:45', merchant_name: '쿠팡 비즈니스', business_number: '120-88-00767', total_amount: 615_000, memo: '모니터 암 및 도킹스테이션 구매', status: 'approved' }),
  makeExpense({ id: 'exp-2012', user_id: 'user-jung', user_name: '정현우', user_email: 'hyunwoo.jung@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-meal', spent_at: '2026-12-11 12:20', merchant_name: '스시효 삼성점', business_number: '211-86-30119', total_amount: 468_000, memo: '백엔드·인프라 팀 통합 점심 식사', status: 'approved' }),
  makeExpense({ id: 'exp-2013', user_id: 'user-lee', user_name: '이민수', user_email: 'minsu.lee@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-transit', spent_at: '2026-12-09 23:25', merchant_name: '카카오T 택시', business_number: '120-88-00767', total_amount: 416_000, memo: '장애 대응 심야 귀가 택시비 일괄 정산', status: 'approved' }),
  makeExpense({ id: 'exp-2014', user_id: 'user-jung', user_name: '정현우', user_email: 'hyunwoo.jung@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-meal', spent_at: '2026-12-07 15:00', merchant_name: '스타벅스 테헤란로점', business_number: '201-81-21515', total_amount: 210_000, memo: '해커톤 참가자 커피·다과 결제', status: 'approved' }),
  makeExpense({ id: 'exp-2015', user_id: 'user-lee', user_name: '이민수', user_email: 'minsu.lee@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-supply', spent_at: '2026-12-05 14:10', merchant_name: 'AWS KR 테스트계정', business_number: '120-88-10099', total_amount: 580_000, memo: '스테이징 환경 부하테스트 인프라 비용', status: 'approved' }),
  makeExpense({ id: 'exp-2016', user_id: 'user-jung', user_name: '정현우', user_email: 'hyunwoo.jung@smartexpence.co.kr', department_id: 'dept-dev', category_id: 'cat-etc', spent_at: '2026-12-01 16:00', merchant_name: '패스트캠퍼스 기업교육', business_number: '105-87-99301', total_amount: 320_000, memo: '보안 코딩 온라인 워크숍 수강료', status: 'approved' }),

  // 경영지원팀 approved (7 rows -> total = 3,169,000)
  makeExpense({ id: 'exp-2017', user_id: 'user-kim', user_name: '김서연', user_email: 'seoyeon.kim@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-meal', spent_at: '2026-12-18 18:45', merchant_name: '본도시락 역삼점', business_number: '211-88-12310', total_amount: 580_000, memo: '전사 타운홀 미팅 케이터링 도시락', status: 'approved' }),
  makeExpense({ id: 'exp-2018', user_id: 'user-han', user_name: '한도윤', user_email: 'doyoon.han@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-supply', spent_at: '2026-12-15 11:20', merchant_name: '오피스디포 강남점', business_number: '220-81-54829', total_amount: 465_000, memo: '사무용 복사용지·토너 및 문구류 정기 구매', status: 'approved' }),
  makeExpense({ id: 'exp-2019', user_id: 'user-kim', user_name: '김서연', user_email: 'seoyeon.kim@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-meal', spent_at: '2026-12-12 12:10', merchant_name: '현대백화점 식품관', business_number: '211-87-21455', total_amount: 620_000, memo: '임직원 탕비실 간식·음료 월간 발주', status: 'approved' }),
  makeExpense({ id: 'exp-2020', user_id: 'user-han', user_name: '한도윤', user_email: 'doyoon.han@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-transit', spent_at: '2026-12-10 09:30', merchant_name: '서울메트로 주차정산', business_number: '104-82-00112', total_amount: 480_000, memo: '업무용 법인차량 월 정기 주차권', status: 'approved' }),
  makeExpense({ id: 'exp-2021', user_id: 'user-kim', user_name: '김서연', user_email: 'seoyeon.kim@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-meal', spent_at: '2026-12-06 19:15', merchant_name: '경복궁 강남점', business_number: '220-81-77123', total_amount: 424_000, memo: '결산 마감 경영지원팀 회식', status: 'approved' }),
  makeExpense({ id: 'exp-2022', user_id: 'user-han', user_name: '한도윤', user_email: 'doyoon.han@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-etc', spent_at: '2026-12-04 14:40', merchant_name: '세무법인 한결', business_number: '201-81-91102', total_amount: 330_000, memo: '연말정산 자문 수수료', status: 'approved' }),
  makeExpense({ id: 'exp-2023', user_id: 'user-kim', user_name: '김서연', user_email: 'seoyeon.kim@smartexpence.co.kr', department_id: 'dept-mgmt', category_id: 'cat-transit', spent_at: '2026-12-02 10:00', merchant_name: 'SK네트웍스 주유소', business_number: '104-81-00234', total_amount: 270_000, memo: '법인 공용차량 주유비', status: 'approved' }),

  // 디자인팀 approved (5 rows -> total = 1,505,000)
  makeExpense({ id: 'exp-2024', user_id: 'user-choi', user_name: '최유진', user_email: 'yujin.choi@smartexpence.co.kr', department_id: 'dept-design', category_id: 'cat-supply', spent_at: '2026-12-17 15:40', merchant_name: '어도비 코리아', business_number: '220-81-99812', total_amount: 390_000, memo: 'Creative Cloud 팀 추가 라이선스', status: 'approved' }),
  makeExpense({ id: 'exp-2025', user_id: 'user-choi', user_name: '최유진', user_email: 'yujin.choi@smartexpence.co.kr', department_id: 'dept-design', category_id: 'cat-meal', spent_at: '2026-12-13 12:35', merchant_name: '아우어베이커리 도산', business_number: '211-88-90211', total_amount: 295_000, memo: '디자인 시스템 리뷰 워크숍 다과', status: 'approved' }),
  makeExpense({ id: 'exp-2026', user_id: 'user-choi', user_name: '최유진', user_email: 'yujin.choi@smartexpence.co.kr', department_id: 'dept-design', category_id: 'cat-transit', spent_at: '2026-12-09 14:15', merchant_name: '코레일 (서울-대전 KTX)', business_number: '314-82-10024', total_amount: 240_000, memo: '패키지 인쇄소 감리 출장 교통비', status: 'approved' }),
  makeExpense({ id: 'exp-2027', user_id: 'user-choi', user_name: '최유진', user_email: 'yujin.choi@smartexpence.co.kr', department_id: 'dept-design', category_id: 'cat-meal', spent_at: '2026-12-05 18:20', merchant_name: '도미노피자 역삼점', business_number: '220-81-33491', total_amount: 310_000, memo: '신규 캠페인 마감 야근 식대', status: 'approved' }),
  makeExpense({ id: 'exp-2028', user_id: 'user-choi', user_name: '최유진', user_email: 'yujin.choi@smartexpence.co.kr', department_id: 'dept-design', category_id: 'cat-supply', spent_at: '2026-12-03 11:05', merchant_name: '충무로 출력센터', business_number: '201-12-88732', total_amount: 270_000, memo: '브랜드 가이드북 샘플 제본 출력', status: 'approved' }),
];
