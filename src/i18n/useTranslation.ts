import { useGymStore } from '@/store/useGymStore';
import { translations, TranslationKey } from './translations';

export function useTranslation() {
  const { settings } = useGymStore();
  const lang = settings.language || 'pl';

  function t(key: TranslationKey, params?: Record<string, string | number>): string {
    let text: string = translations[lang][key] || translations.pl[key] || key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v));
      });
    }
    return text;
  }

  return { t, lang };
}
