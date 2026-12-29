# logic-geometry-drafter

논리적 2D 기하작도기

점, 선, 원을 먼저 고르면 그 조합으로 만들 수 있는 것을 모두 보여 주고, 그중에서 골라 작도하는 교육용 도구입니다.

- 1개, 2개, 3개를 골랐을 때의 조합 19가지에서 107항목을 만들 수 있습니다.
- 고른 순서는 결과에 영향을 주지 않습니다.
- 평행한 두 직선의 교점처럼 만들 수 없는 것은 이유를 알려 줍니다.

## 실행

설치 없이 `index.html`을 브라우저로 열면 됩니다.

## 파일

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면 구조와 모양 |
| `geo.js` | 작도 규칙 107항목과 이유 문장 |
| `app.js` | 고르기, 후보 목록, 작도판 조작 |
| `test.js` | 작도 규칙 시험 |
| `ui-test.js` | 브라우저 조작 시험 |

## 시험

```sh
node test.js

npm i --no-save playwright
npx playwright install chromium
node ui-test.js
```
