// Only the CLI imports this graph. The standalone page imports engine.js directly.
import { StateGraph, Annotation, START, END } from '@langchain/langgraph/web'
import { askSync } from './engine.js'
export { isPrivate } from './engine.js'

const state = Annotation.Root({ q: Annotation(), ctx: Annotation(), result: Annotation() })
export const graph = new StateGraph(state)
  .addNode('consult', (s) => ({ result: askSync(s.q, s.ctx) }))
  .addEdge(START, 'consult')
  .addEdge('consult', END)
  .compile()

// Existing Node consumers may keep awaiting ask(). No graph scheduling is needed here.
export async function ask(q, ctx = {}) {
  return askSync(q, ctx)
}
