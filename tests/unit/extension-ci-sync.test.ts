// @vitest-environment happy-dom

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { detectPackages } from '~/composables/dynamic/packages';
import { availableComponents, availableComposables } from '~/composables/dynamic/registry';
import { EXTENSION_VUE_FUNCTIONS } from '~/composables/dynamic/runtime';
import { lintVueSfcScripts } from '~/utils/editor/enfyraTypeScriptLinter';
import { VUE_COMPLETIONS, VUE_COMPONENT_COMPLETIONS } from '~/utils/editor-completions.constants';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '../../app');

describe('extension CI 4-way synchronization', () => {
  it('registers every autocompleted Vue component in availableComponents', () => {
    const classCompletions = VUE_COMPONENT_COMPLETIONS.filter(item => item.type === 'class');
    for (const completion of classCompletions) {
      expect(availableComponents, `Missing runtime component ${completion.label}`).toHaveProperty(completion.label);
    }
    const dataTableExample = VUE_COMPONENT_COMPLETIONS.find(item => item.label === 'DataTable-example');
    expect(dataTableExample?.apply).toContain('header-name=');
  });

  it('keeps runtime composables, linter declarations, and completions in sync', () => {
    const runtimeSource = readFileSync(join(appDir, 'composables/dynamic/runtime.ts'), 'utf8');
    const linterSource = readFileSync(join(appDir, 'utils/editor/enfyraTypeScriptLinter.ts'), 'utf8');

    const objectBlock = runtimeSource.match(/export function getComposablesObject\(\)[^{]*\{\s*return\s*\{([\s\S]*?)\};\s*\}/)?.[1] ?? '';
    const runtimeComposableKeys = objectBlock
      .split('\n')
      .map(line => line.trim().replace(/,$/, ''))
      .filter(Boolean);
    const registryComposableKeys = Object.keys(availableComposables);

    expect(new Set(runtimeComposableKeys)).toEqual(new Set(registryComposableKeys));

    const completionLabels = new Set(VUE_COMPLETIONS.map(item => item.label));
    for (const key of registryComposableKeys) {
      expect(completionLabels.has(key), `Missing VUE_COMPLETIONS entry for ${key}`).toBe(true);
      expect(linterSource, `Missing TS declaration for ${key}`).toMatch(new RegExp(`declare function ${key}\\b`));
    }

    for (const fnName of EXTENSION_VUE_FUNCTIONS) {
      expect(linterSource, `Missing TS declaration for Vue helper ${fnName}`).toMatch(new RegExp(`declare (?:function|const) ${fnName}\\b`));
    }

    expect(linterSource).toContain('declare function useMounted(): { isMounted: Readonly<VueRef<boolean>> };');
    const apiGetSnippet = VUE_COMPLETIONS.find(item => item.label === 'useApi-get');
    expect(apiGetSnippet?.apply).not.toContain('immediate:');
  });

  it('does not rewrite server macros inside Vue SFC scripts', async () => {
    const source = `<script setup lang="ts">
const x = @BODY
</script>`;
    const diagnostics = await lintVueSfcScripts(source);
    expect(diagnostics.length).toBeGreaterThan(0);
  });

  it('detects packages from multiple getPackages() variable declarations', () => {
    const code = `
      const first = await getPackages();
      first["date-fns"].format();
      const second = await getPackages();
      second.nanoid.nanoid();
    `;
    expect(detectPackages(code)).toEqual(['date-fns', 'nanoid']);
  });
});
