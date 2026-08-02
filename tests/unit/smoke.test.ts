import { describe, expect, it } from 'vitest';

describe('test environment', () => {
  it('loads jest-dom matchers', () => {
    const element = document.createElement('div');
    element.textContent = '数字保存模式测试';
    expect(element).toHaveTextContent('数字保存模式测试');
  });
});
