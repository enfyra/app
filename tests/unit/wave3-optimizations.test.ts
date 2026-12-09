import { describe, expect, it } from 'vitest';
import {
  computeCommentRanges,
  isOffsetInCommentRanges,
} from '~/composables/editor/useCodeMirrorExtensions';
import {
  validateEnfyraNoReturnScript,
  validateEnfyraObjectReturnScript,
  validateEnfyraRequiredReturnScript,
} from '~/utils/editor/enfyraTypeScriptLinter';

describe('Wave 3 editor and linter optimizations', () => {
  it('detects comment ranges accurately after block comments and inside strings', () => {
    const doc = [
      '/* header block comment */',
      'const first = @BODY.id',
      'const url = "https://example.com/@USER"',
      '// line comment @PARAMS',
      'const second = #orders.find()',
      '/* unclosed block @REPOS',
    ].join('\n');

    const ranges = computeCommentRanges(doc);
    expect(isOffsetInCommentRanges(ranges, doc.indexOf('header'))).toBe(true);
    expect(isOffsetInCommentRanges(ranges, doc.indexOf('@BODY'))).toBe(false);
    expect(isOffsetInCommentRanges(ranges, doc.indexOf('@USER'))).toBe(false);
    expect(isOffsetInCommentRanges(ranges, doc.indexOf('@PARAMS'))).toBe(true);
    expect(isOffsetInCommentRanges(ranges, doc.indexOf('#orders'))).toBe(false);
    expect(isOffsetInCommentRanges(ranges, doc.indexOf('@REPOS'))).toBe(true);
  });

  it('validates JS return and no-return contracts without false positives from nested functions', async () => {
    const nestedOnly = 'const helper = () => { return 1 }; const x = @BODY.id;';
    const reqNested = await validateEnfyraRequiredReturnScript(nestedOnly, 'javascript');
    expect(reqNested.ok).toBe(false);

    const noRetNested = await validateEnfyraNoReturnScript(nestedOnly);
    expect(noRetNested.ok).toBe(true);

    const noRetTop = await validateEnfyraNoReturnScript('return { ok: true }');
    expect(noRetTop.ok).toBe(false);

    const reqTop = await validateEnfyraRequiredReturnScript('return { id: @BODY.id }', 'javascript');
    expect(reqTop.ok).toBe(true);

    const objReturnOk = await validateEnfyraObjectReturnScript('return { id: @BODY.id }', 'typescript');
    expect(objReturnOk.ok).toBe(true);

    const objReturnArray = await validateEnfyraObjectReturnScript('return [1, 2, 3]', 'typescript');
    expect(objReturnArray.ok).toBe(false);
  });
});
