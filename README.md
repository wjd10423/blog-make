# 네이버 블로그 글 작성 도우미

순수 HTML/CSS/JavaScript로 만든 정적 웹앱입니다. 빌드 과정이 없습니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| index.html | 화면 구조 |
| style.css | 디자인 |
| app.js | 카테고리·입력 항목, 초안, Gemini 호출, 글자수·키워드 밀도, 생성 횟수 |
| vercel.json | 버셀 배포 설정 (보안 헤더 포함) |

## 버셀에 올리기

1. 이 폴더를 GitHub 저장소에 올립니다.
2. vercel.com → Add New → Project → 저장소 선택
3. Framework Preset은 **Other**, Build Command와 Output Directory는 비워 둔 채 Deploy

또는 터미널에서 이 폴더로 이동해 `npx vercel` → 안내대로 진행 → `npx vercel --prod`

## AI 연결

- 화면 오른쪽 위 **AI 연결 설정**에서 Gemini API 키를 붙여 넣고 **브라우저에 저장**을 누릅니다.
- 키는 코드나 서버에 들어 있지 않고, 사용하는 브라우저의 localStorage에만 저장됩니다.
- 글 생성 시 키는 Google Gemini API(generativelanguage.googleapis.com)로만 전송됩니다.
  vercel.json의 Content-Security-Policy가 그 외 주소로의 통신을 브라우저 차원에서 막습니다.
- **키 백업 파일로 저장**을 누르면 `gemini-api-key.txt`로 내려받을 수 있고, 다른 PC에서는 **백업 파일 불러오기**로 넣을 수 있습니다.
- 모델 기본값은 `gemini-3.8-flash`이며 설정 창에서 바꿀 수 있습니다.

## 참고

- 일일 생성 횟수는 이 브라우저 기준이며, 내 컴퓨터 날짜가 바뀌면(자정) 0으로 돌아갑니다. 실제 Google 쪽 한도와는 별개인 표시용 카운터입니다.
- 글자수는 `[사진: …]` 줄을 빼고 계산합니다. 키워드 밀도 = 키워드 등장 횟수 × 키워드 글자수 ÷ 본문 글자수(모두 공백 제외).
