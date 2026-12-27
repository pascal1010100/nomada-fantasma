import { describe, expect, it } from 'vitest';
import { PARTNER_EXPERIENCES, findPartnerExperience, getPartnerCopy, partnerHref, partnerInquiryMessage, selectPartnerExperiences } from './partner-experiences';

describe('GuateRaw partner catalog', () => {
  it('uses stable, unique slugs and local images with first-party source links', () => {
    expect(new Set(PARTNER_EXPERIENCES.map(item => item.slug)).size).toBe(8);
    for (const item of PARTNER_EXPERIENCES) {
      expect(item.image.startsWith('/images/partners/guateraw/')).toBe(true);
      expect(new URL(item.sourceUrl).hostname).toBe('guaterawtravel.com');
      expect(partnerHref(item, 'en')).toContain('/en/rutas-magicas/experiencias-aliadas/' + item.slug);
      expect(getPartnerCopy(item, 'en').title).toBeTruthy();
      expect(getPartnerCopy(item, 'es').title).toBeTruthy();
    }
    expect(findPartnerExperience('not-an-experience')).toBeUndefined();
  });
  it('keeps transport separate and assigns only verified towns', () => {
    expect(selectPartnerExperiences().map(item => item.slug)).not.toContain('private-airport-transfer');
    expect(selectPartnerExperiences({ town: 'san-pedro' }).map(item => item.slug)).toEqual(['altitude-diver', 'santiago-adventure', 'san-pedro-walk']);
    expect(selectPartnerExperiences({ town: 'santiago' }).map(item => item.slug)).toEqual(['santiago-adventure']);
    expect(selectPartnerExperiences({ lakeOnly: true }).map(item => item.slug)).not.toContain('antigua-a-pie');
  });
  it('searches bilingual names and categories without accents', () => {
    expect(selectPartnerExperiences({ query: 'buceo' }).map(item => item.slug)).toEqual(['altitude-diver', 'learn-to-dive']);
    expect(selectPartnerExperiences({ query: 'rilaj mam' }).map(item => item.slug)).toEqual(['santiago-adventure']);
    expect(selectPartnerExperiences({ query: 'luna llena' }).map(item => item.slug)).toEqual(['together', 'within']);
    expect(selectPartnerExperiences({ query: 'antigua walking' }).map(item => item.slug)).toEqual(['antigua-a-pie']);
  });
  it('creates inquiries only for request-based offers, never guides or unconfirmed retreats', () => {
    for (const item of PARTNER_EXPERIENCES) {
      if (item.status === 'inquiry') {
        expect(partnerInquiryMessage(item, 'es')).toContain('GuateRaw Travel');
        expect(partnerInquiryMessage(item, 'en')).toContain('Preferred date');
      } else {
        expect(partnerInquiryMessage(item, 'es')).toBeNull();
      }
    }
  });
});
