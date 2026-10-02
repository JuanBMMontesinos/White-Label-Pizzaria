import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as UI from '../dist/index.js';

describe('@pizzaria/ui components export test', () => {
  it('should export all required atomic design components', () => {
    assert.ok(UI.Button, 'Button should be defined');
    assert.ok(UI.Input, 'Input should be defined');
    assert.ok(UI.Badge, 'Badge should be defined');
    assert.ok(UI.Modal, 'Modal should be defined');
    assert.ok(UI.Card, 'Card should be defined');
    assert.ok(UI.CardHeader, 'CardHeader should be defined');
    assert.ok(UI.CardTitle, 'CardTitle should be defined');
    assert.ok(UI.CardDescription, 'CardDescription should be defined');
    assert.ok(UI.CardContent, 'CardContent should be defined');
    assert.ok(UI.CardFooter, 'CardFooter should be defined');
    assert.ok(UI.SkeletonLoader, 'SkeletonLoader should be defined');
    assert.ok(UI.cn, 'cn utility should be defined');
  });

  it('should merge class names correctly using cn', () => {
    const result = UI.cn('px-2 py-1', 'px-4', { 'bg-primary': true, 'bg-secondary': false });
    assert.strictEqual(result, 'py-1 px-4 bg-primary');
  });
});
