import { StateGraph, Annotation, START, END } from '@langchain/langgraph/web'
import { recognize, respond } from './consult.js'
export { isPrivate } from './normalize.js'
const state = Annotation.Root({
  q: Annotation(),
  ctx: Annotation(),
  decision: Annotation(),
  result: Annotation(),
})
export const graph = new StateGraph(state)
  .addNode('recognize', (s) => ({ decision: recognize(s.q, s.ctx) }))
  .addNode('respond', (s) => ({ result: respond(s.decision) }))
  .addEdge(START, 'recognize')
  .addEdge('recognize', 'respond')
  .addEdge('respond', END)
  .compile()
export async function ask(q, ctx = {}) {
  return (await graph.invoke({ q, ctx })).result
}
