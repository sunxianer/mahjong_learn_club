import { describe, expect, it } from 'vitest';
import { BASE_PATH, ROUTER_BASENAME, withBase } from '../base';

describe('站点路径工具（本地 / 根部署）', () => {
  it('BASE_PATH 为空、basename 为 /，withBase 统一补尾斜杠', () => {
    expect(BASE_PATH).toBe('');
    expect(ROUTER_BASENAME).toBe('/');
    expect(withBase('/')).toBe('/');
    expect(withBase('/yaku/pinfu')).toBe('/yaku/pinfu/');
    expect(withBase('/yaku/pinfu/')).toBe('/yaku/pinfu/');
    expect(withBase('tables')).toBe('/tables/');
  });
});
