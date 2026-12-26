import { siteLanguage } from '../shared/site-language';

/**
 * Names of the common fields (common-field-names.json has them in Chinese and English) in the other languages, a file for
 * each, read before the page is drawn. "@velocity" and the like are for fields with a number or a side in their name.
 */
export let ownFieldNames: Record<string, string> = {};

export async function loadOwnFieldNames() {
  const files = import.meta.glob<{ default: Record<string, string> }>('./field-names/*.json');
  const file = files[`./field-names/${siteLanguage}.json`];
  // Without it the game's own field names stand alone.
  if (file) ownFieldNames = await file().then((loaded) => loaded.default, () => ({}));
}
