import { flushPendingSets } from '@/store/useGymStore';
import { useTranslation } from '@/i18n/useTranslation';
import { toast } from '@/hooks/use-toast';

/**
 * Returns a function that saves every unsaved set edit and resolves with true, or, if something could
 * not be saved, shows a toast and resolves with false. Callers that close, leave or log out of a
 * workout must stop when it returns false.
 */
export function useFlushSets() {
  const { t } = useTranslation();
  return async function flushOrWarn(): Promise<boolean> {
    try {
      await flushPendingSets();
      return true;
    } catch {
      toast({
        title: t('sync.saveFailedTitle'),
        description: t('sync.saveFailedDesc'),
        variant: 'destructive',
      });
      return false;
    }
  };
}
