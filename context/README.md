# context/

이 프로젝트(CERTICOS BOOKS) **고유의** 지식을 둔다. 코드 전반의 규칙은 `AGENTS.md`·`docs/` 에 있다.

| 파일                 | 내용                              | 언제 고치나                           |
| -------------------- | --------------------------------- | ------------------------------------- |
| `product.md`         | 무엇을 누구에게 왜 만드는가, 용어 | 범위가 바뀔 때                        |
| `decisions.md`       | 결정 기록(무엇을, 왜, 대안)       | 의존성 추가, 구조 변경, 규칙 예외     |
| `features/<slug>.md` | 기능별 요구사항·수용 기준·상태    | 기능 착수 때 만들고 끝날 때 상태 갱신 |

기능 문서: `search-books.md`, `browse-search-results.md`, `browse-wishlist.md`, `toggle-wishlist.md`(이름 = `src/features/` 슬라이스). 새 기능은 `features/_TEMPLATE.md` 를 복사해 만든다. 에이전트가 같은 질문을 두 번 하지 않도록, 대화에서 정해진 것은 그 자리에서 여기에 적는다.
