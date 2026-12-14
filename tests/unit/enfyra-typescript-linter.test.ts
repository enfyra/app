import {
  lintEnfyraScript,
  lintEnfyraTypeScript,
  lintVueSfcScripts,
  transformEnfyraCode,
  validateEnfyraRequiredReturnScript,
} from '~/utils/editor/enfyraTypeScriptLinter'

describe('lintEnfyraTypeScript', () => {
  it('accepts shared helper params and named composition', async () => {
    const diagnostics = await lintEnfyraScript('const query: string = @PARAMS.query; return await @HELPERS.run("1endpoint_web_search", { query });', 'typescript')
    expect(diagnostics).toEqual([])
  })
  it('does not invent helper input for ordinary handler scripts', async () => {
    const diagnostics = await lintEnfyraTypeScript('return input.query;')
    expect(diagnostics.some(diagnostic => diagnostic.message.includes("Cannot find name 'input'"))).toBe(true)
  })
  it('reports TypeScript type errors', async () => {
    const diagnostics = await lintEnfyraTypeScript('const value: string = 1')

    expect(diagnostics.some((diagnostic) => diagnostic.message.includes("Type 'number' is not assignable to type 'string'"))).toBe(true)
  })

  it('reports unresolved identifiers from route handler code', async () => {
    const source = `a = b
return {
  foo: "baz"
}`
    const diagnostics = await lintEnfyraTypeScript(source)

    expect(diagnostics.some((diagnostic) => diagnostic.message.includes("Cannot find name 'a'"))).toBe(true)
    expect(diagnostics.some((diagnostic) => diagnostic.message.includes("Cannot find name 'b'"))).toBe(true)
  })

  it('does not TypeScript-check JavaScript mode', async () => {
    const diagnostics = await lintEnfyraScript('a = b', 'javascript')

    expect(diagnostics).toEqual([])
  })

  it('does not report TypeScript semantic errors in JavaScript mode', async () => {
    const diagnostics = await lintEnfyraScript(`
const payload = {}
const value = payload.message
const rounded = Number(payload.amount).toFixed(2)
const encoded = encodeURIComponent(payload.url || '')
return { value, rounded, encoded }
`, 'javascript')

    expect(diagnostics).toEqual([])
  })

  it('rejects TypeScript syntax in JavaScript mode', async () => {
    const diagnostics = await lintEnfyraScript('const value: string = "ok"', 'javascript')

    expect(diagnostics.length).toBeGreaterThan(0)
  })

  it('accepts Enfyra macros before TypeScript checking', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const userId: string = @USER.id
const item = await #users.findOne({ filter: { id: userId } })
await @TRIGGER('flow_name', { item })
`)

    expect(diagnostics).toEqual([])
  })

  it('recognizes named multipart upload fields in dynamic scripts', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const files = $ctx.$uploadFile['attachments']
const saved = await @STORAGE.$upload({ file: Array.isArray(files) ? files[0] : files })
return saved
`)
    expect(diagnostics).toEqual([])
  })

  it('keeps email CSS literal after a regular expression containing quotes', () => {
    const source = [
      `const escaped = value.replace(/\\\"/g, '&quot;')`,
      `const html = '<table width="100%" style="color:#33434d">@BODY %pkg #repo</table>'`,
      'return { body: @BODY, repo: #projects, pkg: %resend }',
    ].join('\n')

    expect(transformEnfyraCode(source).code).toBe([
      `const escaped = value.replace(/\\\"/g, '&quot;')`,
      `const html = '<table width="100%" style="color:#33434d">@BODY %pkg #repo</table>'`,
      'return { body: $ctx.$body, repo: $ctx.$repos.projects, pkg: $ctx.$pkgs.resend }',
    ].join('\n'))
  })

  it('accepts the @ENV macro as sanitized environment context', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const nodeName = @ENV.NODE_NAME
return { nodeName }
`)

    expect(diagnostics).toEqual([])
  })

  it('accepts @TRANSACTION as an atomic repository mutation scope', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
await @TRANSACTION.run(async () => {
  await @REPOS.orders.create({ data: @BODY })
})
`)

    expect(diagnostics).toEqual([])
  })

  it('lowers readable throw aliases to the canonical HTTP method', async () => {
    const source = `
const used = await @REPOS.enfyra_user.exists({ email: { _eq: @BODY.email } })
if (used) @THROW409('Email is already in use')
return { used }
`
    const diagnostics = await lintEnfyraTypeScript(source)

    expect(diagnostics).toEqual([])
    expect(transformEnfyraCode(source).code).toContain(
      "$ctx.$throw.http(409, 'Email is already in use')",
    )

    const missingMessage = await lintEnfyraTypeScript('@THROW400()')
    const extraDetails = await lintEnfyraTypeScript(
      '@THROW400("Invalid request", { field: "email" })',
    )
    expect(missingMessage.some((diagnostic) => diagnostic.message.includes('require exactly one message'))).toBe(true)
    expect(extraDetails.some((diagnostic) => diagnostic.message.includes('require exactly one message'))).toBe(true)
  })

  it('separates custom error JSON from custom success JSON', async () => {
    const removedThrowDiagnostics = await lintEnfyraTypeScript(`
@THROW.error(502, { code: 'upstream_error' })
@THROW.notFound('Project')
`)
    const customErrorDiagnostics = await lintEnfyraTypeScript(`
@THROW.json(
  { error: { code: 'upstream_error', should_retry: true } },
  { statusCode: 502, headers: { 'x-should-retry': 'true' } },
)
`)
    const invalidBodyDiagnostics = await lintEnfyraTypeScript(`
@THROW.json(['invalid'], { statusCode: 500 })
@THROW.json({ error: 'invalid' }, { statusCode: 500 })
@THROW.json({ success: true, error: {} }, { statusCode: 500 })
@THROW.json({ statusCode: 200, error: {} }, { statusCode: 500 })
@THROW.json({ error: { statusCode: 200 } }, { statusCode: 500 })
`)
    const customSuccessDiagnostics = await lintEnfyraTypeScript(`
return await @RES.json(
  { data: { id: 'project-1' }, success: true },
  { statusCode: 201, headers: { 'x-resource-created': 'true' } },
)
`)

    expect(removedThrowDiagnostics.some((diagnostic) => diagnostic.message.includes("Property 'error' does not exist"))).toBe(true)
    expect(removedThrowDiagnostics.some((diagnostic) => diagnostic.message.includes("Property 'notFound' does not exist"))).toBe(true)
    expect(invalidBodyDiagnostics.length).toBeGreaterThanOrEqual(5)
    expect(customErrorDiagnostics).toEqual([])
    expect(customSuccessDiagnostics).toEqual([])
  })

  it('accepts common Object static methods in admin scripts', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const incomingFilter = @QUERY.filter ?? {}
const scopeFilter = { owner_id: { _eq: @USER.id } }
@QUERY.filter = Object.keys(incomingFilter).length
  ? { _and: [incomingFilter, scopeFilter] }
  : scopeFilter
const values = Object.values(@BODY)
const entries = Object.entries(@PARAMS)
return { values, entries }
`)

    expect(diagnostics).toEqual([])
  })

  it('accepts common Math methods in admin scripts', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const createdAt = new Date().toISOString()
const messageId = String(@BODY.messageId || ('rt_' + createdAt + '_' + String(@USER.id) + '_' + Math.random().toString(36).slice(2)))
const bounded = Math.min(100, Math.max(0, Math.floor(@BODY.score || 0)))
return { messageId, bounded }
`)

    expect(diagnostics).toEqual([])
  })

  it('accepts standard URI globals and number formatting in admin scripts', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const projectId = String(@BODY.projectId || '')
const path = projectId ? '/projects/' + encodeURIComponent(projectId) : '/projects'
const downloadUrl = decodeURIComponent(String(@BODY.downloadUrl || ''))
const amount = Number(@BODY.amount || 0).toFixed(2)
return { path, downloadUrl, amount }
`)

    expect(diagnostics).toEqual([])
  })

  it('accepts ES2015 collection helpers and DynamicRepository aggregate', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const html = ['<body>', '</body>'].join('')
const rawLimit = Number(@QUERY.limit ?? 50)
const limit = Number.isSafeInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 50
const policyByModel = new Map<string, any>()
policyByModel.set('default', { limit })
const result = await #ai_credit_ledger.aggregate({
  filter: { kind: { _eq: 'adjustment' } },
  measures: { requests: { count: 'id' } },
  limit,
})
return { html, result, policy: policyByModel.get('default') }
`)

    expect(diagnostics).toEqual([])
  })

  it('accepts package stream preflight, collection, and response callbacks', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
const upstream = await $ctx.$pkgs.undici.request('https://example.com')
const guarded = await $ctx.$streams.preflight(upstream.body, { timeoutMs: 1000 })
const bufferedUpstream = await $ctx.$pkgs.undici.request('https://example.com/buffered')
const buffered = await $ctx.$streams.readText(bufferedUpstream.body, { timeoutMs: 1000, maxBytes: 1024 })
await $ctx.$res.stream(guarded.stream, {
  observer: async (text, kind) => { $ctx.$logs(text, kind) },
  transform: (text, kind) => kind === 'chunk' ? text : undefined,
})
return { buffered }
`)

    expect(diagnostics).toEqual([])
  })

  it('rejects stale DynamicRepository where option', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
return await @REPOS.enfyra_user.find({ where: { email: { _eq: @BODY.email } } })
`)

    expect(diagnostics.some((diagnostic) => diagnostic.message.includes("'where'"))).toBe(true)
  })

  it('maps diagnostics after Enfyra macros back to source positions', async () => {
    const source = 'const body = @BODY\nconst value: string = 1'
    const diagnostics = await lintEnfyraTypeScript(source)
    const typeDiagnostic = diagnostics.find((diagnostic) => diagnostic.message.includes("Type 'number'"))

    expect(typeDiagnostic).toBeTruthy()
    expect(typeDiagnostic!.from).toBeGreaterThan(source.indexOf('@BODY'))
    expect(source.slice(typeDiagnostic!.from, typeDiagnostic!.to)).toBe('value')
  })

  it('does not TypeScript-check Vue script setup without lang ts', async () => {
    const source = `<template><div /></template>
<script setup>
a = b
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics).toEqual([])
  })

  it('does not TypeScript-check Vue script setup type annotations without lang ts', async () => {
    const source = `<script setup>
const value: string = "ok"
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics).toEqual([])
  })

  it('checks Vue script setup lang ts as TypeScript', async () => {
    const source = `<script setup lang="ts">
const value: string = 1
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics.some((diagnostic) => diagnostic.message.includes("Type 'number' is not assignable to type 'string'"))).toBe(true)
  })

  it('accepts common Vue imports in script lang ts', async () => {
    const source = `<script setup lang="ts">
import { ref } from 'vue'
const value = ref<number>(1)
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics).toEqual([])
  })

  it('accepts Enfyra extension runtime globals in Vue script lang ts', async () => {
    const source = `<script setup lang="ts">
const { data, execute } = useApi(() => "/users", {
  method: "post",
})
const { me } = useAuth()
const pageHeader = usePageHeaderRegistry()
const loaded = await getPackages(["lodash"])
await navigateTo("/settings")
console.log(data, execute, me, pageHeader, loaded, packages)
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics).toEqual([])
  })

  it('accepts modern JavaScript built-ins in Vue extension scripts', async () => {
    const source = `<script setup lang="ts">
const statuses = ['active', 'ready']
const isActive = statuses.includes('active')
const termSlugs = new Set(['cloud-terms', 'privacy-policy'])
const rows = [1, 2, 3].map((value) => value * 2).filter((value) => value > 2)
const total = rows.reduce((sum, value) => sum + value, 0)
const label = String('pending_payment').replace(/_/g, ' ')
const loaded = await Promise.all([Promise.resolve(1), Promise.resolve(2)])
const formattedDate = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date())
const formattedMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(19)
console.log(isActive, termSlugs.has('cloud-terms'), total, label, loaded, formattedDate, formattedMoney)
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics).toEqual([])
  })

  it('accepts Object.fromEntries, useNotify, full Vue/Nuxt composables, DOM globals, and catch error access in Vue script lang ts', async () => {
    const source = `<script setup lang="ts">
import { nextTick, onBeforeUnmount, watchEffect, type Ref } from 'vue'

function decode(value: any): any {
  if (Array.isArray(value)) return value.map(decode)
  if (!value || typeof value !== 'object') return value
  if (value.format === 'columnar-v1' && Array.isArray(value.columns) && Array.isArray(value.rows)) {
    return value.rows.map((row: any[]) => Object.fromEntries(value.columns.map((column: string, index: number) => [column, decode(row[index])])))
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]))
}

const notify = useNotify()
const menuRegistry = useMenuRegistry()
const menuNotifications = useMenuNotificationRegistry()
const menuApi = useMenuApi()
const mounted = useMounted()
const colorMode = useColorMode()
const database = useDatabase()
const routes = useRoutes()
const highlight = useHighlight()
const runtimeConfig = useRuntimeConfig()
const items = ref([])
const selected: Ref<string | null> = ref(null)
const splitLines = (raw: string) => raw.split(',').flatMap((part) => part.split(String.fromCharCode(10))).map((item) => item.trim()).filter(Boolean)

watchEffect(() => {
  if (mounted.isMounted.value) {
    window.localStorage.setItem('theme', colorMode.value)
  }
})

onBeforeUnmount(() => {
  notify.clear()
})

try {
  await nextTick()
  await navigator.clipboard.writeText(JSON.stringify({ items: items.value, selected: selected.value }))
  await notify.success('Copied', splitLines('a,b').join(', '))
} catch (error) {
  const message = error?.data?.message || error?.message || String(error)
  await notify.error('Failed', message)
}

console.log(decode, menuRegistry, menuNotifications, menuApi, database, routes, highlight, runtimeConfig)
</script>`
    const diagnostics = await lintVueSfcScripts(source)

    expect(diagnostics).toEqual([])
  })

  it('accepts locked repository mutations, batch repository operations, and stream lifecycle helpers in server scripts', async () => {
    const diagnostics = await lintEnfyraTypeScript(`
return await @TRANSACTION.run(async () => {
  const locked = await @REPOS.main.findLocked({ id: @PARAMS.id, fields: ['id'] })
  const exists = await #ai_model_token_discount.exists({ id: { _eq: @PARAMS.id } })
  await #ai_user_model_token_discount.createMany({ data: [{ id: 1 }] })
  await #ai_user_model_token_discount.updateMany({ filter: { id: { _eq: 1 } }, data: { remainingTokens: 0 } })
  await #ai_user_model_token_discount.deleteMany({ filter: { id: { _eq: 2 } } })
  const updated = await #ai_user_model_token_discount.updateLocked({
    id: @PARAMS.id,
    fields: ['id'],
    data: (current: any) => ({ remainingTokens: Number(current?.remainingTokens || 0) }),
  })
  return { locked, exists, updated }
})
`)

    expect(diagnostics).toEqual([])
  })
})

describe('validateEnfyraRequiredReturnScript', () => {
  it('rejects handler scripts without a return value', async () => {
    const result = await validateEnfyraRequiredReturnScript('const value = @BODY.id')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toContain('Script must return a value')
    }
  })

  it('rejects bare return statements', async () => {
    const result = await validateEnfyraRequiredReturnScript('return')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toContain('Script must return a value')
    }
  })

  it('accepts handler scripts that return a value', async () => {
    const result = await validateEnfyraRequiredReturnScript('return { data: @BODY }')

    expect(result.ok).toBe(true)
  })
})
