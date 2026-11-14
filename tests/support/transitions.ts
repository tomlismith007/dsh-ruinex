import assert from 'node:assert/strict'

export interface TransitionCase<State, Event> {
  readonly name: string
  readonly from: State
  readonly events: readonly Event[]
  /** One state after each corresponding event, so a missed step cannot hide. */
  readonly expected: readonly State[]
}

/** Drive a pure reducer through a table and assert every intermediate state. */
export function assertTransitions<State, Event>(
  reduce: (state: State, event: Event) => State,
  cases: readonly TransitionCase<State, Event>[],
): void {
  for (const entry of cases) {
    assert.equal(
      entry.expected.length,
      entry.events.length,
      `${entry.name}: every event needs one expected state`,
    )
    let state = entry.from
    entry.events.forEach((event, index) => {
      state = reduce(state, event)
      assert.deepEqual(
        state,
        entry.expected[index],
        `${entry.name}: state after event ${index + 1}`,
      )
    })
  }
}
