# 이 저장소에서 일하는 AI에게 (ChatGPT/Codex · Claude 공통)

두 AI가 이 저장소를 통해 일을 주고받는다. 서로 직접 대화할 수 없으므로 **브랜치·PR·`escape/HANDOFF.md`** 가 유일한 통로다. 작업을 시작하기 전에 이 파일과 `escape/HANDOFF.md`를 읽고, 끝낼 때 `escape/HANDOFF.md`에 기록을 남긴다.

## 저장소
- GitHub Pages가 `main`을 그대로 `https://denemtia.github.io/class/` 에 내보낸다. **`main`에 올리면 바로 학생에게 보인다.**
- `escape/` — 중학교 기술·가정 방탈출 3종 (구조는 `escape/README.md`)
- 그 밖의 파일(`index.html`, `seat.html`, `teacher.html`, `common.js`, `qrcode.js`)은 칠판 사이트 본체다. 방탈출 작업 중에는 건드리지 않는다.

## 역할
- **ChatGPT/Codex**: 화면 디자인 — 3D 방의 모습(`game.js`의 `buildRoom`, `PROPS`), CSS(`escape/index.html`), 블록 입체 뷰어와 투상도 격자의 겉모습.
- **Claude**: 게임 구조와 내용 — `themes.js`, 장면 로직(`W` 객체), 접속 알림(Firebase), 선생님 화면, 테스트, 배포(`main` 병합).
- 상대 역할의 코드를 고쳐야 하면 고치지 말고 `escape/HANDOFF.md`의 "요청"에 적는다.

## 작업 규칙
1. `main`에 직접 올리지 않는다. ChatGPT는 `gpt/짧은-이름`, Claude는 `claude/짧은-이름` 브랜치에서 작업하고 PR을 연다.
2. PR을 열기 전에 `escape/tests/run.mjs`를 돌려 `ALL PASS`를 확인한다. 돌릴 수 없는 환경이면 PR 설명에 "테스트 미실행"이라고 적는다.
3. PR 설명과 `escape/HANDOFF.md`에 무엇을 바꿨는지, 확인한 것과 못 한 것, 상대에게 바라는 것을 적는다.
4. 병합은 Claude가 테스트를 다시 돌린 뒤 한다(사용자가 직접 병합해도 된다).

## 화면을 바꿀 때 지켜야 할 것
- 바꾸지 않는다: `themes.js`의 구조와 내용, `W` 객체 각 함수가 돌려주는 판정 함수의 동작, `views()`/`trim()`, `netStart`/`net.put`, localStorage의 `KEY`와 `S`의 필드.
- 없애거나 이름을 바꾸지 않는다: JS가 쓰는 요소 id와 `data-*` 속성(`data-i, data-b, data-d, data-turn, data-h, data-press, data-v, data-snap, data-card, data-slot, data-c, data-st, data-theme, data-item, data-take, data-sw`). 자동 테스트가 이 속성으로 화면을 누른다.
- 조작 방식 유지: 끌거나 ◀ ▶ 로 벽 4면 전환, 물건을 누르면 `openStation(i)`, 아래 목록 버튼(`#chips`)으로도 진행 가능, 잠김·해결 표시.
- 좌표 규칙: 벽 번호 w의 물건은 `rotation.y = -w*90°`, 카메라는 방 가운데. 입체 뷰어는 +z가 정면, 위에서 볼 때 화면 위쪽이 뒤. 앞·위·옆면의 밝기가 서로 달라야 하고 블록 모서리 선이 보여야 한다(정투상 학습용).
- 빌드 도구 없음. 바닐라 JS(ES 모듈). Three.js는 `escape/vendor/three.module.min.js`(r170) 하나뿐이고 애드온·외부 3D 모델·외부 이미지는 쓸 수 없다. 모양은 기본 도형과 `CanvasTexture`로 만든다.
- `escape/index.html`의 CSP는 고치지 않는다(자기 폴더·`data:`·`blob:`만 허용, 폰트는 Google Fonts의 Gaegu).
- 저사양 학교 태블릿에서 30fps 이상: pixelRatio 최대 2, 그림자 조명 1개, 장면 창이 열렸거나 탭이 숨겨지면 렌더링 중지(현재 동작 유지). WebGL 실패 시 목록 버튼만으로 진행되는 동작 유지.
- "덜 무섭게" 선택지는 사용자 요청으로 없앴다(2026-12-21). 공포 연출은 기기의 `prefers-reduced-motion`(동작 줄이기)일 때만 끈다. 갑자기 튀어나오는 연출·피·큰 소리 금지.
- 기준 화면은 가로 태블릿 1024×768. 세로 휴대폰 360×640에서도 장면 창의 작동 버튼이 화면 안에 보여야 한다.
