import { describe, expect, it } from 'vitest';
import { PARTNER_EXPERIENCES, findPartnerExperience, getPartnerCopy, partnerHref, partnerInquiryMessage, selectPartnerExperiences } from './partner-experiences';

describe('Selected GuateRaw experiences', () => {
  it('publishes only diving and Santiago Adventure, with bilingual details and first-party sources', () => {
    expect(PARTNER_EXPERIENCES.map(item => item.slug)).toEqual(['altitude-diver', 'learn-to-dive', 'santiago-adventure']);
    for (const item of PARTNER_EXPERIENCES) {
      expect(item.image.startsWith('/images/partners/guateraw/')).toBe(true);
      expect(new URL(item.sourceUrl).hostname).toBe('guaterawtravel.com');
      expect(partnerHref(item, 'en')).toContain('/en/rutas-magicas/experiencias-aliadas/' + item.slug);
      expect(getPartnerCopy(item, 'en').title).toBeTruthy();
      expect(getPartnerCopy(item, 'es').title).toBeTruthy();
    }
    expect(findPartnerExperience('together')).toBeUndefined();
    expect(findPartnerExperience('private-airport-transfer')).toBeUndefined();
    expect(findPartnerExperience('san-pedro-walk')).toBeUndefined();
  });
  it('assigns only verified towns and searches in both languages', () => {
    expect(selectPartnerExperiences({ town: 'san-pedro' }).map(item => item.slug)).toEqual(['altitude-diver', 'santiago-adventure']);
    expect(selectPartnerExperiences({ town: 'santiago' }).map(item => item.slug)).toEqual(['santiago-adventure']);
    expect(selectPartnerExperiences({ query: 'buceo' }).map(item => item.slug)).toEqual(['altitude-diver', 'learn-to-dive']);
    expect(selectPartnerExperiences({ query: 'rilaj mam' }).map(item => item.slug)).toEqual(['santiago-adventure']);
    expect(selectPartnerExperiences({ query: 'luna llena' })).toEqual([]);
  });
  it('prepares quote inquiries for each published experience without accepting payment', () => {
    for (const item of PARTNER_EXPERIENCES) {
      expect(partnerInquiryMessage(item, 'es')).toContain('GuateRaw Travel');
      expect(partnerInquiryMessage(item, 'en')).toContain('Preferred date');
    }
  });
});
