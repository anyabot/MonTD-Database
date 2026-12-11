import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applyHead } from '@altterisk/game-hub/meta/dom';
import { languageAlternates, languagePath } from '@altterisk/game-hub';
import { site, type PageMeta } from './meta';
import { LANG, LANG_CONFIG } from './i18n';

/** Title, description, canonical, language alternates and Open Graph tags for the current route. null leaves them as they are. */
export function usePageMeta(page: PageMeta | null) {
  const { pathname } = useLocation();
  const sig = page && JSON.stringify(page.noindex ? site.headTags(page, null)
    : [...site.headTags(page, site.canonicalUrl(languagePath(LANG_CONFIG, LANG, pathname))), ...languageAlternates(LANG_CONFIG, site.url, pathname)]);
  useEffect(() => {
    if (sig) applyHead(JSON.parse(sig));
  }, [sig]);
}
