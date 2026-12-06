/* 네이버 블로그 글 작성 도우미 — 순수 JavaScript
   - 입력·초안·AI 결과: localStorage 'nblog-helper-v2'
   - Gemini 설정(키·모델·한도): localStorage 'nblog-gemini' (이 브라우저에만 저장)
   - 일일 생성 횟수: localStorage 'nblog-quota' (내 컴퓨터 날짜 기준, 자정에 0으로)
   - 외부 통신은 generativelanguage.googleapis.com 한 곳뿐 (vercel.json의 CSP로도 제한) */
{
const SIGN = '세무법인 누리안 북부산지점 이현진 세무사';
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const DEF_MODEL = 'gemini-3.8-flash';
const DEF_LIMIT = 1500;

/* 카테고리 정의
   f: [키, 이름, 필수(1), 예시, 형식, 선택지]
   s: [소제목, [키...], 문단형(1)]  ph: 촬영 가이드 [장면, 설명]  goal: 목표 글자수(공백 제외) */
const C = {
 food:{n:'맛집',goal:2800,d:'상호·위치·가격·방문일은 검색에 가장 많이 쓰이는 정보입니다. 본문 앞쪽에 모아 두세요.',
  f:[['name','식당명',1,'예: 해운대 OO돼지국밥'],['loc','위치(주소)',1,'예: 부산 해운대구 OO로 12, 해운대역 3번 출구 도보 5분'],['date','방문일',1,'','date'],['menu','대표 메뉴',1,'예: 수육백반, 섞어국밥'],['price','가격대',1,'예: 1인 1만~1만 5천 원'],['hours','영업시간·휴무',0,'예: 10:00~21:00, 매주 월요일 휴무'],['park','주차',0,'예: 건물 뒤 전용 주차 6대'],['wait','예약·웨이팅',0,'예: 점심 12시 전후 20분 대기'],['review','맛·분위기 후기',1,'한두 문단으로 솔직하게 적어 주세요','area'],['again','재방문 의사',0,'','select',['','있음','글쎄요','없음']]],
  s:[['기본 정보',['name','loc','hours','park','wait','date']],['메뉴와 가격',['menu','price']],['솔직 후기',['review'],1],['',['again']]],
  ph:[['외관·간판','상호가 읽히게 정면에서, 입구와 주변 건물이 함께 보이도록'],['찾아가는 길','가까운 역 출구나 큰길에서 입구로 들어가는 모습'],['메뉴판','가격이 또렷하게 읽히도록 반사 없이 정면에서'],['대표 메뉴','자연광 쪽 자리에서 45도 각도 한 장, 위에서 내려다본 한 장'],['디테일','국물·단면·소스처럼 맛이 느껴지는 클로즈업'],['내부·좌석','손님 얼굴이 나오지 않게, 전체 분위기가 보이도록'],['주차·웨이팅','주차장 입구나 대기 공간 (해당 시)']],
  kw:v=>[area(v.loc)&&area(v.loc)+' 맛집',v.name,first(v.menu)&&area(v.loc)&&area(v.loc)+' '+first(v.menu)].filter(Boolean),
  intro:v=>`${v.loc?area(v.loc)+'에 있는 ':''}${v.name||'식당'}에 다녀왔습니다.`,
  out:()=>'광고 없이 직접 방문해 비용을 내고 작성한 후기입니다.',
  t:v=>[`[${area(v.loc)||'지역'}] ${v.name||'식당명'} 솔직 후기 | ${first(v.menu)||'대표메뉴'} ${v.price||''}`,`${area(v.loc)||'지역'} 맛집 ${v.name||'식당명'}, ${first(v.menu)||'메뉴'} 먹어본 후기`,`${v.name||'식당명'} 방문기 (${kd(v.date)||'방문일'}) 가격·주차·웨이팅 정리`],
  g:['맛집','맛집추천','내돈내산'],gk:['name','menu'],
  tips:['상호·주소·영업시간이 최신인지 확인했다','가격은 방문 당시 기준임을 밝혔다','사진 순서: 외관 → 메뉴판 → 음식 → 내부','협찬이면 글 첫머리에 대가 제공 사실을 표시했다'],
  ex:{name:'서면 OO돼지국밥',loc:'부산 부산진구 서면로 00, 서면역 7번 출구 도보 3분',date:'2026-11-28',menu:'수육백반, 섞어국밥',price:'1인 1만~1만 4천 원',hours:'09:00~22:00, 연중무휴',park:'인근 공영주차장 이용',wait:'점심 12시대 15분 정도 대기',review:'국물이 맑고 잡내가 거의 없었습니다. 수육은 두툼하게 썰려 나와 부추무침과 잘 어울렸어요.\n테이블 회전이 빨라 대기가 있어도 금방 들어갈 수 있었습니다.',again:'있음'}},
 cafe:{n:'카페',goal:2500,d:'시그니처 메뉴와 분위기, 작업하기 좋은지 여부를 많이 찾습니다.',
  f:[['name','카페명',1,'예: 전포 OO커피'],['loc','위치(주소)',1,'예: 부산 부산진구 전포대로 00'],['date','방문일',1,'','date'],['menu','시그니처 메뉴',1,'예: 크림라떼, 바스크 치즈케이크'],['price','가격대',1,'예: 음료 5,500~7,000원'],['mood','분위기·좌석',0,'예: 2층 창가 좌석, 단체석 있음'],['work','콘센트·와이파이',0,'예: 벽면 좌석에 콘센트, 와이파이 빠름'],['park','주차',0,'예: 주차 불가, 인근 유료주차장'],['hours','영업시간·휴무',0,'예: 11:00~22:00, 화요일 휴무'],['review','후기',1,'맛, 분위기, 추천하는 상황 등','area']],
  s:[['기본 정보',['name','loc','hours','park','date']],['메뉴와 가격',['menu','price']],['공간',['mood','work']],['후기',['review'],1]],
  ph:[['외관','간판과 입구, 건물 전체가 보이도록'],['메뉴판','가격이 읽히게 정면에서'],['시그니처 음료','창가 자연광에서 잔 옆면이 보이게'],['디저트','음료와 함께 놓고 위에서 한 장, 단면 한 장'],['좌석·창가','사람이 적을 때 공간 전체'],['콘센트·작업석','콘센트 위치가 보이게 (해당 시)']],
  kw:v=>[area(v.loc)&&area(v.loc)+' 카페',v.name,first(v.menu)].filter(Boolean),
  intro:v=>`${v.loc?area(v.loc)+'의 ':''}${v.name||'카페'}를 소개합니다.`,out:()=>'직접 방문해 작성한 후기입니다.',
  t:v=>[`[${area(v.loc)||'지역'}] ${v.name||'카페명'} | ${first(v.menu)||'시그니처'} 맛집 카페`,`${area(v.loc)||'지역'} 카페 추천 ${v.name||'카페명'} 분위기·좌석 정리`,`${v.name||'카페명'} 방문 후기, ${v.work?'작업하기 좋은 ':''}카페`],
  g:['카페','카페추천','디저트'],gk:['name','menu'],
  tips:['메뉴 가격을 메뉴판 사진과 대조했다','콘센트·주차 정보를 따로 적었다','영업시간·휴무일이 바뀌지 않았는지 확인했다'],
  ex:{name:'전포 OO커피',loc:'부산 부산진구 전포대로 00',date:'2026-11-30',menu:'흑임자 크림라떼, 바스크 치즈케이크',price:'음료 5,500~7,000원, 디저트 6,500원',mood:'1층 바 좌석, 2층 창가 4인석',work:'2층 벽면 좌석에 콘센트, 와이파이 안정적',park:'주차 불가, 인근 유료주차장',hours:'11:00~22:00, 화요일 휴무',review:'크림이 달지 않아 끝까지 깔끔하게 마셨습니다. 평일 오후에는 조용해 노트북 작업하기에도 괜찮았어요.'}},
 trip:{n:'여행',goal:3000,d:'일정·동선·경비가 있으면 같은 여행을 준비하는 사람에게 바로 도움이 됩니다.',
  f:[['place','여행지',1,'예: 경남 통영'],['period','여행 기간',1,'예: 2026.11.21~11.22 (1박 2일)'],['with','동행',0,'예: 가족 4명'],['move','교통편',1,'예: 자가용, 부산에서 1시간 30분'],['stay','숙소',0,'예: 강구안 근처 OO호텔'],['course','주요 코스',1,'한 줄에 한 곳씩 순서대로','area'],['cost','경비',1,'예: 교통 4만 / 숙박 15만 / 식비 12만 원'],['tip','팁·주의사항',0,'예: 케이블카는 주말 오전 예약 필수','area'],['review','한줄평',0,'예: 바다 보며 걷기 좋은 1박 2일 코스']],
  s:[['여행 개요',['place','period','with','move','stay']],['코스',['course']],['경비',['cost']],['팁과 주의사항',['tip']],['한줄평',['review'],1]],
  ph:null,
  kw:v=>[v.place&&v.place.split(/\s+/).pop()+' 여행',v.place&&v.place.split(/\s+/).pop()+' '+(nights(v.period)||'코스')].filter(Boolean),
  intro:v=>`${v.period?v.period+' ':''}${v.place||'여행지'}에 다녀온 기록입니다.`,out:()=>'',
  t:v=>[`${v.place||'여행지'} ${nights(v.period)||'여행'} 코스 총정리 | 경비 포함`,`${v.place||'여행지'} 여행 후기, ${v.with?v.with+'과 ':''}다녀온 일정`,`${v.place||'여행지'} 가볼 만한 곳 ${lines(v.course).length||''}곳과 팁`],
  g:['여행','국내여행','여행코스'],gk:['place'],
  tips:['입장료·운영시간이 최신인지 확인했다','경비는 인원 기준을 함께 적었다','숙소·업체 협찬이면 표시했다'],
  ex:{place:'경남 통영',period:'2026.11.21~11.22 (1박 2일)',with:'가족 4명',move:'자가용, 부산에서 약 1시간 30분',stay:'강구안 근처 숙소',course:'동피랑 벽화마을\n중앙시장 점심\n통영 케이블카\n달아공원 일몰',cost:'교통 4만 / 숙박 15만 / 식비 12만 / 입장료 6만 원 (4인)',tip:'케이블카는 주말 오전에 줄이 길어 일찍 가는 편이 좋습니다.\n중앙시장 주변은 주차가 어려워 공영주차장 이용을 권합니다.',review:'바다 보며 천천히 걷기 좋은 1박 2일 코스였습니다.'}},
 tax:{n:'세무정보',goal:2000,d:'신고기간·대상·제출자료·주의사항은 빠짐없이, 기준일과 근거 법령은 반드시 함께 적으세요.',
  f:[['topic','주제(세목)',1,'예: 2026년 귀속 종합소득세 신고'],['period','신고·납부 기간',1,'예: 2027년 5월 1일 ~ 5월 31일','area'],['who','신고 대상자',1,'예: 사업소득·근로 외 소득이 있는 개인','area'],['docs','제출(준비) 자료',1,'한 줄에 하나씩','area'],['caution','신고 시 주의할 점',1,'한 줄에 하나씩','area'],['penalty','가산세·불이익',0,'예: 무신고가산세 20%','area'],['saving','절세 팁',0,'한 줄에 하나씩','area'],['law','관련 법령 근거',0,'예: 소득세법 제70조'],['base','작성 기준일',1,'','date'],['sign','글 하단 서명',0,'예: '+SIGN]],
  s:[['신고·납부 기간',['period']],['누가 신고하나요',['who']],['준비할 서류',['docs']],['신고할 때 주의할 점',['caution']],['놓치면 생기는 불이익',['penalty']],['절세 포인트',['saving']],['관련 법령',['law']]],
  ph:[['대표 썸네일','제목 문구를 크게 넣은 1:1 이미지 (예: "종합소득세 5월 신고 총정리")'],['신고기간 달력','신고·납부 마감일에 표시한 달력 이미지'],['대상자 구분표','누가 신고해야 하는지 한눈에 보이는 표'],['준비서류 체크리스트','체크박스 형태의 서류 목록 이미지'],['홈택스 화면 캡처','신고 메뉴 위치를 화살표로 표시, 성명·주민번호 등 개인정보는 반드시 가림'],['가산세 비교표','무신고·과소신고·납부지연 가산세를 표로'],['상담 안내 배너','사무실 연락처와 상담 가능 시간']],
  kw:v=>[v.topic&&v.topic.replace(/^\d{4}년\s*(귀속\s*)?/,''),v.topic&&v.topic.replace(/^\d{4}년\s*(귀속\s*)?/,'').replace(/\s*신고$/,'')+' 신고기간'].filter(Boolean),
  intro:v=>`${v.topic||'이번 신고'}, 언제까지 무엇을 준비해야 하는지 정리했습니다.`,
  out:v=>`※ 이 글은 ${kd(v.base)||'작성일'} 현재 법령을 기준으로 한 일반적인 안내입니다. 개별 상황에 따라 결과가 달라질 수 있으니 신고 전 전문가와 상담하시기 바랍니다.${v.sign?'\n\n'+v.sign:''}`,
  t:v=>[`${v.topic||'세목'} 신고기간·준비서류 총정리`,`${v.topic||'세목'}, 신고 전 꼭 확인할 주의사항`,`[세무사가 알려주는] ${v.topic||'세목'} 체크리스트`],
  g:['세무','세금','절세','세무사'],gk:['topic'],
  tips:['기간·세율·금액을 법령으로 다시 확인했다','작성 기준일과 근거 조문을 적었다','특정 납세자의 사례로 읽히는 정보는 지웠다','개별 상담을 권하는 안내 문구가 들어갔다'],
  ex:{topic:'2026년 귀속 종합소득세 신고',period:'2027년 5월 1일 ~ 5월 31일\n성실신고확인대상자는 6월 30일까지',who:'2026년에 사업소득·임대소득·기타소득 등이 있는 개인\n근로소득만 있어도 연말정산을 하지 않았거나 다른 소득이 있으면 대상',docs:'수입금액 증빙(매출 내역)\n필요경비 증빙(세금계산서·카드·현금영수증)\n4대보험료 납부내역\n기부금·의료비 등 공제 서류',caution:'근로소득과 사업소득이 함께 있으면 합산해 신고\n부가세 신고 매출과 종합소득세 수입금액이 일치하는지 확인\n개인지방소득세도 함께 신고·납부',penalty:'무신고가산세: 산출세액의 20%(부정행위는 40%)\n과소신고가산세: 10%\n납부지연가산세: 하루 0.022%',saving:'노란우산공제 소득공제 한도 확인\n장부 작성(복식부기) 시 기장세액공제 검토',law:'소득세법 제70조, 제70조의2 / 국세기본법 제47조의2~제47조의4',base:'2026-12-06',sign:SIGN}},
 law:{n:'세법정보',goal:3000,d:'조문·시행일·개정 전후 비교가 핵심입니다. 어떤 사람에게 영향이 있는지 분명히 적어 주세요.',
  f:[['act','법령명·조문',1,'예: 조세특례제한법 제XX조'],['when','개정 여부·시행일',1,'예: 2027년 1월 1일 이후 신고분부터 적용'],['main','주요 내용',1,'핵심을 두세 문장으로','area'],['target','적용 대상',1,'예: 상시근로자 5명 미만 소규모 사업자'],['compare','개정 전후 비교',0,'예: 개정 전: … → 개정 후: …','area'],['case','실무 사례',0,'가상의 사례로 계산 예시','area'],['caution','유의사항',0,'한 줄에 하나씩','area'],['base','작성 기준일',1,'','date'],['sign','글 하단 서명',0,'예: '+SIGN]],
  s:[['근거 조문',['act','when']],['무엇이 달라지나요',['main'],1],['누구에게 적용되나요',['target']],['개정 전후 비교',['compare']],['사례로 보기',['case'],1],['유의사항',['caution']]],
  ph:[['대표 썸네일','법령명과 "핵심 정리" 문구를 넣은 1:1 이미지'],['조문 요약 카드','조문 번호와 핵심 한 줄을 카드 형태로'],['개정 전후 비교표','왼쪽 개정 전, 오른쪽 개정 후 두 칸 표'],['적용 대상 도식','해당/비해당을 나누는 간단한 흐름도'],['사례 계산표','가상 사례의 금액 계산 과정을 표로'],['국가법령정보센터 캡처','해당 조문 화면, 출처가 보이도록']],
  kw:v=>[v.act&&v.act.split(/\s+/)[0],v.act&&v.act.split(/\s+/)[0]+' 개정'].filter(Boolean),
  intro:v=>`${v.act||'관련 세법'} 내용을 쉽게 풀어 정리했습니다.`,
  out:v=>`※ 이 글은 ${kd(v.base)||'작성일'} 현재 법령을 기준으로 작성했습니다. 이후 개정이나 해석 변경이 있을 수 있으니 적용 전 확인하시기 바랍니다.${v.sign?'\n\n'+v.sign:''}`,
  t:v=>[`${v.act||'법령명'} 핵심 정리 | ${v.when||'시행일'}`,`${v.act||'법령명'}, 무엇이 달라졌나`,`세법 개정 해설: ${v.act||'법령명'} 적용 대상과 유의사항`],
  g:['세법','세법개정','세무','세무사'],gk:['act'],
  tips:['법령 원문과 시행일을 국가법령정보센터에서 대조했다','부칙의 적용례·경과조치를 확인했다','사례 금액은 가상이며 계산이 맞는지 검산했다','작성 기준일을 적었다'],
  ex:null}
};
const ORDER = ['food','cafe','trip','tax','law'];
const TAX = new Set(['tax','law']);

/* ===== SEO 점검 기준 (2달마다 예약 작업이 최신 기준을 조사해 이 묶음만 갱신) ===== */
const SEO = {
  updated: '2026-12-06',                 // 기준 갱신일
  note: '초기 설정',                      // 갱신 요약 한 줄
  titleLen: [25, 40],                    // 제목 글자수 범위
  density: {low: 0.5, high: 3},          // 키워드 밀도(%) 적정 범위
  mainKwEvery: [500, 350],               // 메인 키워드: 본문 N자마다 1회 (최소, 최대 횟수 계산)
  mainKwMin: [4, 6],                     // 메인 키워드 최소 횟수 하한
  subKwCount: [2, 3],                    // 보조 키워드 횟수
  headings: [4, 7],                      // 소제목 개수
  photosPerSection: [1, 2],              // 소제목당 [사진] 자리
  goals: {food: 2800, cafe: 2500, trip: 3000, tax: 2000, law: 3000}, // 목표 글자수(공백 제외)
  rules: [                               // AI 작성 규칙에 추가되는 최신 기준
    '키워드를 억지로 반복하지 말고 문장 흐름을 우선하세요.'
  ]
};
/* ===== SEO 점검 기준 끝 ===== */

/* ---------- 저장소 ---------- */
const KEY = 'nblog-helper-v2', GKEY = 'nblog-gemini', QKEY = 'nblog-quota';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d } catch (e) { return d } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } };
let st = Object.assign({cat:'tax',v:{},ck:{},sample:{},memo:{},kw:{},goal:{},ai:{},tab:'ai'}, load(KEY, {}));
if (!C[st.cat]) st.cat = 'tax';
if (!Object.keys(st.v).length) { st.v.tax = {...C.tax.ex}; st.sample.tax = 1 }
let gs = Object.assign({key:'',model:DEF_MODEL,limit:DEF_LIMIT}, load(GKEY, {}));
const save = () => put(KEY, st);

/* ---------- 도구 ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const first = s => String(s || '').split(/[,\n]/)[0].trim();
const area = s => { const st = /([가-힣A-Za-z0-9]{1,8})역/.exec(String(s || '')); if (st) return st[1]; const p = String(s || '').replace(/^(부산|서울|대구|인천|광주|대전|울산|세종)(광역시|특별시|특별자치시)?\s*/, '').split(/[\s,]/).filter(Boolean); return p[0] || '' };
const kd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${m[1]}년 ${+m[2]}월 ${+m[3]}일` : '' };
const nights = s => (/\d+박\s*\d+일/.exec(s || '') || [''])[0];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` };
const vals = () => st.v[st.cat] || (st.v[st.cat] = {});
const goalOf = () => +st.goal[st.cat] || SEO.goals[st.cat] || C[st.cat].goal;
const kwSuggest = () => [...new Set(C[st.cat].kw(vals()).map(x => x.trim()).filter(Boolean))].slice(0, 3);
const kwList = () => { const raw = (st.kw[st.cat] || '').trim(); return (raw ? raw.split(',') : kwSuggest()).map(x => x.trim()).filter(Boolean) };

/* ---------- 일일 생성 횟수 ---------- */
function quota() { let q = load(QKEY, null); if (!q || q.d !== today()) { q = {d:today(), n:0}; put(QKEY, q) } return q }
function drawQuota() {
  const q = quota(), lim = +gs.limit || DEF_LIMIT, el = $('quota');
  el.textContent = `오늘 AI 생성 ${q.n}/${lim}`;
  el.classList.toggle('hi', q.n >= lim * 0.9);
}
setInterval(drawQuota, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) drawQuota() });

/* ---------- 입력 화면 ---------- */
$('cats').innerHTML = ORDER.map(k => `<button class="cat" type="button" data-c="${k}">${C[k].n}</button>`).join('');

function drawForm() {
  const c = C[st.cat], v = vals();
  document.querySelectorAll('.cat').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === st.cat));
  $('gTitle').textContent = `${c.n} 글에 꼭 들어갈 항목`;
  $('gDesc').textContent = c.d;
  $('form').innerHTML = c.f.map(([k, l, r, ph, t, o]) => {
    const id = 'f-' + k, val = esc(v[k] || '');
    const ctl = t === 'area' ? `<textarea id="${id}" data-k="${k}" placeholder="${esc(ph)}">${val}</textarea>`
      : t === 'select' ? `<select id="${id}" data-k="${k}">${o.map(x => `<option${x === (v[k] || '') ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`
      : `<input id="${id}" data-k="${k}" type="${t === 'date' ? 'date' : 'text'}" value="${val}" placeholder="${esc(ph)}">`;
    return `<div class="f" data-f="${k}"><label for="${id}">${esc(l)} ${r ? '<span class="req">필수</span>' : '<span class="opt">선택</span>'}</label>${ctl}</div>`;
  }).join('');
  $('memo').value = st.memo[st.cat] || '';
  $('kw').value = st.kw[st.cat] || '';
  $('goal').value = goalOf();
  $('tips').innerHTML = c.tips.map((t, i) => `<label><input type="checkbox" data-i="${i}"${(st.ck[st.cat] || [])[i] ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('');
  $('sampleBtn').hidden = !c.ex;
  drawAi();
  update();
}

/* ---------- 기본 초안(규칙 기반) ---------- */
function build() {
  const c = C[st.cat], v = vals(), lab = Object.fromEntries(c.f.map(f => [f[0], f[1]]));
  const out = [c.intro(v), ''];
  for (const [h, ks, raw] of c.s) {
    const parts = [];
    for (const k of ks) {
      const val = k === 'date' || k === 'base' ? kd(v[k]) : v[k];
      if (!val) continue;
      const ls = lines(val);
      if (raw) parts.push(ls.join('\n'));
      else if (ks.length === 1) parts.push(...ls.map(x => '· ' + x));
      else if (ls.length > 1) parts.push(`· ${lab[k]}`, ...ls.map(x => '   - ' + x));
      else parts.push(`· ${lab[k]}: ${ls[0]}`);
    }
    if (!parts.length) continue;
    if (h) out.push('■ ' + h); else if (v.again) parts.splice(0, 1, `재방문 의사: ${v.again}`);
    out.push(...parts, '');
  }
  const o = c.out(v); if (o) out.push(o);
  const tags = [...kwList(), ...c.g];
  for (const k of c.gk) lines(String(v[k] || '').replace(/,/g, '\n')).forEach(x => tags.push(x));
  return {titles:c.t(v).map(s => s.replace(/\s+/g, ' ').replace(/\|\s*$/, '').trim()), body:out.join('\n').trim(), tags:tagStr(tags)};
}
const tagStr = arr => [...new Set(arr.map(x => String(x).replace(/[\s#()·,]/g, '')).filter(x => x && x.length <= 20))].slice(0, 10).map(x => '#' + x).join(' ');

/* ---------- 촬영 가이드 ---------- */
function ruleShots() {
  const c = C[st.cat], v = vals();
  if (st.cat === 'trip') {
    const cs = lines(v.course).map(x => [x, '대표 장면 한 장 + 입구·안내판(이름이 보이게) 한 장']);
    return [['출발·이동', `${v.move || '교통편'} 이동 중 풍경이나 도착 지점`], ...cs, ['숙소', '객실 전체, 전망, 욕실 순서로 (해당 시)'], ['음식', '현지에서 먹은 메뉴, 가게 간판과 함께'], ['경비 정리', '항목별 경비를 표로 만든 이미지']];
  }
  return c.ph;
}

/* ---------- 메인 갱신 ---------- */
let cur = {};
function update() {
  const c = C[st.cat], v = vals(), req = c.f.filter(f => f[2]);
  const miss = req.filter(f => !String(v[f[0]] || '').trim());
  const done = req.length - miss.length;
  $('bar').style.width = (done / req.length * 100) + '%';
  $('cnt').textContent = `필수 ${done}/${req.length}`;
  document.querySelectorAll('.f[data-f]').forEach(el => el.classList.toggle('empty', miss.some(f => f[0] === el.dataset.f)));
  $('miss').hidden = !miss.length;
  $('miss').textContent = !miss.length ? '' : (st.kw[st.cat] || '').trim()
    ? `비어 있는 항목(${miss.map(f => f[1]).join(', ')})은 AI가 핵심 키워드로 채워 씁니다.${TAX.has(st.cat) ? '' : ' 직접 경험은 빈칸으로 남깁니다.'}`
    : `아직 비어 있는 필수 항목: ${miss.map(f => f[1]).join(', ')} — 핵심 키워드만 넣어도 AI가 채워 씁니다.`;
  $('sampleNote').hidden = !st.sample[st.cat];
  $('kw').placeholder = kwSuggest().join(', ') || '예: 서면 맛집';
  cur = build();
  $('titles').innerHTML = cur.titles.map((t, i) => `<li><span>${esc(t)}</span><button class="cp" type="button" data-copy="t${i}">복사</button></li>`).join('');
  $('body').textContent = cur.body;
  $('tags').textContent = cur.tags;
  drawShots();
  drawStats();
}

/* ---------- AI 결과 화면 ---------- */
const aiOf = () => st.ai[st.cat];
function drawAi() {
  const a = aiOf();
  $('aiTitles').innerHTML = a && a.titles && a.titles.length
    ? a.titles.map((t, i) => `<li><span>${esc(t)}</span><button class="cp" type="button" data-copy="a${i}">복사</button></li>`).join('')
    : '<li class="empty">생성하면 SEO 제목 3개가 여기에 나옵니다.</li>';
  $('aiBody').value = a ? a.body : '';
  $('aiTags').textContent = a ? a.tags : '';
  let sb = $('aiSrc'); if (!sb) { sb = document.createElement('div'); sb.id = 'aiSrc'; sb.className = 'note'; $('aiTags').after(sb) }
  const ss = a && a.src || [];
  sb.innerHTML = ss.length ? '<b>AI가 참고한 검색 출처</b><br>' + ss.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(' · ') : '';
  $('regenBtn').disabled = !a;
  $('copyAi').disabled = !a;
  if (!busy) setStatus(a ? `${new Date(a.at).toLocaleString('ko-KR')}에 ${a.model}로 생성한 글입니다.` : '');
}
function drawShots() {
  const a = aiOf(), list = a && a.photos && a.photos.length ? a.photos.map(p => [p.section, p.shot]) : ruleShots();
  $('photoSrc').textContent = a && a.photos && a.photos.length
    ? 'AI가 생성한 글의 소제목 순서에 맞춘 촬영 목록입니다. 본문의 [사진] 자리에 순서대로 넣으세요.'
    : `${C[st.cat].n} 글의 기본 촬영 목록입니다. AI로 글을 만들면 그 글의 소제목에 맞춰 다시 정리됩니다.`;
  $('shots').innerHTML = list.map(([h, d]) => `<li><div><b>${esc(h)}</b><span>${esc(d)}</span></div></li>`).join('');
}

/* 글자수·키워드 밀도 */
const countable = t => String(t || '').split('\n').filter(l => !/^\s*\[사진/.test(l)).join('\n');
function drawStats() {
  const t = countable($('aiBody').value), no = t.replace(/\s/g, '').length, all = t.replace(/\n/g, '').length, g = goalOf();
  $('cNo').textContent = no.toLocaleString();
  const r = no / g, bar = $('cBar');
  bar.style.width = Math.min(100, r * 100) + '%';
  bar.className = r > 1.15 ? 'over' : r >= 0.9 ? 'good' : '';
  $('cSub').textContent = `공백 포함 ${all.toLocaleString()}자 · 목표 ${g.toLocaleString()}자${no ? ` (${Math.round(r * 100)}%)` : ''}`;
  const flat = t.replace(/\s/g, '');
  const lbl = document.querySelectorAll('.stat .sh small')[1]; if (lbl) { lbl.textContent = `기준 ${SEO.updated}`; lbl.title = SEO.note }
  $('kws').innerHTML = kwList().map((k, i) => {
    const kk = k.replace(/\s/g, ''), n = kk && flat ? flat.split(kk).length - 1 : 0;
    const d = flat.length ? n * kk.length / flat.length * 100 : 0;
    const cls = !n ? 'lo' : d > SEO.density.high ? 'hi' : d >= SEO.density.low ? 'ok' : 'lo';
    const tip = !n ? '없음' : d > SEO.density.high ? '과다' : d >= SEO.density.low ? '적정' : '낮음';
    return `<li><span>${i ? '' : '메인 '}${esc(k)}</span><b class="${cls}">${n}회 · ${d.toFixed(1)}% ${tip}</b></li>`;
  }).join('') || '<li><span>키워드를 입력하세요</span></li>';
}

/* ---------- Gemini 호출 ---------- */
let busy = false;
function setStatus(msg, kind) { const s = $('status'); s.textContent = msg; s.className = 'status' + (kind ? ' ' + kind : '') }

/* 말투 학습: 설정 창에 붙여 넣은 내 블로그 글 샘플과 말투 메모 (이 브라우저에만 저장) */
const SKEY = 'nblog-style';
let sty = Object.assign({sample:'', note:''}, load(SKEY, {}));
/* 기본 말투: 이현진 세무사 블로그 글(현금영수증 편)에서 분석. 설정 창에 샘플·메모를 넣으면 그것을 대신 씀 */
const DEF_STYLE = {
 "sample": "안녕하세요!\n오늘은 현금영수증에 대해서 알아볼려고 해요.\n현금영수증은 현금영수증 가맹점에서 재화나 용역을 공급하고 현금을 받는 경우 소비자의 신분을 인식할수 있는 카드, 주민등록번호, 휴대폰번호 등을 입력하면 현금영수증 발급장치가 부착된 단말기를 통해 거래내역을 실시간으로 전송하는 제도입니다.\n\n현금영수증 사업자가 가맹점으로부터 전송받은 거래내역을 국세청에 재전송하면 국세청은 이를 홈택스에 수록하여 가맹점 및 소비자가 거래내역을 확인할수 있습니다.\n\n1. 직장인이시면 현금영수증을 잘 챙겨두시면 소득공제를 받을 수 있습니다.\n\n근로자의 연말정산 소득공제 항목에는 '신용카드 등 사용금액 소득공제'가 있습니다. 신용카드나 현금영수증, 체크카드 등의 사용 금액이 총 급여액의 25%를 초과하는 경우, 초과하는 금액의 15~40%를 소득공제하는 것입니다. 사용수단, 사용처에 따라 공제율이 다른데 신용카드를 사용하는 경우 15%, 직불카드 사용금액 또는 현금영수증에 기재된 금액의 경우 30%의 공제율이 적용됩니다.\n\n2. 사업자이시면 지출증빙자료로 활용이 가능하십니다.\n\n사업자는 세금 신고시 적절한 지출을 증명할 수 있기 때문에 현금 영수증은 사업자의 재무 거래에 있어서 매우 중요한 역활을 합니다.\n\n사업자가 사업과 관련해 현금(지출증빙)이 기재된 현금영수증을 받을 경우 부가가치세법에 의해 부가가치세 매입세액을 공제받을 수 있고 소득세법과 법인세법에 의해 필요경비로 인정을 받을 수 있습니다.\n\n※ 현금영수증 가맹점 가입 및 발급 안내문(의무발행업종 개인사업자용)\n\n의무발행업종에 해당이 되시면 개업일 등 가입요건에 해당하는 날로부터 60일 이내로, 발급을 진행하면 직전연도 공급가액이 10억원 이하인 경우 연간 500만원 한도로 현금영수증 발행금액의 1% 부가가치세 세액공제를 해줍니다. 2023년까지는 연간 1천만원 한도이면서 발행금액의 1.3% 까지입니다.\n\n혜택을 얻을 수 있지만, 가입과 발급을 하지 않았을 경우에는 불이익이 존재합니다.\n\n미가입시에는 수입금액의 1% 가산세가 붙기도 하고, 세액감면의 혜택이 배제됩니다. 현금영수증 미발급시에는 불이익으로 건당 10만원 이상 거래시 미발급 금액의 20% 가산세가 붙습니다.\n\n신청하시는 방법은 아주 간단합니다.\n\n홈택스로 가입하는 방법이 아주편합니다.\n\n로그인을 한 다음에 조회/발급에 들어가서 현금영수증 발급에 들어갑니다. 가입을 하려면 현금영수증 발급 사업자 신청을 진행하시면 되고, 발급을 하려면 승인거래발급으로 들어가시면 됩니다.\n\n신청을 눌러서 들어가면 상단에서는 제가 등록한 가맹점 정보를 확인할 수 있습니다.\n\n아래에다가 현금영수증 담당자 정보를 입력하고 신청하시면 됩니다. 그럼 끝입니다.\n\n그럼 다음에 뵙겠습니다 ㅎㅎ",
 "note": "첫머리는 \"안녕하세요!\" 한 줄, 다음 줄에 \"오늘은 ○○에 대해서 알아보려고 해요.\"로 시작\n제도·개념 설명은 \"~하는 제도입니다\", \"~할 수 있습니다\"처럼 차분한 합니다체로 쓰고, 독자에게 하는 말은 \"~이시면 ~받으실 수 있습니다\", \"~하시면 됩니다\", \"가능하십니다\"처럼 공손한 높임말로 씀\n소제목은 \"■\" 대신 \"1. 직장인이시면 현금영수증을 잘 챙겨두시면 소득공제를 받을 수 있습니다.\"처럼 번호와 독자 상황을 짚는 한 문장으로 씀\n문단은 1~3문장으로 짧게 끊고 문단 사이는 빈 줄 하나\n혜택을 먼저 설명한 뒤 \"혜택을 얻을 수 있지만, ~하지 않았을 경우에는 불이익이 존재합니다.\"처럼 불이익으로 넘어감\n신청·신고 절차는 \"신청하시는 방법은 아주 간단합니다.\"로 시작해 메뉴 순서를 이야기하듯 풀고 \"그럼 끝입니다.\"로 마무리\n참고·안내 사항은 \"※ \"로 시작하는 줄로 따로 표시\n필요하면 \"제가 등록한 ~\"처럼 세무사 본인의 1인칭 경험을 한두 번 섞음\n이모티콘은 쓰지 않고, \"ㅎㅎ\"는 마지막 인사에만 씀\n마지막 인사는 \"그럼 다음에 뵙겠습니다 ㅎㅎ\"이고, 기준일 안내문(※)과 서명은 그 아래에 붙임\n말투는 따르되 맞춤법은 바르게 씀 (알아볼려고→알아보려고, 할수→할 수, 역활→역할)"
};
function styleBlock() {
  const sNote = sty.note.trim() || DEF_STYLE.note, sSample = sty.sample.trim() || DEF_STYLE.sample;
  const base = `
[말투]
- 사람이 직접 쓴 블로그 글처럼 자연스럽게 쓰세요. 독자에게 말을 건네듯 구어체로, 짧은 문장과 긴 문장을 섞고, "그런데", "사실", "그래서" 같은 연결어로 흐름을 이어 가세요.
- 번호·불릿을 줄줄이 늘어놓는 나열식은 피하고, 대부분 이야기하듯 문단으로 풀어 쓰세요. 서류 목록처럼 꼭 정리가 필요한 곳만 짧게 정리하세요.
- AI가 쓴 티가 나는 표현은 쓰지 마세요: "~에 대해 알아보겠습니다", "결론적으로", "다양한", "~하는 것이 중요합니다"의 반복, "여러분" 남발, 소제목마다 똑같은 문장 틀.
- SEO 규칙(분량·키워드 횟수·소제목)은 지키되, 키워드가 들어간 문장도 어색하지 않게 쓰세요.`;
  const note = sNote ? `\n- 말투 메모(꼭 따름): ${sNote.replace(/\n+/g, ' / ')}` : '';
  const sample = sSample
    ? `\n- 아래 [내 블로그 글 샘플]은 이 블로그 주인이 직접 쓴 글입니다. 내용은 가져오지 말고 어조, 존댓말 수준, 자주 쓰는 표현, 줄임말, 감탄사, ㅎㅎ·이모티콘 같은 표기, 문장 끝맺음, 첫인사와 마무리 습관을 분석해 그대로 따라 쓰세요. 샘플 말투가 위 지침과 다르면 샘플을 우선하세요.\n\n[내 블로그 글 샘플]\n${sSample.slice(0, 6000)}\n[샘플 끝]`
    : '\n- 말투 샘플이 없으니 친근한 존댓말(~해요, ~거든요, ~더라고요)을 기본으로 쓰세요.';
  return base + note + sample;
}

function prompt(regen) {
  const c = C[st.cat], v = vals(), kws = kwList(), g = goalOf();
  const data = Object.fromEntries(c.f.map(([k, l, , , t]) => [l, t === 'date' ? kd(v[k]) : (v[k] || '')]).filter(([, x]) => String(x).trim()));
  const sections = c.s.filter(s => s[0]).map(s => s[0]).join(' / ');
  const prev = regen && aiOf() ? `\n[재생성]\n같은 입력으로 다시 씁니다. 이전 제목(${aiOf().titles.join(' / ')})과 다른 제목, 다른 도입부와 문장 구성을 쓰세요. 변형 번호: ${Math.random().toString(36).slice(2, 7)}` : '';
  const taxRule = TAX.has(st.cat) ? `
- 세무사가 직접 쓰는 정보 글입니다. 내용은 정확하게, 말투는 아래 [말투] 지침을 따르세요.
- 입력 항목에 있는 값은 그대로 쓰고, 비어 있는 내용은 핵심 키워드 주제에 맞춰 직접 채우세요.
- 기간·세율·금액·한도·조문 번호는 Google 검색으로 확인한 ${kd(today())} 현재 시행 중인 내용만 쓰고, 근거 법령명과 조 번호를 밝히세요. 확실하지 않은 숫자는 쓰지 말거나 바로 뒤에 "(확인 필요)"를 붙이세요. 개정 전 수치와 섞지 마세요.
- 본문 끝에 "작성 기준일(${kd(v.base) || kd(today())}) 현재 법령 기준의 일반 안내이며 개별 사안은 전문가 상담이 필요하다"는 취지의 안내문을 넣고, 서명이 있으면 맨 끝에 그대로 붙이세요.` : `
- 직접 다녀온 후기입니다. 말투는 아래 [말투] 지침을 따르고, 과장 광고 표현은 쓰지 마세요.
- 주소·영업시간·가격 같은 사실 정보는 입력에 있으면 그대로, 없으면 Google 검색으로 확인한 것만 쓰고 확실하지 않으면 "(확인 필요)"를 붙이세요.
- 맛·분위기·느낌·동행 같은 직접 경험은 입력과 자유 메모에 있는 것만 쓰세요. 비어 있으면 그 자리에 "(직접 입력: 적을 내용 안내)" 줄을 남기고, 경험을 지어내지 마세요.`;
  return `당신은 네이버 블로그 SEO에 능숙한 한국어 블로그 작가입니다. 아래 입력과 핵심 키워드를 바탕으로 "${c.n}" 카테고리 블로그 글을 쓰세요.

[작성 규칙]
- 본문 분량: 공백 제외 약 ${g}자 (±10%).
- 입력 항목이 비어 있으면 핵심 키워드를 주제로 독자가 궁금해할 내용을 스스로 골라 글 전체를 구성하세요.
- 메인 키워드 "${kws[0] || ''}"는 제목 앞쪽에 넣고, 본문 첫 3문장 안에 1회, 본문 전체에 자연스럽게 ${Math.max(SEO.mainKwMin[0], Math.round(g / SEO.mainKwEvery[0]))}~${Math.max(SEO.mainKwMin[1], Math.round(g / SEO.mainKwEvery[1]))}회 쓰세요.${kws.length > 1 ? `\n- 보조 키워드 ${kws.slice(1).map(k => `"${k}"`).join(', ')}는 각각 ${SEO.subKwCount[0]}~${SEO.subKwCount[1]}회 자연스럽게 쓰세요.` : ''}
${SEO.rules.map(r => '- ' + r).join('\n')}
- 소제목은 ${SEO.headings[0]}~${SEO.headings[1]}개, 각 소제목 줄은 "■ "로 시작하세요(말투 메모나 샘플에 소제목 형식이 있으면 그 형식을 따르세요). 참고할 구성: ${sections}
- 각 소제목 아래 사진이 들어갈 자리에 "[사진: 찍을 장면 설명]" 줄을 ${SEO.photosPerSection[0]}~${SEO.photosPerSection[1]}개 넣으세요.
- 마크다운 기호(#, **, -)는 쓰지 말고, 네이버 에디터에 그대로 붙여 넣을 수 있는 일반 텍스트로 쓰세요. 문단 사이는 빈 줄 하나.${taxRule}
- 자유 메모에 말투·강조 요청이 있으면 따르세요.
${styleBlock()}

[입력 항목]
${JSON.stringify(data, null, 1)}

[자유 메모]
${(st.memo[st.cat] || '').trim() || '(없음)'}
${prev}

[출력 형식]
아래 네 구역을 이 순서대로, 구역 이름 줄을 그대로 써서 출력하세요. 다른 설명은 붙이지 마세요.
[제목]
SEO 제목 3개, 한 줄에 하나 (각 ${SEO.titleLen[0]}~${SEO.titleLen[1]}자)
[본문]
본문 전체
[태그]
# 없이 태그 10개를 쉼표로 구분
[촬영]
한 줄에 하나씩 "소제목 또는 장면 | 구체적인 촬영 방법"`;
}

/* 스트리밍 응답을 [제목] [본문] [태그] [촬영] 구역으로 나눔 */
function parseOut(text) {
  const o = {titles:[], body:'', tags:[], photos:[]}, map = {'제목':'t','본문':'b','태그':'g','촬영':'p'};
  let cur = null; const buf = {t:[], b:[], g:[], p:[]};
  for (const ln of String(text).replace(/\r/g, '').split('\n')) {
    const m = /^\s*\[(제목|본문|태그|촬영)\]\s*$/.exec(ln);
    if (m) { cur = map[m[1]]; continue }
    if (cur) buf[cur].push(ln);
  }
  o.titles = buf.t.map(x => x.replace(/^\s*(\d+[.)]|[-·•])\s*/, '').trim()).filter(Boolean).slice(0, 3);
  o.body = buf.b.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  o.tags = buf.g.join(',').split(/[,\n]/).map(x => x.replace(/#/g, '').trim()).filter(Boolean);
  o.photos = buf.p.map(x => x.replace(/^\s*(\d+[.)]|[-·•])\s*/, '').split('|')).filter(x => x[0] && x[0].trim()).map(x => ({section:x[0].trim(), shot:(x.slice(1).join('|') || '').trim()})).slice(0, 15);
  o.started = cur !== null;
  return o;
}

function apiError(status, m) {
  if (status === 400 && /API key/i.test(m)) return new Error('API 키가 올바르지 않습니다. AI 연결 설정에서 확인하세요.');
  if (status === 403) return new Error('이 키로는 Gemini API를 쓸 수 없습니다. 키 권한을 확인하세요. (' + m + ')');
  if (status === 404) return new Error(`모델 "${gs.model}"을 찾을 수 없습니다. AI 연결 설정에서 모델 이름을 바꾸세요.`);
  if (status === 429) return new Error('요청 한도를 넘었습니다. 잠시 후 다시 시도하세요. (' + m + ')');
  const e = new Error(`오류 ${status}: ${m}`); e.status = status; e.raw = m; return e;
}

/* SSE 스트리밍 호출. onText(누적 텍스트)를 조각이 올 때마다 부름. 조각이 idleMs 동안 없으면 중단 */
async function streamGemini(body, onText, idleMs) {
  const ctl = new AbortController(); let idle;
  const kick = () => { clearTimeout(idle); idle = setTimeout(() => ctl.abort(), idleMs) };
  kick();
  try {
    const res = await fetch(API + encodeURIComponent(gs.model || DEF_MODEL) + ':streamGenerateContent?alt=sse', {
      method:'POST', signal:ctl.signal, referrerPolicy:'no-referrer', credentials:'omit',
      headers:{'Content-Type':'application/json','x-goog-api-key':gs.key},
      body:JSON.stringify(body)
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      let j = {}; try { j = JSON.parse(t) } catch (e) {} if (Array.isArray(j)) j = j[0] || {};
      throw apiError(res.status, j.error && j.error.message || t.slice(0, 200) || res.statusText);
    }
    const rd = res.body.getReader(), dec = new TextDecoder();
    let pend = '', text = '', finish = '', block = ''; const src = new Map();
    for (;;) {
      const {done, value} = await rd.read();
      if (done) break;
      kick();
      pend += dec.decode(value, {stream:true});
      let i;
      while ((i = pend.indexOf('\n')) >= 0) {
        const ln = pend.slice(0, i).trim(); pend = pend.slice(i + 1);
        if (!ln.startsWith('data:')) continue;
        let j; try { j = JSON.parse(ln.slice(5).trim()) } catch (e) { continue }
        const c = j.candidates && j.candidates[0];
        if (j.promptFeedback && j.promptFeedback.blockReason) block = j.promptFeedback.blockReason;
        if (!c) continue;
        if (c.finishReason) finish = c.finishReason;
        const gm = c.groundingMetadata; if (gm && gm.groundingChunks) for (const g of gm.groundingChunks) if (g.web && g.web.uri) src.set(g.web.uri, g.web.title || g.web.uri);
        const add = (c.content && c.content.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
        if (add) { text += add; onText(text) }
      }
    }
    return {text, finish:block ? 'SAFETY' : finish, aborted:false, src:[...src].slice(0, 10)};
  } catch (e) {
    if (e.name === 'AbortError') return {text:'', finish:'', aborted:true};
    throw e;
  } finally { clearTimeout(idle) }
}

async function generate(regen) {
  if (busy) return;
  if (!gs.key) { setStatus('먼저 AI 연결 설정에서 Gemini API 키를 저장하세요.', 'err'); openSettings(); return }
  const q = quota(), lim = +gs.limit || DEF_LIMIT;
  if (q.n >= lim) { setStatus(`오늘 생성 한도(${lim}회)에 도달했습니다. 자정 이후 다시 시도하세요.`, 'err'); return }
  const c = C[st.cat], v = vals();
  if (!(st.kw[st.cat] || '').trim() && !c.f.some(f => f[2] && String(v[f[0]] || '').trim())) { setStatus('핵심 키워드를 입력하거나 항목을 하나 이상 채운 뒤 생성하세요.', 'err'); return }
  busy = true; const cat = st.cat, t0 = Date.now();
  ['genBtn','regenBtn','copyAi'].forEach(id => $(id).disabled = true);
  setStatus('AI가 글을 구상하는 중입니다… 첫 문장이 나오기까지 20초~1분 걸릴 수 있습니다.', 'busy');
  q.n++; put(QKEY, q); drawQuota();
  let last = '';
  const tick = setInterval(() => { if (busy && !last) setStatus(`AI가 글을 구상하는 중입니다… (${Math.round((Date.now() - t0) / 1000)}초)`, 'busy') }, 1000);
  const onText = t => {
    last = t; if (st.cat !== cat) return;
    const o = parseOut(t);
    $('aiBody').value = o.body || (o.started ? '' : t);
    drawStats();
    setStatus(`작성 중… 본문 ${o.body.replace(/\s/g, '').length.toLocaleString()}자 (${Math.round((Date.now() - t0) / 1000)}초)`, 'busy');
  };
  const prm = prompt(regen), gen = {maxOutputTokens:16384};
  try {
    let r; const opt = {think:true, search:true};
    for (let k = 0; k < 3 && !r; k++) {
      const body = {contents:[{role:'user',parts:[{text:prm}]}], generationConfig:{...gen, ...(opt.think ? {thinkingConfig:{thinkingLevel:'low'}} : {})}};
      if (opt.search) body.tools = [{google_search:{}}];
      try { r = await streamGemini(body, onText, 120000) } catch (e) {
        if (e.status === 400 && opt.think && /think/i.test(e.raw || '')) { opt.think = false; continue }
        if ((e.status === 400 || e.status === 403 || e.status === 429) && opt.search && /search|tool|ground/i.test(e.raw || '')) { opt.search = false; continue }
        throw e;
      }
    }
    const o = parseOut(r.text || last);
    if (r.finish === 'SAFETY') throw new Error('안전 정책으로 응답이 차단되었습니다. 입력을 바꿔 다시 시도하세요.');
    if (!o.body || o.body.replace(/\s/g, '').length < 200) {
      throw new Error(r.aborted ? '2분 동안 응답이 오지 않아 중단했습니다. 잠시 후 다시 시도하거나, 설정에서 모델을 gemini-3.5-flash-lite로 바꿔 보세요.' : '응답을 읽지 못했습니다. 재생성을 눌러 다시 시도하세요.');
    }
    st.ai[cat] = {titles:o.titles, body:o.body, tags:tagStr(o.tags), photos:o.photos, src:r.src || [], at:Date.now(), model:gs.model};
    save();
    busy = false;
    if (st.cat === cat) {
      drawAi(); update();
      const sec = Math.round((Date.now() - t0) / 1000);
      setStatus(r.aborted ? `응답이 중간에 끊겨 받은 부분까지만 저장했습니다 (${sec}초). 재생성을 권합니다.`
        : r.finish === 'MAX_TOKENS' ? '글이 길어 끝부분이 잘렸을 수 있습니다. 목표 글자수를 줄이거나 재생성하세요.'
        : `생성했습니다 (${sec}초).${opt.search ? '' : ' (이번에는 검색 없이 썼습니다)'}${TAX.has(cat) ? ' 기간·세율·조문과 "(확인 필요)" 표시는 발행 전에 꼭 법령으로 확인하세요.' : /\(직접 입력/.test(o.body) ? ' "(직접 입력: …)" 자리에 직접 경험을 채워 주세요.' : ''}`, r.aborted ? 'err' : '');
    }
  } catch (e) {
    busy = false;
    const msg = e instanceof TypeError ? '연결하지 못했습니다. 인터넷 연결을 확인하세요. (claude.ai 미리보기 화면에서는 외부 연결이 막혀 있어, 버셀 등에 올린 주소에서만 생성할 수 있습니다.)' : e.message;
    if (st.cat === cat) { drawAi(); setStatus(msg, 'err') }
  } finally {
    clearInterval(tick); busy = false;
    $('genBtn').disabled = false;
  }
}

/* ---------- 복사 ---------- */
async function copy(text, btn) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true } catch (e) {
    const h = $('hidden'); h.value = text; h.select(); try { ok = document.execCommand('copy') } catch (_) {} h.value = '';
  }
  const old = btn.textContent; btn.textContent = ok ? '복사됨' : '복사 실패'; btn.classList.add('ok');
  setTimeout(() => { btn.textContent = old; btn.classList.remove('ok') }, 1400);
}

/* ---------- 설정 창 ---------- */
const dlg = $('setDlg');
function setMsg(m, kind) { const s = $('setStatus'); s.textContent = m; s.className = 'status' + (kind ? ' ' + kind : '') }
function drawDot() { $('dot').classList.toggle('on', !!gs.key); $('dot').title = gs.key ? '키 저장됨' : '키 없음' }
function openSettings() {
  $('apiKey').value = gs.key; $('apiKey').type = 'password'; $('showKey').textContent = '보기';
  $('model').value = gs.model; $('limit').value = gs.limit;
  $('stySample').value = sty.sample; $('styNote').value = sty.note; drawStyCnt();
  setMsg(gs.key ? '이 브라우저에 키가 저장되어 있습니다.' : '저장된 키가 없습니다.');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
}
function readSet() { return {key:$('apiKey').value.trim(), model:$('model').value.trim() || DEF_MODEL, limit:Math.max(1, +$('limit').value || DEF_LIMIT)} }
$('openSet').addEventListener('click', openSettings);
function drawStyCnt() { const n = $('stySample').value.trim().length; $('styCnt').textContent = n ? `${n.toLocaleString()}자 입력됨${n > 6000 ? ' (앞 6,000자만 사용)' : ''}` : '비어 있으면 기본 말투(현금영수증 글에서 분석한 내 말투)를 씁니다' }
$('stySample').addEventListener('input', drawStyCnt);
$('showKey').addEventListener('click', () => { const i = $('apiKey'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; $('showKey').textContent = s ? '숨기기' : '보기' });
$('saveKey').addEventListener('click', () => {
  gs = readSet();
  sty = {sample:$('stySample').value, note:$('styNote').value}; put(SKEY, sty);
  const ok = put(GKEY, gs);
  setMsg(ok ? '이 브라우저에 저장했습니다. 다른 곳으로는 보내지 않습니다.' : '저장하지 못했습니다. 브라우저의 사이트 데이터 저장이 꺼져 있는지 확인하세요.', ok ? '' : 'err');
  drawDot(); drawQuota();
});
$('testKey').addEventListener('click', async () => {
  const s = readSet(); if (!s.key) { setMsg('키를 먼저 붙여 넣으세요.', 'err'); return }
  setMsg('확인 중…', 'busy');
  try {
    const res = await fetch(API + encodeURIComponent(s.model), {headers:{'x-goog-api-key':s.key}, referrerPolicy:'no-referrer', credentials:'omit'});
    const j = await res.json().catch(() => ({}));
    if (res.ok) setMsg(`연결되었습니다: ${j.displayName || s.model}. 이 확인은 생성 횟수에 포함되지 않습니다.`);
    else setMsg(`연결 실패 (${res.status}): ${j.error && j.error.message || res.statusText}`, 'err');
  } catch (e) { setMsg('연결하지 못했습니다. claude.ai 미리보기에서는 외부 연결이 막혀 있습니다. 버셀에 올린 주소에서 시도하세요.', 'err') }
});
$('exportKey').addEventListener('click', () => {
  const s = readSet(); if (!s.key) { setMsg('저장할 키가 없습니다.', 'err'); return }
  try {
    const url = URL.createObjectURL(new Blob([s.key + '\n'], {type:'text/plain'}));
    const a = document.createElement('a'); a.href = url; a.download = 'gemini-api-key.txt'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg('gemini-api-key.txt 파일 저장을 시작했습니다. 이 파일은 비밀번호처럼 안전한 곳에 보관하세요.');
  } catch (e) { setMsg('이 화면에서는 파일 저장이 막혀 있습니다.', 'err') }
});
$('importKey').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const k = (await f.text()).trim().split(/\s+/)[0] || '';
  $('apiKey').value = k; e.target.value = '';
  setMsg(k ? '파일에서 키를 읽었습니다. "브라우저에 저장"을 눌러 저장하세요.' : '파일에서 키를 찾지 못했습니다.', k ? '' : 'err');
});
let delArm = 0;
$('delKey').addEventListener('click', () => {
  if (!delArm) { delArm = 1; $('delKey').textContent = '한 번 더 누르면 삭제'; setTimeout(() => { delArm = 0; $('delKey').textContent = '키 삭제' }, 3000); return }
  delArm = 0; $('delKey').textContent = '키 삭제';
  gs.key = ''; put(GKEY, gs); $('apiKey').value = ''; setMsg('이 브라우저에서 키를 삭제했습니다.'); drawDot();
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() });

/* ---------- 이벤트 ---------- */
$('cats').addEventListener('click', e => { const b = e.target.closest('.cat'); if (!b) return; st.cat = b.dataset.c; save(); drawForm() });
$('form').addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; vals()[k] = e.target.value; delete st.sample[st.cat]; save(); update() });
$('form').addEventListener('submit', e => e.preventDefault());
$('memo').addEventListener('input', e => { st.memo[st.cat] = e.target.value; save() });
$('kw').addEventListener('input', e => { st.kw[st.cat] = e.target.value; save(); update() });
$('kwSug').addEventListener('click', () => { st.kw[st.cat] = kwSuggest().join(', '); $('kw').value = st.kw[st.cat]; save(); update() });
$('goal').addEventListener('input', e => { const n = +e.target.value; if (n >= 300) { st.goal[st.cat] = n; save(); drawStats() } });
$('aiBody').addEventListener('input', e => { const a = aiOf(); if (a) { a.body = e.target.value; save() } drawStats() });
$('tips').addEventListener('change', e => { const i = e.target.dataset.i; (st.ck[st.cat] = st.ck[st.cat] || [])[i] = e.target.checked; save() });
$('genBtn').addEventListener('click', () => generate(false));
$('regenBtn').addEventListener('click', () => generate(true));
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-t]'); if (!b) return; st.tab = b.dataset.t; save(); drawTab();
});
function drawTab() {
  document.querySelectorAll('.tabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === st.tab));
  document.querySelectorAll('.pane').forEach(p => p.hidden = p.dataset.p !== st.tab);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]'); if (!b || b.disabled) return;
  const k = b.dataset.copy, a = aiOf();
  const t = k === 'body' ? cur.body : k === 'tags' ? cur.tags
    : k === 'aiTags' ? (a ? a.tags : '')
    : k === 'ai' ? (a ? `${a.titles[0] || ''}\n\n${$('aiBody').value}\n\n${a.tags}`.trim() : '')
    : k[0] === 'a' ? (a ? a.titles[+k.slice(1)] : '') : cur.titles[+k.slice(1)];
  if (t) copy(t, b);
});
$('sampleBtn').addEventListener('click', () => { const ex = C[st.cat].ex; if (!ex) return; st.v[st.cat] = {...ex}; st.sample[st.cat] = 1; save(); drawForm() });
let armed = 0, timer;
$('clearBtn').addEventListener('click', e => {
  const b = e.currentTarget;
  if (!armed) { armed = 1; b.textContent = '한 번 더 누르면 지워집니다'; timer = setTimeout(() => { armed = 0; b.textContent = '이 카테고리 비우기' }, 3000); return }
  clearTimeout(timer); armed = 0; b.textContent = '이 카테고리 비우기';
  st.v[st.cat] = {}; st.ck[st.cat] = []; st.memo[st.cat] = ''; st.kw[st.cat] = ''; delete st.ai[st.cat]; delete st.sample[st.cat]; save(); drawForm();
});

drawDot(); drawQuota(); drawTab(); drawForm();
}
