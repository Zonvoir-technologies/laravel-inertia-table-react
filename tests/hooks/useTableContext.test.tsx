import { hasCustomActionListener } from '../../src/hooks/useTableContext';

describe('useTableContext custom action listeners', () => {
  it('recognizes onCustomAction listener prop', () => {
    expect(hasCustomActionListener({ onCustomAction: () => undefined })).toBe(true);
  });

  it('returns false without a custom action listener', () => {
    expect(hasCustomActionListener({})).toBe(false);
    expect(hasCustomActionListener(undefined)).toBe(false);
  });
});
