import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const appDir = join(dirname(fileURLToPath(import.meta.url)), '../../app')

function readAppFile(path: string) {
  return readFileSync(join(appDir, path), 'utf8')
}

describe('pagination layout', () => {
  it('keeps the main bar in flow as a full-bleed workspace edge', () => {
    const pagination = readAppFile('components/common/PaginationBar.vue')
    const resourceList = readAppFile('components/common/ResourceListFrame.vue')
    const consumers = [
      readAppFile('pages/settings/guards/index.vue'),
      readAppFile('pages/settings/routes/index.vue'),
      readAppFile('pages/packages/app.vue'),
      readAppFile('pages/packages/backend.vue'),
    ]

    // The main bar is not sticky any more; a fixed mini bar replaces it instead.
    expect(pagination).not.toContain('sticky bottom-')
    expect(pagination).toContain("'eapp-pagination',")
    expect(pagination).toContain('bg-[var(--shell-main-bg)]')
    expect(pagination).toContain('-mx-3 px-3 sm:-mx-3 sm:px-3 md:-mx-6 md:px-6')
    expect(pagination).toContain('v-bind="$attrs"')
    expect(pagination).toContain('inheritAttrs: false')

    expect(resourceList).toContain('paginationClass: ""')
    expect(resourceList).toContain('class="contents"')
    expect(resourceList).toContain(":class=\"[paginationClass, 'mt-4']\"")

    for (const consumer of consumers) {
      expect(consumer).not.toMatch(/(?:class|pagination-class)="mt-\d+"/)
    }
  })

  it('renders the same bar everywhere instead of per-caller variants', () => {
    const css = readAppFile('assets/css/main.css')
    const resourceList = readAppFile('components/common/ResourceListFrame.vue')
    const barSites = [
      'components/common/ResourceListFrame.vue',
      'pages/storage/management/index.vue',
      'pages/storage/management/folder/[id].vue',
    ]
    const frameSites = [
      'pages/packages/app.vue',
      'pages/packages/backend.vue',
      'pages/storage/config/index.vue',
      'pages/collections/index.vue',
    ]

    // The frame used to paint its pagination as a nested card while every direct
    // caller rendered a full-bleed workspace edge, so the same control read as two
    // different components depending on the page.
    expect(css).not.toContain('eapp-pagination-separated')
    expect(resourceList).not.toContain('eapp-pagination-separated')

    // No site may re-tint, re-align, or drop the range, or the divergence returns.
    for (const site of barSites) {
      const source = readAppFile(site)
      const blocks = source.match(/<CommonPaginationBar[\s\S]*?\/>/g) ?? []
      expect(blocks.length, `${site} should render a pagination bar`).toBeGreaterThan(0)
      for (const block of blocks) {
        for (const prop of ['align=', 'color=', 'active-color=', 'show-range=']) {
          expect(block, `${site} should not override ${prop}`).not.toContain(prop)
        }
      }
    }

    const settingsTable = readAppFile('components/data-table/SettingsTable.vue')
    const tablePagination = readAppFile('components/data-table/Pagination.vue')
    const dataPage = readAppFile('pages/data/[table]/index.vue')
    expect(tablePagination).toContain('useMiniBarVisibility(floatingTarget, tableScope)')
    expect(tablePagination).toContain('floating: true')
    expect(tablePagination).toContain('Teleport v-if="canFloat"')
    expect(tablePagination).toContain('ref="paginationFooter"')
    expect(settingsTable).toContain('{ paginationConfig: paginationConfig.value }')
    expect(settingsTable).toContain('v-bind="tableProps"')
    expect(settingsTable).not.toMatch(/<DataTablePagination(?:\s|\/?>)/)
    expect(dataPage).toContain(':pagination-config=')
    expect(dataPage).not.toContain('<DataTablePagination')
    expect(dataPage).not.toContain('<CommonPaginationBar')

    // Pages that hand the pagination to the frame must not pass the same knobs.
    for (const site of frameSites) {
      const source = readAppFile(site)
      expect(source).toContain('<DataTableSettingsTable')
      expect(source).not.toContain('<CommonResourceListFrame')
      for (const prop of ['pagination-align', 'pagination-color', 'pagination-active-color', 'pagination-show-range', 'pagination-ui']) {
        expect(source, `${site} should not pass ${prop}`).not.toContain(prop)
      }
    }

    // The frame must not re-expose those knobs either.
    for (const prop of ['paginationAlign', 'paginationColor', 'paginationActiveColor', 'paginationShowRange', 'paginationUi']) {
      expect(resourceList, `frame should not declare ${prop}`).not.toContain(prop)
    }
  })

  it('shows the fixed mini bar only while the main bar is off screen', () => {
    const pagination = readAppFile('components/common/PaginationBar.vue')
    const css = readAppFile('assets/css/main.css')
    const visibility = readAppFile('composables/layout/useMiniBarVisibility.ts')

    expect(pagination).toContain('ref="mainBar"')
    expect(pagination).toContain('useMiniBarVisibility(mainBar)')
    expect(pagination).toContain('const showMini = computed(() => props.floating && hasPagination.value && isMiniVisible.value)')
    expect(pagination).toContain('<Teleport to="body">')
    expect(pagination).toContain('eapp-pagination-mini fixed inset-x-3 z-10')
    expect(pagination).not.toContain('bottom-3')
    const miniBar = pagination.match(/class="eapp-pagination eapp-pagination-mini[^"]*"/)?.[0]
    expect(miniBar).not.toContain('flex-wrap')
    expect(miniBar).not.toContain('w-fit')
    const tablePagination = readAppFile('components/data-table/Pagination.vue')
    const tableMiniBar = tablePagination.match(/class="eapp-pagination eapp-pagination-mini[^"]*"/)?.[0]
    expect(tableMiniBar).not.toContain('w-fit')
    expect(pagination).toContain("list: 'flex-nowrap gap-0.5'")
    expect(pagination).toContain('class="min-w-0 flex-1 overflow-x-auto"')

    // The handoff must be driven by an observer on the main bar, with a reserve
    // band so the mini bar retires before the main bar reaches the fold.
    expect(visibility).toContain('IntersectionObserver')
    expect(visibility).toContain('HANDOFF_GAP_PX')
    expect(visibility).toContain('rootMargin')
    expect(visibility).toContain('isMainOffscreen.value = !record.isIntersecting')
    expect(visibility).toContain('observer.disconnect()')

    const miniRule = css.match(/\.eapp-pagination-mini \{[^}]*\}/)?.[0]
    expect(miniRule, 'mini pagination rule should exist').toBeDefined()
    expect(miniRule).toContain('width: fit-content')
    expect(pagination).toContain('rounded-[var(--radius-panel)]')
    expect(miniRule).toContain('border: 1px solid var(--card-border)')
    expect(miniRule).toContain('box-shadow: var(--card-shadow-hover)')
    expect(miniRule).toContain('bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px))')
    expect(css).toContain('bottom: calc(var(--shell-inset) + 0.75rem)')
    expect(css).toContain('max-width: min(calc(var(--pagination-workspace-width, 100vw) * 0.5), 32rem)')
    expect(css).toContain('left: var(--pagination-workspace-center, 50%)')

    // Over moving content a blur would re-run every frame.
    expect(miniRule).not.toContain('backdrop-filter')
  })

  it('keeps the floating mini bar compact at every viewport', () => {
    const pagination = readAppFile('components/common/PaginationBar.vue')
    const tablePagination = readAppFile('components/data-table/Pagination.vue')

    const mainSize = pagination.match(/<UPagination\s[\s\S]*?\/>/)
    expect(mainSize, 'main pagination should render').not.toBeNull()
    expect(mainSize![0]).toContain('size="sm"')

    // The mini bar floats over the shell frame, so it stays compact instead of
    // growing to the main bar's desktop scale and covering the frame edge.
    expect(pagination).toContain("const miniSize = 'xs'")
    expect(pagination).toContain(':size="miniSize"')
    expect(tablePagination).toContain("const miniPaginationSize = 'xs'")
    expect(tablePagination).not.toContain('bottom-3')
    expect(tablePagination).toContain('size="xs"')
  })

  it('keeps all controls visible on mobile in main and mini pagers', () => {
    for (const path of ['components/common/PaginationBar.vue', 'components/data-table/Pagination.vue']) {
      const pagination = readAppFile(path)
      expect(pagination).not.toContain('max-md:!hidden')
      expect(pagination).not.toContain('EDGE_CONTROL_UI')
      expect(pagination).not.toMatch(/:show-controls/)
      if (path === 'components/common/PaginationBar.vue') expect(pagination).toContain('flex-wrap')
      expect(pagination).not.toContain(':sibling-count="isMobile ? 1 : 2"')
    }
    const pagination = readAppFile('components/common/PaginationBar.vue')
    expect(pagination.match(/:show-edges="showEdges"/g)).toHaveLength(2)
  })

  it('starts Data table fetches from local paging state instead of waiting for route navigation', () => {
    const page = readAppFile('pages/data/[table]/index.vue')
    expect(page).toContain('watch([page, pageLimit, tableName, isSingleRecord, schemaReady, sorting]')
    expect(page).toContain('if (schemaReady.value && !isSingleRecord.value) void fetchData()')
    expect(page).toContain('watch(() => route.query.page')
    expect(page).not.toContain('() => [route.query.page, tableName.value')
  })

  it('never binds loading to the pagination disabled prop', () => {
    const pagination = readAppFile('components/common/PaginationBar.vue')

    // reka-ui derives prev/next disabled from `page === 1` / `page === pageCount`
    // OR the root `disabled` prop. Wiring the fetch flag there made prev flip
    // enabled -> disabled -> enabled on every page change.
    expect(pagination).not.toMatch(/:disabled=/)
    expect(pagination).not.toMatch(/:show-controls/)

    // Loading is still surfaced, but only through the deferred chip.
    expect(pagination).toContain('useDeferredBusy')
    expect(pagination).toContain('showLoadingChip')
    expect(pagination).toContain('v-if="showLoadingChip"')

    // The chip must not be driven by the raw flag, or it would blink on fast fetches.
    expect(pagination).not.toMatch(/v-if="loading"/)
  })

  it('keeps number and icon pagination controls square in both bars', () => {
    const config = readAppFile('app.config.ts')
    const css = readAppFile('assets/css/main.css')
    expect(config).not.toContain("item: '!w-fit min-w-8'")
    expect(css).toContain('[data-slot="item"]')
    expect(css).toContain('[data-slot="first"]')
    expect(css).toContain('[data-slot="prev"]')
    expect(css).toContain('[data-slot="next"]')
    expect(css).toContain('[data-slot="last"]')
    expect(css).toContain('aspect-ratio: 1')
    expect(css).toContain('padding-inline: 0')
  })

  it('gates pagination hover feedback to fine pointers', () => {
    const css = readAppFile('assets/css/main.css')
    const selector = ':where(.eapp-table-pagination-controls, .eapp-pagination > [data-slot="root"], .eapp-pagination > div > [data-slot="root"]) :where(a, button):hover'

    // Touch leaves an emulated `:hover` on the last-tapped button, which read as
    // a second selected page. Hover feedback is pointer-only.
    expect(css.split(selector)).toHaveLength(2)

    const selectorIndex = css.indexOf(selector)
    const mediaOpen = '@media (hover: hover) and (pointer: fine) and (min-width: 1024px) {'
    const mediaStart = css.lastIndexOf(mediaOpen, selectorIndex)
    const mediaEnd = css.indexOf('\n}', mediaStart)
    expect(selectorIndex, 'hover selector should exist').toBeGreaterThan(-1)
    expect(mediaStart, 'fine-pointer media query should exist').toBeGreaterThan(-1)
    expect(mediaEnd, 'fine-pointer media query should close').toBeGreaterThan(mediaStart)
    expect(css.slice(mediaStart, mediaEnd)).toContain(selector)
  })
})
