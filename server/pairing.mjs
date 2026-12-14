// The transcript does not require call IDs. Prefer real IDs, then step
// indices, then chronological proximity within matching calls. Consume
// each hook group once, including when a planner fans out in parallel.
function compatible(a, b) {
  if (a.adapterId || b.adapterId) {
    return a.adapterId === b.adapterId &&
      a.args.resumeSessionId === b.args.resumeSessionId && !!a.args.forkSession === !!b.args.forkSession
  }
  return a.name === b.name && ['TypeName', 'Recipient', 'Action', 'Name', 'Role', 'action', 'name', 'fork', 'count'].every(key =>
    !a.args[key] || !b.args[key] || a.args[key] === b.args[key])
}

function collectHooks(events) {
  const calls = []
  const byId = new Map()
  for (const event of events) {
    const toolCall = event.toolCall
    if (!toolCall?.name || !toolCall.args) continue
    const post = event.hookEventName === 'PostToolUse'
    let group = toolCall.id ? byId.get(toolCall.id) :
      post && calls.find(c => !c.done && compatible(c.toolCall, toolCall))
    if (!group) {
      group = { toolCall, key: 'h' + calls.length, meta: {} }
      calls.push(group)
      if (toolCall.id) byId.set(toolCall.id, group)
    }
    group.startedAt ??= event.ts
    if (post) {
      group.done = true
      group.endedAt = event.ts
      group.resultStepIdx = event.stepIdx
      group.error = event.error === true
    } else {
      group.stepIdx = event.stepIdx
    }
  }
  return calls
}

function byStep(calls, key) {
  const steps = new Map()
  for (const call of calls) {
    const index = call[key]
    if (index == null) continue
    if (!steps.has(index)) steps.set(index, [])
    steps.get(index).push(call)
  }
  return steps
}

function merge(call, hook) {
  return {
    ...call,
    key: hook.key,
    toolCall: { ...call.toolCall, id: hook.toolCall.id || call.toolCall.id },
    startedAt: call.startedAt || hook.startedAt,
    endedAt: call.endedAt || hook.endedAt,
    done: call.done || hook.done,
    error: call.error || hook.error,
  }
}

export function pairCalls(transcript, events) {
  const hooks = collectHooks(events)
  const { calls } = transcript
  if (!hooks.length) return calls
  const matches = new Map()
  const remaining = new Set(hooks)
  const claim = (call, hook) => {
    matches.set(call, hook)
    remaining.delete(hook)
  }
  const eligible = (call, hook) => !matches.has(call) && !(call.toolCall.id && hook.toolCall.id) &&
    compatible(call.toolCall, hook.toolCall)

  // Reserve exact matches across the whole file before considering guesses.
  // A previous run of the same tool can be only milliseconds apart.
  const ids = new Map(calls.filter(call => call.toolCall.id).map(call => [call.toolCall.id, call]))
  for (const hook of remaining) {
    const call = ids.get(hook.toolCall.id)
    if (call) claim(call, hook)
  }
  for (const key of ['resultStepIdx', 'stepIdx']) {
    if (!remaining.size) break
    const steps = byStep(calls, key)
    for (const hook of remaining) {
      const call = steps.get(hook[key])?.find(candidate => eligible(candidate, hook))
      if (call) claim(call, hook)
    }
  }
  for (const hook of remaining) {
    let match
    let best = 60000
    for (const call of calls) {
      if (!eligible(call, hook)) continue
      const distance = Math.min(
        call.startedAt ? Math.abs(call.startedAt - hook.startedAt) : 0,
        call.endedAt && hook.endedAt ? Math.abs(call.endedAt - hook.endedAt) : Infinity,
      )
      if (distance < best) {
        best = distance
        match = call
        if (distance === 0) break
      }
    }
    if (match) claim(match, hook)
  }
  return calls.map(call => matches.has(call) ? merge(call, matches.get(call)) : call)
    .concat([...remaining]).sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0))
}
