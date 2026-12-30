import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import TownTabs from './TownTabs';

describe('Town guide tabs', () => {
  it('includes all guide content in initial HTML while preserving the selected tab', () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" timeZone="America/Guatemala" messages={{
        TownTabs: { discover: 'Discover', experiences: 'Experiences', practicalInfo: 'Practical info' },
      }}>
        <TownTabs panels={{
          discover: <p>Explore this town</p>,
          experiences: <p>Local experiences</p>,
          info: <p>Boat connections and essential services</p>,
        }} />
      </NextIntlClientProvider>,
    );
    expect(html).toContain('Explore this town');
    expect(html).toContain('Local experiences');
    expect(html).toContain('Boat connections and essential services');
    expect(html.match(/ aria-selected="true"/g)).toHaveLength(1);
    expect(html.match(/ hidden=""/g)).toHaveLength(2);
  });
});
