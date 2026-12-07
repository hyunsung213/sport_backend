# 코니(Cony) v1 Backend — `sport_backend`

> 회원제 배드민턴 소셜 매칭 플랫폼 **코니(Cony) 1차 버전(sport)** 의 Express · Sequelize(PostgreSQL) REST API 서버입니다.

## 한눈에 보기

- **해결 문제**: 배드민턴 대관 게임을 날짜·장소별로 모집하고, 5인 확정 시 2인 복식 팀·대진표를 자동으로 편성하며, 경기 결과를 Elo 레이팅으로 반영하는 운영 흐름을 서버 API로 자동화합니다.
- **핵심 기능**: 이메일·카카오·구글 OAuth 로그인(JWT), 장소·옵션·안내 노트·사진 업로드 관리, 게임 모집·참가 확정·관심 게임, 5인 확정 시 10팀 5경기 자동 대진 편성, 경기 종료 시 복식 Elo 레이팅(K=20) 자동 갱신, 미결제 신청 10분 경과 시 자동 취소 스케줄러.
- **버전 구분 (v1 vs v2)**:
  - **v1 (`sport_backend` · `sport_client`, 2025.06–07)**: 회원가입·소셜 로그인, 역할별 권한(매니저·서포터·슈퍼매니저), 5인 자동 대진 편성, Elo 레이팅을 포함한 회원제 버전입니다. *(이 저장소)*
  - **v2 (`cony_backend` · `cony_client`, 2025.11)**: 실제 운영에 맞춰 비회원 신청·입금 확인 승인·문자(Solapi)·디스코드 알림 중심으로 단순화해 새로 작성한 운영 버전입니다.
- **관련 저장소**:
  - v1 프론트엔드: [sport_client](https://github.com/hyunsung213/sport_client)
  - v2 백엔드 / 프론트엔드: [cony_backend](https://github.com/hyunsung213/cony_backend) · [cony_client](https://github.com/hyunsung213/cony_client)

## 아키텍처 & 디렉터리 구조

Node.js(Express 5)와 Sequelize ORM(PostgreSQL, SSL)을 기반으로 `routes → controllers → services → models` 계층으로 구성되어 있습니다. 서버 기동 시 `sequelize.sync({ alter: true })`로 스키마를 동기화하고, `node-cron` 스케줄러가 백그라운드에서 미확정 신청을 정리합니다.

```text
sport_backend/
├── app.js                          # Express 앱 진입점, CORS/정적 파일/라우터 연결, DB 동기화
├── seed.js                         # 개발용 샘플 데이터 시드 스크립트
├── config/
│   └── db.js                       # Sequelize PostgreSQL(SSL) 연결 설정
├── middleware/
│   └── auth.js                     # Bearer JWT 검증 미들웨어 (authenticateToken)
├── models/                         # 11개 Sequelize 모델 및 연관관계 정의
│   ├── index.js
│   ├── user.js                     # 회원 및 역할 플래그(isManager/isSupporter/isSuperManager)
│   ├── place.js                    # 구장(장소) 정보
│   ├── option.js                   # 구장 편의 옵션 (화장실·샤워실·주차·셔틀콕·실내)
│   ├── note.js                     # 구장 안내 노트 (오시는 길·주차·흡연·스트링 등)
│   ├── photo.js                    # 구장 사진 URL
│   ├── game.js                     # 배드민턴 게임 일정·정원·비용·진행/종료 상태
│   ├── participation.js            # 게임 참가 신청 및 결제 확정(isConfirmed)
│   ├── interest.js                 # 관심 게임(즐겨찾기)
│   ├── rate.js                     # 사용자 Elo 레이팅 점수
│   ├── team.js                     # 2인 복식 팀 (playerA, playerB)
│   └── match.js                    # 개별 복식 경기 점수·승리팀·MVP
├── routes/                         # 도메인별 Express 라우터 (12개)
│   ├── auth.js                     # 이메일·카카오·구글 로그인/가입, JWT 검증
│   ├── user.js
│   ├── place.js
│   ├── option.js
│   ├── note.js
│   ├── photo.js                    # multer 디스크 업로드 설정 포함
│   ├── game.js
│   ├── participation.js
│   ├── interest.js
│   ├── rate.js
│   ├── team.js
│   └── match.js
├── controllers/                    # 라우터별 요청/응답 처리 핸들러 (11개)
├── services/
│   ├── gameService.js              # 5인 확정 시 10팀·5경기 복식 대진 자동 생성
│   └── rateService.js              # Elo 레이팅(K=20) 계산 및 갱신
├── scheduler/
│   └── autoCancelUnpaid.js         # 1분 주기로 10분 경과 미확정 신청 자동 삭제
├── uploads/                        # multer 업로드 이미지 저장 경로 (.gitkeep 유지)
└── .env.example                    # 환경변수 예시 파일
```

## 주요 기능

### 1. 인증 · 회원 관리 (`routes/auth.js`, `controllers/userController.js`)
- 이메일 회원가입 시 `bcrypt`(saltRounds=10)로 비밀번호를 해싱해 저장하며, 로그인·가입 시 7일 만료 JWT를 발급합니다.
- Kakao OAuth(`GET /auth/kakao`)와 Google OAuth(`GET /auth/google`) 인가 코드를 받아 사용자 계정을 조회·생성하고, 신규 소셜 가입자는 추가 프로필 입력(`PUT /users/social`)으로 이어집니다.
- 회원가입·프로필 생성 API에서는 역할 플래그(`isManager`, `isSupporter`, `isSuperManager`)를 요청 본문에서 받지 않고 기본값 `false`로 고정하며, 조회 API에서는 `password` 컬럼을 응답에서 제외합니다.

### 2. 구장 · 편의 옵션 · 안내 노트 · 사진 관리 (`place`, `option`, `note`, `photo`)
- 장소 관리자가 구장 정보(`Place`), 5가지 편의 옵션(`Option`), 안내 사항(`Note`)을 등록·수정합니다.
- `multer` 디스크 스토리지로 구장 사진을 `uploads/` 디렉터리에 저장하고 `/uploads` 정적 경로로 제공합니다.

### 3. 게임 탐색 · 참가 확정 · 관심 게임 (`game`, `participation`, `interest`)
- `GET /games/date`로 기간(`startDate`, `endDate`)에 맞는 게임 목록을 시간 오름차순으로 조회하며, 구장 정보·옵션·사진·참가자 레이팅을 함께 반환합니다.
- `POST /participations`에서 확정 인원 수 기반 정원 초과와 중복 신청을 차단하고, `PUT /participations/confirm`으로 참가를 확정합니다.
- 로그인 회원은 관심 게임 등록·해제·목록 조회(`/interests`)를 이용할 수 있습니다.

### 4. 5인 자동 대진 편성 & Elo 레이팅 갱신 (`services/gameService.js`, `services/rateService.js`)
- `confirmParticipationPayment` 이후 확정 참가자가 5명이 되면 `updateGameProceedStatus`가 게임 상태를 진행 중(`isProceed = true`)으로 전환하고, 5명의 조합으로 2인 팀 10개와 복식 5경기(`Match`)를 자동 생성합니다.
- 서포터는 `GET /games/supporter`로 담당 게임을 조회하고 `PUT /matches/:matchId`로 경기별 점수·승리 팀·MVP를 기록합니다.
- `PUT /games/end/:id`로 게임을 종료하면 각 경기의 두 팀 평균 레이팅을 기준으로 Elo 공식(`K=20`)을 적용해 출전 선수 4명의 `Rate`를 순차적으로 갱신합니다.

### 5. 미결제 신청 자동 취소 스케줄러 (`scheduler/autoCancelUnpaid.js`)
- `node-cron`이 매 1분(`*/1 * * * *`)마다 실행되어 생성 후 10분이 지나도 `isConfirmed`가 `false`인 `Participation` 레코드를 자동 삭제합니다.

## API 엔드포인트 요약

| Prefix | 주요 엔드포인트 | 설명 |
| --- | --- | --- |
| `/auth` | `POST /signup`, `POST /login`, `POST /logout`, `GET /me`, `GET /kakao`, `GET /google` | 이메일·소셜 인증 및 JWT 발급·조회 |
| `/users` | `POST /`, `PUT /social`, `GET /my`, `GET /supporters`, `GET /`, `GET /:id`, `PUT /edit`, `DELETE /:id` | 사용자 프로필·서포터 조회 및 수정 |
| `/places` | `POST /`, `GET /`, `GET /my`, `GET /:id`, `PUT /:id`, `DELETE /:id` | 구장 등록·조회·수정·삭제 |
| `/options` | `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `DELETE /:id` | 구장 편의 옵션 CRUD |
| `/notes` | `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `DELETE /:id` | 구장 안내 노트 CRUD |
| `/photos` | `POST /places/:placeId`, `GET /places/:placeId/photos`, `DELETE /:photoId` | 구장 사진 업로드·조회·삭제 |
| `/games` | `POST /`, `GET /`, `GET /date`, `GET /supporter`, `GET /:id`, `PUT /end/:id`, `PUT /:id`, `DELETE /:id` | 게임 관리·기간 필터·서포터 조회·종료 및 Elo 갱신 |
| `/participations` | `POST /`, `PUT /confirm`, `DELETE /`, `GET /my`, `GET /game/:gameId` | 게임 참가 신청·확정·취소 및 목록 조회 |
| `/interests` | `POST /`, `DELETE /:gameId`, `GET /my` | 관심 게임 등록·해제·목록 조회 |
| `/rates` | `GET /`, `GET /:userId`, `POST /`, `PUT /:userId` | Elo 레이팅 조회·생성·수정 |
| `/teams` | `POST /`, `GET /`, `GET /:teamId` | 복식 팀 생성·조회 |
| `/matches` | `POST /`, `GET /`, `GET /:matchId`, `PUT /:matchId` | 복식 경기 생성·조회·점수/MVP 기록 |

## 기술 스택

`Node.js` · `Express 5` · `Sequelize` · `PostgreSQL` · `JWT` · `bcrypt` · `multer` · `node-cron` · `axios`

## 환경변수 및 실행 방법

### 1. 환경변수 설정

`.env.example`을 복사해 `.env` 파일을 생성하고 값을 입력합니다.

```bash
cp .env.example .env
```

| 변수명 | 설명 |
| --- | --- |
| `PORT` | 서버 실행 포트 (기본값 `3001`) |
| `FRONT_SERVER` | CORS 허용 프론트엔드 주소 (예: `http://localhost:3000`) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL 데이터베이스 이름·계정·비밀번호 |
| `DB_HOST`, `DB_PORT`, `DB_DIALECT` | PostgreSQL 호스트·포트·방언 (기본값 `postgres`) |
| `JWT_SECRET` | JWT 서명 및 검증용 비밀 키 |
| `KAKAO_APP_KEY`, `KAKAO_REDIRECT_URI` | 카카오 OAuth REST API 키 및 리다이렉트 URI |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | 구글 OAuth 클라이언트 정보 및 리다이렉트 URI |

### 2. 의존성 설치 및 실행

```bash
npm install

# 개발 서버 실행 (nodemon)
npm run dev

# 프로덕션 서버 실행
npm start

# (선택) 개발용 샘플 데이터 시드 (기존 테이블 재생성 주의)
npm run seed
```
