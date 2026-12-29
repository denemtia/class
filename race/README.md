# 기술 파티 (race/)

수송 기술 + 정보 통신 기술 단체 참여 게임(중3, 쉬움), 마리오 파티 방식.
선생님 화면 `race/host.html`(프로젝터) · 학생은 QR로 `race/?room=코드`.

- 한 판 = 미니게임 5개(무작위). 게임마다 준비 3초 → 설명 8초 → 게임 1분 → 결과 6초(마지막 카트는 6분 = 3라운드 × 2분). 마지막 게임은 늘 실시간 레이싱. 게임 순위 점수(1등 10·2등 8·3등 6…)를 모아 1등.
- 미니게임 22개: `games2d.js`·`games2d_b.js`(2D), `games3d.js`·`games3d_b.js`(1인칭 3D, three.js는 `../escape/vendor`). 3D 모형·조종석은 `models.js`, 배경 그림은 `img/`. 목록·시간표는 `party.js`. 문제 은행 `qs.js`(매번 무작위).
- 기록은 방탈출과 같은 `escape/<코드>/<uid>` 자리(규칙 추가 없음). 선생님 화면이 자기 uid 자리에 `host:true, party:1, plan, t0, tot`를 쓰고 학생은 시간표를 따라간다.
- 시험: 주소 끝에 `#test`면 짧은 시간표(2·3·15·3초). 혼자 연습에서 `?g=게임id`로 한 게임만. `tests/run.mjs`: 선생님 1 + 학생 4명으로 5게임 끝까지.
- 게임 회사 로고·캐릭터는 쓰지 않는다.
- 새 미니게임 추가: `G2D`/`G3D`/`G2B`/`G3B`에 `{name, icon, view, bg, how, start(ctx)}` 하나 넣으면 된다. ctx: g/W/H/ui/add/toast/banner/on/ava (+3D: T, scene, camera, renderer).

- 선생님 👥 학생 관리: 이름 바꾸기·내보내기·딴짓(다른 화면) 감시. 학생은 대기 중 연습 게임 가능(점수 미반영).
- 실시간 게임(`live`): ctx.peers()/ctx.send(rp)/ctx.now()로 같은 게임 친구 위치를 주고받는다.

- 3D 모델: `assets/`(Kenney CC0, `assets/NOTICE.md`)를 `assets.js`의 `asset(T, "racing/vehicle-truck-red", {size, rotY, fallback})`로 쓴다. 1인칭 조종석은 `img/cockpit-*.webp`를 `#gui`에 겹친다(`.cockpit`, `.swheel`).
- 한 게임만 찍어 보기: `node tests/one.mjs <게임id> <초,초> [초:키,...]`.

- 카트 아이템 7종: 부스터·방패·기름·무적 질주 + 번개(다른 친구 모두 잠깐 느려짐, `rp.z=[번호, 시각]`을 보고 각 기기가 스스로 느려진다)·자석(6초 동안 1등이 아니면 빨라짐)·문제 찬스(바로 문제). 점검: `?try=liverace&item=z`처럼 주면 상자에서 늘 그 아이템이 나온다.

- 2026-12-30: 카트 — 라운드 끝 3초에 "ROUND n 끝!"(차가 서고 화면이 어두워짐) → 다음 서킷 카드. 라운드 2분(LIVE 360). 서킷은 난이도 순서(1라운드 시티·해안 ★ / 2라운드 숲·우주 ★★ / 3라운드 얼음 ★★★, `LV`·`trackOf`). 문제 창이 뜨면 안내 글·지도·아이템 설명을 숨긴다(`.kq`). 아이템 설명은 단추 옆 말풍선. 선생님 화면 `#b-count`로 게임 수 2~8(마지막은 늘 카트). 로켓 속도 16→11.
