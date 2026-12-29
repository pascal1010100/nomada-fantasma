import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import ReviewTotal from './ReviewTotal';
describe('saved shuttle review total', () => {
  it('shows the exact approved amount once in both languages without a card surcharge', () => {
    for (const locale of ['es','en'] as const) {
      const html = renderToStaticMarkup(<ReviewTotal total={336} locale={locale} />);
      expect(html.match(/336\.00/g)).toHaveLength(1);
      expect(html).not.toMatch(/recargo|fee|12%|300\.00/gi);
    }
  });
});
 