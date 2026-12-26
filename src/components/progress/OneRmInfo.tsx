import { useId, useState } from 'react';
import { Info } from 'lucide-react';
import { useTranslation } from '@/i18n/useTranslation';

/** Info button that reveals a short explanation of the estimated 1RM right below the chart title. */
export function OneRmInfo() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <>
      <button
        type="button"
        aria-label={t('progress.info1RMButton')}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="-my-3 -mr-3 inline-flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <Info className="h-5 w-5" />
      </button>
      {open && (
        <p
          id={panelId}
          role="note"
          className="basis-full rounded-md border bg-muted/40 p-3 text-sm font-normal leading-relaxed text-muted-foreground"
        >
          {t('progress.info1RMText')}
        </p>
      )}
    </>
  );
}
