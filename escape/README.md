# 기술 방탈출 (escape/)

중학교 기술·가정 방탈출 3종. 칠판 사이트 저장소의 `escape/` 폴더에 그대로 올리면
`https://denemtia.github.io/class/escape/` 에서 열린다. 칠판 사이트 메뉴와는 연결하지 않았고,
상위 폴더의 `common.js`(Firebase 설정)와 `qrcode.js`만 함께 쓴다.

- `index.html` · `game.js` — 학생 화면(입장 → 테마 → 3D 방 → 퍼즐 → 엔딩)
- `themes.js` — 세 테마의 스토리·물건·장치·정답. 문장을 고치려면 이 파일만 고치면 된다. 방 안에서 물건을 찾아 가방에 넣고, 알맞은 장치에 써서 푸는 구조다(틀린 물건을 쓰면 실패 장면이 나온다)
- `teacher.html` — 선생님 화면(QR, 접속 현황, 정답·출처). 비밀번호로 열린다
- `teacher-data.js` — 정답·출처를 비밀번호로 암호화한 자료
- `img/` — 활동지에서 가져온 그림, `vendor/three.module.min.js` — 3D 라이브러리(MIT)

## 한 번만 해야 하는 설정: Firebase 규칙

접속 현황은 Realtime Database의 `escape/<수업 코드>/<기기 uid>` 에 기록된다.
Firebase 콘솔 → Realtime Database → 규칙에서 `"rules": { ... }` 안에 아래 항목을 추가해야 기록된다.
(추가하기 전에는 게임은 되지만 선생님 화면에 학생이 나타나지 않는다.)

```json
"escape": {
  "$code": {
    ".read": "auth != null && $code.length === 6",
    "$uid": {
      ".write": "auth != null && auth.uid === $uid && $code.length === 6",
      ".validate": "newData.child('name').isString() && newData.child('name').val().length <= 12 && newData.child('no').isNumber()"
    }
  }
}
```

학생은 자기 기록만 쓸 수 있고, 수업 코드를 아는 사람만 그 수업의 현황을 읽을 수 있다.
지난 수업의 기록은 지워지지 않고 남는다(이름·번호·진행 단계뿐). 필요하면 콘솔에서 `escape`를 지우면 된다.

## 알아 둘 점

- 정답은 채점을 위해 `themes.js` 안에 들어 있다. 암호화된 것은 선생님용 정답표·출처(`teacher-data.js`)뿐이다.
- 3D가 안 되는 기기에서는 화면 아래 목록 버튼으로 진행할 수 있지만, 블록 입체를 보는 정투상 퍼즐 세 개는 3D가 필요하다.
