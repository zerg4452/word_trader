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
