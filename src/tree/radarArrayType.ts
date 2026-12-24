/** Exact sensor + model allow-list; never infer AESA from TWS/PD/electronic scanning. */
export type RadarArrayType = 'AESA' | 'PESA';
export const radarArrayEvidence: Record<string, { model: string; aliases?: string[]; type: RadarArrayType; source: string }> = {
  'us_an_apg_81': { model: 'AN/APG-81', type: 'AESA', source: 'https://www.northropgrumman.com/what-we-do/mission-solutions/advanced-sensing/an-apg-81-active-electronically-scanned-array-aesa-fire-control' },
  'cn_klj_j35': { model: 'KLJ-35', type: 'AESA', source: 'https://warthunder.com/en/news/10383-development-j-35-blue-shark-en' },
  'su_n_035e_ols_35': { model: 'N035E', aliases: ['N035'], type: 'PESA', source: 'https://forum.warthunder.com/t/su-35-35s-special-topic-technical-data-discussion/370251' },
  'su_v_004': { model: 'V004', type: 'PESA', source: 'https://www.radartutorial.eu/19.kartei/08.airborne2/en/karte009.en.html' },
  'cn_klj_10a': { model: 'KLJ-10A', type: 'AESA', source: 'https://wiki.warthunder.com/unit/j_10c' },
  'cn_klj_j16': { model: 'KLJ-16', type: 'AESA', source: 'https://wiki.warthunder.com/unit/j_16' },
  'us_an_apg_63_v_3': { model: 'AN/APG-63(V)3', type: 'AESA', source: 'https://boeing.mediaroom.com/2007-10-09-Boeing-Awarded-70-Million-Contract-for-Enhanced-F-15C-Radar' },
  'us_an_apg_79': { model: 'AN/APG-79', type: 'AESA', source: 'https://www.rtx.com/raytheon/what-we-do/air/ris-radars-history' },
  'us_an_apg_82_v_1': { model: 'AN/APG-82(V)1', type: 'AESA', source: 'https://www.rtx.com/raytheon/what-we-do/air/apg82v1' },
  'us_an_apg_83': { model: 'AN/APG-83', type: 'AESA', source: 'https://www.northropgrumman.com/what-we-do/mission-solutions/radars/sabr-scalable-agile-beam-radar-apg-83-aesa' },
  'il_el_m_2052': { model: 'ELTA EL/M-2052', aliases: ['EL/M-2052'], type: 'AESA', source: 'https://www.iai.co.il/product/elm-2052/' },
  'jp_j_apg_2': { model: 'J/APG-2', type: 'AESA', source: 'https://wiki.warthunder.com/unit/f_2a' },
  'uk_captor_ecrs_1_pirate': { model: 'CAPTOR ECRS Mk.1', type: 'AESA', source: 'https://www.services.hensoldt.net/products/ecrs-mk1-eurofighter-common-radar-system' },
  'uk_captor_ecrs_2_pirate': { model: 'CAPTOR ECRS Mk.2', type: 'AESA', source: 'https://uk.leonardo.com/documents/64103/22616345/LDO_UK24_00623%2BECRS%2BMK2%2BLQ.pdf/941e48cb-7bfa-4a05-ddd1-24df1934f444?t=1740640729437' },
  'sw_es_05': { model: 'ES-05', type: 'AESA', source: 'https://electronics.leonardo.com/documents/16277707/18405906/LDO_UK25_01594%2BRaven%2BES-05%2BLQ.pdf?t=1760606439635' },
  'fr_thales_rbe2': { model: 'Thales RBE2 AESA', aliases: ['RBE2 AESA'], type: 'AESA', source: 'https://www.thalesgroup.com/sites/default/files/investor/documents/Thales_-_investor_meeting_-_June_2024_2.pdf' },
  'su_n_010a': { model: 'N010AE Zhuk-AE', type: 'AESA', source: 'https://rostec.ru/en/media/pressrelease/2753/' },
  'su_n_011r': { model: 'N011R', type: 'PESA', source: 'https://warthunder.com/en/news/9393-development-su-30sm-in-thrust-we-trust-en' },
  'su_n_035e': { model: 'N035E', type: 'PESA', source: 'https://wiki.warthunder.com/unit/su_30sm2' },
  'su_n_011m': { model: 'N011M', type: 'PESA', source: 'https://ausairpower.net/APA-Flanker.html' },
};
export function radarArrayType(radar: { sensorPath: string; model: string }): RadarArrayType | null {
  const key = /^gamedata\/sensors\/([^/]+)\.blkx$/.exec(radar.sensorPath)?.[1];
  const evidence = key ? radarArrayEvidence[key] : undefined;
  return evidence && (evidence.model === radar.model || evidence.aliases?.includes(radar.model)) ? evidence.type : null;
}
