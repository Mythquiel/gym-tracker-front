import { useEffect, useId, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Link } from 'react-router-dom';
import { Moon, Sun, LogOut, Upload, Lock, Flame, ShieldCheck, ChevronRight, Check, Loader2, TriangleAlert } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { authApi } from '@/api/authService';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { EQUIPMENT_FILTER_GROUPS } from '@/lib/translations';
import { useWeeklyGoal } from '@/lib/weeklyGoal';
import { CALORIE_LIMITS, parseBodyField, visibleFieldErrors, type BodyField } from '@/lib/bodyData';
import { viewOf } from '@/lib/loadState';
import { useSaveStatus } from '@/hooks/useSaveStatus';
import { SaveStatus } from '@/components/state/SaveStatus';
import { ErrorState } from '@/components/state/ErrorState';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { FormError } from '@/components/auth/FormError';
import { FieldError } from '@/components/auth/FieldError';
import { authErrorKind, authErrorMessage } from '@/lib/authErrors';
import { validatePasswordChange, type PasswordChangeField } from '@/lib/authValidation';
import { cn } from '@/lib/utils';

const BODY_PART_KEYS: { value: string; key: TranslationKey }[] = [
  { value: 'chest', key: 'bodyPart.chest' },
  { value: 'back', key: 'bodyPart.back' },
  { value: 'shoulders', key: 'bodyPart.shoulders' },
  { value: 'upper_arms', key: 'bodyPart.arms' },
  { value: 'forearms', key: 'bodyPart.forearms' },
  { value: 'upper_legs', key: 'bodyPart.legs' },
  { value: 'glutes', key: 'bodyPart.glutes' },
  { value: 'lower_legs', key: 'bodyPart.calves' },
  { value: 'core', key: 'bodyPart.abs' },
  { value: 'full_body', key: 'bodyPart.fullBody' },
  { value: 'cardio', key: 'bodyPart.cardio' },
];

const EQUIP_PREF_OPTIONS = EQUIPMENT_FILTER_GROUPS.filter(g => g.value !== 'all');

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v) => b.includes(v));
}

/** A titled part of the page: an h2 with a one-line description, then its cards. */
function Section({ id, title, description, children }: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-3">
      <div>
        <h2 id={`${id}-heading`} className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** A labelled setting: text on the left, the control on the right (below it on phones). */
function SettingRow({ label, description, controlId, inline = false, children }: {
  label: string;
  description?: string;
  /** Small control (an icon button): stays beside the text on phones too. */
  inline?: boolean;
  /** id of the control the label points to. Without it the label is plain text and the control is named otherwise. */
  controlId?: string;
  children: (describedBy: string | undefined) => React.ReactNode;
}) {
  const descId = useId();
  return (
    <div className={cn('flex gap-2 sm:items-center sm:justify-between sm:gap-4', inline ? 'items-center justify-between' : 'flex-col items-start sm:flex-row')}>
      <div className="min-w-0">
        {controlId
          ? <Label htmlFor={controlId} className="text-base leading-snug">{label}</Label>
          : <p className="text-base font-medium leading-snug">{label}</p>}
        {description && <p id={descId} className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children(description ? descId : undefined)}
    </div>
  );
}

/** Explains why profile-backed settings are switched off, and lets the user load them again. */
function ProfileBanner() {
  const { t } = useTranslation();
  const profile = useGymStore((s) => s.loadState.profile);
  const retryLoad = useGymStore((s) => s.retryLoad);
  const [retrying, setRetrying] = useState(false);
  const view = viewOf(profile);
  if (view === 'ready') return null;

  const retry = async () => {
    setRetrying(true);
    try { await retryLoad('profile'); } finally { setRetrying(false); }
  };

  if (view === 'loading' && !retrying) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-2xl bg-card p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {t('state.settingsLoading')}
      </p>
    );
  }
  return (
    <div className="rounded-2xl bg-card p-2">
      <ErrorState compact title={t('state.error.profile')} kind={profile.errorKind} onRetry={retry} retrying={retrying} />
      <p className="px-3 pb-3 text-center text-sm text-muted-foreground">{t('state.settingsLocked')}</p>
    </div>
  );
}

/** "Selected" means shown: select all clears the hidden list, deselect all hides every option. */
function BulkButtons({ onSelectAll, onDeselectAll, disabled }: { onSelectAll: () => void; onDeselectAll: () => void; disabled: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-1">
      <Button type="button" variant="ghost" size="sm" className="h-11 px-3 text-xs md:h-9" disabled={disabled} onClick={onSelectAll}>
        {t('preferences.selectAll')}
      </Button>
      <Button type="button" variant="ghost" size="sm" className="h-11 px-3 text-xs md:h-9" disabled={disabled} onClick={onDeselectAll}>
        {t('preferences.deselectAll')}
      </Button>
    </div>
  );
}

/** A shown/hidden option. A real toggle button: keyboard operable, announced as pressed, and the state is not only colour (check + strike-through). */
function OptionChip({ label, shown, disabled, onToggle }: { label: string; shown: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={shown}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors md:min-h-8',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'disabled:cursor-not-allowed disabled:opacity-50',
        shown
          ? 'border-transparent bg-primary text-primary-foreground'
          : 'border-input bg-transparent text-muted-foreground line-through',
      )}
    >
      {shown && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
      {label}
    </button>
  );
}

function CaloriesCard({ locked }: { locked: boolean }) {
  const { settings, updateSettings } = useGymStore();
  const { t } = useTranslation();
  const toggleStatus = useSaveStatus();
  const dataStatus = useSaveStatus();

  const [values, setValues] = useState<Record<BodyField, string>>({ weight: '', height: '', age: '' });
  const [touched, setTouched] = useState<Partial<Record<BodyField, boolean>>>({});
  const [sex, setSex] = useState<'male' | 'female' | 'none'>('none');

  // Keep the form in step with what is saved (initial load, discard, save).
  useEffect(() => {
    setValues({
      weight: settings.bodyWeightKg != null ? String(settings.bodyWeightKg) : '',
      height: settings.heightCm != null ? String(settings.heightCm) : '',
      age: settings.ageYears != null ? String(settings.ageYears) : '',
    });
    setSex(settings.sex ?? 'none');
    setTouched({});
  }, [settings.bodyWeightKg, settings.heightCm, settings.ageYears, settings.sex]);

  const weightValue = parseBodyField('weight', values.weight);
  const heightValue = parseBodyField('height', values.height);
  const ageValue = parseBodyField('age', values.age);
  const valid = !isNaN(weightValue) && !isNaN(heightValue) && !isNaN(ageValue);
  const dirty =
    weightValue !== settings.bodyWeightKg ||
    heightValue !== settings.heightCm ||
    ageValue !== settings.ageYears ||
    sex !== (settings.sex ?? 'none');
  const complete = !!settings.bodyWeightKg && !!settings.heightCm && !!settings.ageYears;
  const errors = visibleFieldErrors(values, touched);
  const saving = dataStatus.phase === 'saving';
  const latestBody = useRef({ valid, weightValue, heightValue, ageValue, sex });
  latestBody.current = { valid, weightValue, heightValue, ageValue, sex };

  const handleToggle = (enabled: boolean) =>
    void toggleStatus.save('calories-enabled', () => updateSettings({ caloriesEnabled: enabled }));

  const handleSave = () => {
    if (!valid || saving) return;
    // Not applied before the server accepts it: the typed values stay in the form if saving fails. Retry sends what is
    // in the form at that moment (read from a ref), never an older copy.
    void dataStatus.save('body-data', async () => {
      const latest = latestBody.current;
      if (!latest.valid) return false;
      return updateSettings({
        bodyWeightKg: latest.weightValue,
        heightCm: latest.heightValue,
        ageYears: latest.ageValue,
        sex: latest.sex === 'none' ? null : latest.sex,
      }, { optimistic: false });
    });
  };

  const fields: { field: BodyField; id: string; label: TranslationKey; inputMode: 'decimal' | 'numeric'; autoComplete?: string }[] = [
    { field: 'weight', id: 'cal-weight', label: 'calories.weight', inputMode: 'decimal' },
    { field: 'height', id: 'cal-height', label: 'calories.height', inputMode: 'numeric' },
    { field: 'age', id: 'cal-age', label: 'calories.age', inputMode: 'numeric' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3} className="flex items-center gap-2">
          <Flame className="h-5 w-5" aria-hidden="true" />
          {t('calories.title')}
        </CardTitle>
        <CardDescription>{t('calories.desc')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="calories-enabled" className="text-base leading-snug">
            {t('calories.enable')}
          </Label>
          <Switch
            id="calories-enabled"
            checked={settings.caloriesEnabled}
            onCheckedChange={handleToggle}
            disabled={locked}
          />
        </div>
        <SaveStatus phase={toggleStatus.phase} onRetry={toggleStatus.retry} reverted className="-mt-2" />

        {settings.caloriesEnabled && (
          <div className="space-y-4 border-t pt-4">
            {!complete && (
              <p className="rounded-lg bg-muted/50 p-3 text-sm">{t('calories.fillIn')}</p>
            )}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {fields.map(({ field, id, label, inputMode }) => {
                const invalid = errors.includes(field);
                return (
                  <div key={field} className="min-w-0 space-y-2">
                    <Label htmlFor={id}>{t(label)}</Label>
                    <Input
                      id={id}
                      name={id}
                      inputMode={inputMode}
                      autoComplete="off"
                      enterKeyHint="done"
                      value={values[field]}
                      disabled={locked}
                      onChange={(e) => setValues((v) => ({ ...v, [field]: e.target.value }))}
                      onBlur={() => setTouched((tc) => ({ ...tc, [field]: true }))}
                      aria-invalid={invalid}
                      aria-describedby={invalid ? `${id}-error` : undefined}
                    />
                  </div>
                );
              })}
            </div>
            {errors.length > 0 && (
              <ul className="space-y-1">
                {errors.map((field) => (
                  <li key={field} id={`cal-${field}-error`} role="alert" className="flex items-start gap-2 text-sm text-destructive">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {t(`calories.err.${field}` as TranslationKey)}
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-2">
              <Label htmlFor="cal-sex">{t('calories.sex')}</Label>
              <Select value={sex} disabled={locked} onValueChange={(value: 'male' | 'female' | 'none') => setSex(value)}>
                <SelectTrigger id="cal-sex" aria-describedby="cal-sex-hint" className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('calories.sexNone')}</SelectItem>
                  <SelectItem value="female">{t('calories.sexFemale')}</SelectItem>
                  <SelectItem value="male">{t('calories.sexMale')}</SelectItem>
                </SelectContent>
              </Select>
              <p id="cal-sex-hint" className="text-xs text-muted-foreground">{t('calories.sexHint')}</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <Button onClick={handleSave} disabled={locked || !valid || !dirty || saving} className="h-11 w-full sm:w-auto">
                {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
                {t('calories.save')}
              </Button>
              <SaveStatus phase={dataStatus.phase} onRetry={dataStatus.retry} unsaved={dirty && !saving} />
            </div>
            <p className="text-xs text-muted-foreground">{t('calories.disclaimer')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PreferencesCard({ locked }: { locked: boolean }) {
  const { settings, updateSettings } = useGymStore();
  const { t } = useTranslation();
  const status = useSaveStatus();

  // Edits stay in a draft until "Save", so a whole set of filters can be changed and confirmed at once.
  const [hidden, setHidden] = useState(settings.hiddenBodyParts);
  const [hiddenEquip, setHiddenEquip] = useState(settings.hiddenEquipment);

  useEffect(() => { setHidden(settings.hiddenBodyParts); }, [settings.hiddenBodyParts]);
  useEffect(() => { setHiddenEquip(settings.hiddenEquipment); }, [settings.hiddenEquipment]);

  const bodyPartValues = BODY_PART_KEYS.map((bp) => bp.value);
  const equipmentValues = EQUIP_PREF_OPTIONS.map((eq) => eq.value);

  const dirty = !sameSet(hidden, settings.hiddenBodyParts) || !sameSet(hiddenEquip, settings.hiddenEquipment);
  const totalHidden = hidden.length + hiddenEquip.length;
  const saving = status.phase === 'saving';
  const latestDraft = useRef({ hidden, hiddenEquip });
  latestDraft.current = { hidden, hiddenEquip };

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const handleSave = () => {
    if (saving) return;
    // The draft stays in the form if saving fails; the store only changes once the server accepted it. Retry sends the
    // draft as it is then (ref), not the copy from the failed attempt.
    void status.save('preferences', () => updateSettings(
      { hiddenBodyParts: latestDraft.current.hidden, hiddenEquipment: latestDraft.current.hiddenEquip },
      { optimistic: false },
    ));
  };

  const handleDiscard = () => {
    setHidden(settings.hiddenBodyParts);
    setHiddenEquip(settings.hiddenEquipment);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>{t('preferences.title')}</CardTitle>
        <CardDescription>
          {t('settings.preferencesHint')}
          {totalHidden > 0 && (
            <span className="ml-2 font-medium text-primary">({totalHidden} {t('preferences.hiddenCount')})</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div role="group" aria-labelledby="pref-body-label">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p id="pref-body-label" className="text-sm font-medium">{t('preferences.bodyParts')}</p>
            <BulkButtons disabled={locked} onSelectAll={() => setHidden([])} onDeselectAll={() => setHidden(bodyPartValues)} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {BODY_PART_KEYS.map((bp) => (
              <OptionChip
                key={bp.value}
                label={t(bp.key)}
                shown={!hidden.includes(bp.value)}
                disabled={locked}
                onToggle={() => setHidden(toggle(hidden, bp.value))}
              />
            ))}
          </div>
        </div>
        <div role="group" aria-labelledby="pref-equip-label">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p id="pref-equip-label" className="text-sm font-medium">{t('preferences.equipment')}</p>
            <BulkButtons disabled={locked} onSelectAll={() => setHiddenEquip([])} onDeselectAll={() => setHiddenEquip(equipmentValues)} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {EQUIP_PREF_OPTIONS.map((eq) => (
              <OptionChip
                key={eq.value}
                label={eq.label}
                shown={!hiddenEquip.includes(eq.value)}
                disabled={locked}
                onToggle={() => setHiddenEquip(toggle(hiddenEquip, eq.value))}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <Button type="button" className="h-11 sm:min-w-44" disabled={locked || !dirty || saving} onClick={handleSave}>
              {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
              {t('preferences.save')}
            </Button>
            <Button type="button" variant="outline" className="h-11" disabled={locked || !dirty || saving} onClick={handleDiscard}>
              {t('preferences.discard')}
            </Button>
          </div>
          <SaveStatus phase={status.phase} onRetry={status.retry} unsaved={dirty && !saving} />
        </div>
      </CardContent>
    </Card>
  );
}

function ChangePasswordCard() {
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<PasswordChangeField, string>>({ current: '', new: '', confirm: '' });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<PasswordChangeField, TranslationKey>>>({});
  const [changing, setChanging] = useState(false);
  const [serverError, setServerError] = useState('');
  const [currentRejected, setCurrentRejected] = useState(false);
  const [done, setDone] = useState(false);
  const IDS: Record<PasswordChangeField, string> = { current: 'currentPassword', new: 'newPassword', confirm: 'confirmPassword' };

  const edit = (field: PasswordChangeField) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    if (field === 'current') setCurrentRejected(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changing) return;
    setDone(false);
    setServerError('');
    setCurrentRejected(false);
    // noValidate: required / minLength are checked here so the message is localized and next to the field.
    const errors = validatePasswordChange(values);
    setFieldErrors(errors);
    const first = (['current', 'new', 'confirm'] as PasswordChangeField[]).find((f) => errors[f]);
    if (first) {
      document.getElementById(IDS[first])?.focus();
      return;
    }
    setChanging(true);
    try {
      await authApi.changePassword({ currentPassword: values.current, newPassword: values.new });
      setDone(true);
      setValues({ current: '', new: '', confirm: '' });
    } catch (err: unknown) {
      const online = navigator.onLine !== false;
      if (authErrorKind(err, online) === 'invalid-credentials') {
        // A 401 here means the current password is wrong, not that the login failed.
        setCurrentRejected(true);
        setFieldErrors({ current: 'settings.currentPasswordWrong' });
        document.getElementById(IDS.current)?.focus();
      } else {
        setServerError(authErrorMessage(err, online, t, 'toast.passwordChangeError'));
      }
    } finally {
      setChanging(false);
    }
  };

  const fieldProps = (field: PasswordChangeField, hint?: string) => ({
    id: IDS[field],
    value: values[field],
    onChange: edit(field),
    'aria-invalid': !!fieldErrors[field] || (field === 'current' && currentRejected),
    'aria-describedby': [fieldErrors[field] ? `${IDS[field]}-error` : null, hint ?? null].filter(Boolean).join(' ') || undefined,
  });
  const fieldError = (field: PasswordChangeField) => fieldErrors[field]
    ? <FieldError id={`${IDS[field]}-error`}>{t(fieldErrors[field]!)}</FieldError>
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>{t('settings.changePassword')}</CardTitle>
        <CardDescription>{t('settings.changePasswordDesc')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4" aria-busy={changing}>
          {serverError && <FormError id="password-error">{serverError}</FormError>}
          {done && (
            <p role="status" className="flex items-start gap-2 rounded-md bg-primary/10 p-3 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('settings.passwordSaved')}
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="currentPassword">{t('settings.currentPassword')}</Label>
            <PasswordInput name="current-password" autoComplete="current-password" required {...fieldProps('current')} />
            {fieldError('current')}
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">{t('settings.newPassword')}</Label>
            <PasswordInput name="new-password" autoComplete="new-password" required minLength={6} {...fieldProps('new', 'newPassword-hint')} />
            <p id="newPassword-hint" className="text-xs text-muted-foreground">{t('settings.passwordRequirements')}</p>
            {fieldError('new')}
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">{t('settings.confirmPassword')}</Label>
            <PasswordInput name="confirm-password" autoComplete="new-password" required minLength={6} {...fieldProps('confirm')} />
            {fieldError('confirm')}
          </div>
          <Button type="submit" disabled={changing} className="h-11 w-full">
            {changing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Lock aria-hidden="true" />}
            {changing ? t('settings.changingPassword') : t('settings.changePasswordButton')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const { settings, updateSettings, migrateFromLocalStorage } = useGymStore();
  const profileLoad = useGymStore((s) => s.loadState.profile);
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [migrating, setMigrating] = useState(false);
  const [goal, setGoal] = useWeeklyGoal(user?.id);
  const appearanceStatus = useSaveStatus();
  const trainingStatus = useSaveStatus();

  const hasLocalData = !!localStorage.getItem('gym-progress-storage');
  // Until the saved profile has loaded, the controls show defaults (for example "kg" for someone who uses "lbs").
  // Editing those would be guessing, and saving the body-data / preference forms would overwrite the real values.
  const locked = viewOf(profileLoad) !== 'ready';

  const handleMigrate = async () => {
    setMigrating(true);
    try {
      const result = await migrateFromLocalStorage();
      if (result) {
        toast({
          title: t('toast.migrationDone'),
          description: t('toast.migrationResult', { workouts: result.workouts, sets: result.sets }),
        });
      } else {
        toast({
          title: t('toast.noData'),
          description: t('toast.noDataToMigrate'),
        });
      }
    } catch {
      toast({
        title: t('toast.migrationError'),
        description: t('toast.migrationErrorDesc'),
        variant: 'destructive',
      });
    } finally {
      setMigrating(false);
    }
  };

  const setTheme = () => {
    const darkMode = !settings.darkMode;
    void appearanceStatus.save('theme', () => updateSettings({ darkMode }));
  };
  const saveTraining = (key: string, updates: Parameters<typeof updateSettings>[0]) =>
    void trainingStatus.save(key, () => updateSettings(updates));

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold sm:text-3xl">{t('settings.title')}</h1>

      <ProfileBanner />

      <Section id="appearance" title={t('settings.section.appearance')} description={t('settings.section.appearanceDesc')}>
        <Card>
          <CardContent className="space-y-4 pt-4 sm:pt-6">
            <div className="space-y-1">
              <SettingRow inline label={t('settings.theme')} description={t('settings.themeDesc')}>
                {(describedBy) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-11 w-11"
                    disabled={locked}
                    aria-label={t(settings.darkMode ? 'nav.lightMode' : 'nav.darkMode')}
                    aria-describedby={describedBy}
                    onClick={setTheme}
                  >
                    {settings.darkMode ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
                  </Button>
                )}
              </SettingRow>
              <SaveStatus phase={appearanceStatus.phase} onRetry={appearanceStatus.retry} reverted />
            </div>
            <SettingRow label={t('settings.language')} description={`${t('settings.languageDesc')}. ${t('settings.storedOnDevice')}`} controlId="language">
              {(describedBy) => (
                <Select
                  value={settings.language}
                  onValueChange={(value: 'pl' | 'en') => { void updateSettings({ language: value }); }}
                >
                  <SelectTrigger id="language" aria-describedby={describedBy} className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pl">{t('settings.polish')}</SelectItem>
                    <SelectItem value="en">{t('settings.english')}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </SettingRow>
          </CardContent>
        </Card>
      </Section>

      <Section id="training" title={t('settings.section.training')} description={t('settings.section.trainingDesc')}>
        <Card>
          <CardContent className="space-y-4 pt-4 sm:pt-6">
            <SettingRow label={t('settings.weeklyGoal')} description={t('settings.weeklyGoalDesc')} controlId="weekly-goal">
              {(describedBy) => (
                <Select value={String(goal)} onValueChange={(value) => setGoal(parseInt(value, 10))}>
                  <SelectTrigger id="weekly-goal" aria-describedby={describedBy} className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </SettingRow>
            <SettingRow label={t('settings.weightUnit')} description={t('settings.unitsDesc')} controlId="weight-unit">
              {(describedBy) => (
                <Select
                  value={settings.weightUnit}
                  disabled={locked}
                  onValueChange={(value: 'kg' | 'lbs') => saveTraining('weight-unit', { weightUnit: value })}
                >
                  <SelectTrigger id="weight-unit" aria-describedby={describedBy} className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kg">{t('settings.kg')}</SelectItem>
                    <SelectItem value="lbs">{t('settings.lbs')}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </SettingRow>
            <SettingRow label={t('settings.defaultRestTime')} controlId="rest-time">
              {() => (
                <Select
                  value={settings.defaultRestTime.toString()}
                  disabled={locked}
                  onValueChange={(value) => saveTraining('rest-time', { defaultRestTime: parseInt(value, 10) })}
                >
                  <SelectTrigger id="rest-time" className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[30, 60, 90, 120, 180].map((s) => (
                      <SelectItem key={s} value={String(s)}>{s}s</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </SettingRow>
            <SaveStatus phase={trainingStatus.phase} onRetry={trainingStatus.retry} reverted className="-mt-2" />
          </CardContent>
        </Card>

        <CaloriesCard locked={locked} />
      </Section>

      <Section id="exercises" title={t('settings.section.exercises')} description={t('settings.section.exercisesDesc')}>
        <PreferencesCard locked={locked} />
      </Section>

      <Section id="account" title={t('settings.section.account')} description={t('settings.section.accountDesc')}>
        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium">{user?.displayName || user?.username}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
              </div>
              <Button variant="outline" className="h-11" onClick={logout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t('settings.logout')}
              </Button>
            </div>
          </CardContent>
        </Card>

        {user?.isAdmin && (
          // On mobile the bottom nav has no admin entry; the desktop sidebar has its own link.
          <Link to="/admin"
            className="flex min-h-14 items-center gap-3 rounded-2xl bg-card p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t('nav.admin')}</span>
              <span className="block text-sm text-muted-foreground">{t('settings.adminDesc')}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        )}

        <ChangePasswordCard />

        {hasLocalData && (
          <Card className="border-primary/50">
            <CardHeader>
              <CardTitle role="heading" aria-level={3}>{t('settings.migration')}</CardTitle>
              <CardDescription>
                {t('settings.migrationDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleMigrate} disabled={migrating} className="h-11 w-full">
                {migrating ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
                {migrating ? t('settings.migrating') : t('settings.migrateButton')}
              </Button>
            </CardContent>
          </Card>
        )}
      </Section>

      <Section id="about" title={t('settings.section.about')} description="Gymmetry · Log · Track · Progress">
        <Card>
          <CardContent className="space-y-2 pt-4 sm:pt-6">
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="text-muted-foreground">{t('settings.version')}</span>
              <span className="font-medium">1.0</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="text-muted-foreground">{t('settings.contact')}</span>
              <a href="mailto:ma.switala@gmail.com" className="inline-flex min-h-11 items-center rounded-md font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                ma.switala@gmail.com
              </a>
            </div>
          </CardContent>
        </Card>
      </Section>
    </div>
  );
}
