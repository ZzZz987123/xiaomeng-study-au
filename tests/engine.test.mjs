import test from 'node:test'
import assert from 'node:assert/strict'
import { askSync, isPrivate } from '../src/engine.js'
import { graph, ask, isPrivate as cliPrivate } from '../src/agent.js'
import { sources } from '../src/knowledge.js'
import cases from './cases.json' with { type: 'json' }

test('30 curated questions use the same synchronous result in web, Node and LangGraph', async () => {
  assert.equal(isPrivate, cliPrivate)
  for (const { q } of cases) {
    const actual = askSync(q)
    assert.equal(actual.then, undefined)
    assert.ok(actual.refs.every((r) => Object.hasOwn(sources, r)))
    assert.deepEqual(await ask(q), actual)
    assert.deepEqual((await graph.invoke({ q, ctx: {} })).result, actual)
  }
})
test('each turn is deterministic, context is immutable and scoped to this chat', () => {
  let ctx = Object.freeze({})
  for (const q of [
    '悉大护理硕士',
    '第一个项目',
    '英语要求呢',
    '昆大5581',
    '2027年学费',
    '预算，周租450',
    '生活费每月1000',
  ]) {
    const saved = structuredClone(ctx),
      a = askSync(q, ctx)
    assert.deepEqual(a, askSync(q, ctx))
    assert.deepEqual(ctx, saved)
    ctx = Object.freeze(a.ctx)
  }
  assert.equal(ctx.inputs.tuition, 60952)
  assert.equal(ctx.inputs.rent, 450)
  assert.equal(ctx.inputs.living, 1000)
  assert.ok(!askSync('学费呢').ctx.selected?.length)
})
