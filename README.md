# Word Trader 🪙

영어 문장 **경매** 학습 게임 — Google Apps Script 웹앱. 중학교 저학년 대상.

각 팀이 만든 영어 문장(문법적으로 맞거나 틀린)을 경매로 사고판다. 더 이상 입찰이 없으면 최고 입찰팀이 "이 문장 맞나? 틀렸나?"를 맞히고, 정답이면 문장을 소유한다. 낙찰 금액은 그 문장을 만든 팀에게 간다. 먼저 **8문장**을 모은 팀이 우승.

## 규칙 요약
- 경매: $100 시작, $10씩 호가, 상한 $1500
- 돈은 정/오 무관 항상 입찰팀 → 제공팀으로 이동, 소유권만 정답일 때 이전
- 시작 자금 $1800(설정 가능), 팀 잔액은 비공개
- 8문장 먼저 도달 시 즉시 우승 / 소진 시 최고 자금팀 우승

## 문서
- [설계 문서](docs/superpowers/specs/2026-06-09-word-trader-design.md)

## 상태
구현 완료 · Google Apps Script 웹앱으로 배포·동작 확인.

## 구조
- `src/Code.js` — 서버(웹앱 진입 + Google Sheets CRUD)
- `src/gameLogic.html` — 순수 게임 로직(브라우저 + `node:test` 공유)
- `src/index.html` `styles.html` `app.html` `home.html` `setup.html` `play.html` `result.html` — UI
- `test/` — `node --test`로 로직 단위 테스트(15케이스)
- `docs/superpowers/` — 설계 스펙 + 구현 계획

## 개발
```bash
node --test          # 게임 로직 테스트
```
GAS 배포: `src/` 파일을 Apps Script 에디터에 붙여넣거나 `clasp push` (HTML 파일명은 대소문자 정확히 — 특히 `gameLogic`).

## 고정 Google Sheet 사용

수업 전에 하나의 고정 스프레드시트를 준비하고, 배포된 앱은 항상 그 시트를 데이터베이스로 사용합니다.

1. Google Sheet를 만들고 `Games`, `Teams`, `Sentences` 탭을 준비합니다.
2. `src/Code.js`의 `DB_SPREADSHEET_ID`에 스프레드시트 ID를 넣거나, Apps Script의 Script Properties에 `WT_DB_ID` 값으로 스프레드시트 ID를 저장합니다.
3. 기존 게임 구조 그대로 각 탭에 데이터를 입력합니다.

`Games`
```text
id | name | startMoney | winTarget | status | createdAt
g-class-1 | 3반 Word Trader | 1800 | 8 | setup | 2026-06-13T00:00:00.000Z
```

`Teams`
```text
gameId | teamId | name | color | emoji | money | ownedCount
g-class-1 | t1 | Red | #f87171 | 🍎 | 1800 | 0
g-class-1 | t2 | Blue | #3b82f6 | 💧 | 1800 | 0
```

`Sentences`
```text
gameId | sentenceId | text | providerTeamId | status | ownerTeamId | soldPrice
g-class-1 | s1 | I goes to school. | t1 | pool | |
g-class-1 | s2 | She likes apples. | t2 | pool | |
```

`gameId`는 세 탭에서 같은 값을 사용해야 하고, `Sentences.providerTeamId`는 `Teams.teamId` 중 하나여야 합니다.
