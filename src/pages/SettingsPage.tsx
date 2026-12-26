import { useEffect, useState } from 'react';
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
import { Moon, Sun, LogOut, Upload, Lock, EyeOff, Flame, ShieldCheck, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useGymStore } from '@/store/useGymStore';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { authApi } from '@/api/authService';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { EQUIPMENT_FILTER_GROUPS } from '@/lib/translations';
import { getWeeklyGoal, setWeeklyGoal } from '@/lib/weeklyGoal';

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

/** "Selected" means shown: select all clears the hidden list, deselect all hides every option. */
function BulkButtons({ onSelectAll, onDeselectAll }: { onSelectAll: () => void; onDeselectAll: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-1">
      <Button type="button" variant="ghost" size="sm" className="h-9 px-2 text-xs" onClick={onSelectAll}>
        {t('preferences.selectAll')}
      </Button>
      <Button type="button" variant="ghost" size="sm" className="h-9 px-2 text-xs" onClick={onDeselectAll}>
        {t('preferences.deselectAll')}
      </Button>
    </div>
  );
}

const CALORIE_LIMITS = {
  weight: { min: 20, max: 400 },
  height: { min: 100, max: 250 },
  age: { min: 10, max: 100 },
};

/** Parses a typed number ("72,5" is fine); NaN when empty or out of range. */
function parseInRange(text: string, { min, max }: { min: number; max: number }, integer: boolean): number {
  const value = Number(text.trim().replace(',', '.'));
  if (!text.trim() || !Number.isFinite(value) || value < min || value > max) return NaN;
  return integer ? Math.round(value) : Math.round(value * 10) / 10;
}

function CaloriesCard() {
  const { settings, updateSettings } = useGymStore();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'male' | 'female' | 'none'>('none');
  const [saving, setSaving] = useState(false);

  // Keep the form in step with what is saved (initial load, discard, save).
  useEffect(() => {
    setWeight(settings.bodyWeightKg != null ? String(settings.bodyWeightKg) : '');
    setHeight(settings.heightCm != null ? String(settings.heightCm) : '');
    setAge(settings.ageYears != null ? String(settings.ageYears) : '');
    setSex(settings.sex ?? 'none');
  }, [settings.bodyWeightKg, settings.heightCm, settings.ageYears, settings.sex]);

  const weightValue = parseInRange(weight, CALORIE_LIMITS.weight, false);
  const heightValue = parseInRange(height, CALORIE_LIMITS.height, true);
  const ageValue = parseInRange(age, CALORIE_LIMITS.age, true);
  const valid = !isNaN(weightValue) && !isNaN(heightValue) && !isNaN(ageValue);
  const dirty =
    weightValue !== settings.bodyWeightKg ||
    heightValue !== settings.heightCm ||
    ageValue !== settings.ageYears ||
    sex !== (settings.sex ?? 'none');
  const complete = !!settings.bodyWeightKg && !!settings.heightCm && !!settings.ageYears;

  const handleToggle = async (enabled: boolean) => {
    const ok = await updateSettings({ caloriesEnabled: enabled });
    if (!ok) {
      toast({ title: t('calories.saveFailed'), variant: 'destructive' });
      void useGymStore.getState().fetchProfile();
    }
  };

  const handleSave = async () => {
    if (!valid) return;
    setSaving(true);
    const ok = await updateSettings({
      bodyWeightKg: weightValue,
      heightCm: heightValue,
      ageYears: ageValue,
      sex: sex === 'none' ? null : sex,
    });
    setSaving(false);
    toast(ok ? { title: t('calories.saved') } : { title: t('calories.saveFailed'), variant: 'destructive' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Flame className="h-5 w-5" />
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
          />
        </div>

        {settings.caloriesEnabled && (
          <div className="space-y-4 border-t pt-4">
            {!complete && (
              <p className="rounded-lg bg-muted/50 p-3 text-sm">{t('calories.fillIn')}</p>
            )}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="cal-weight">{t('calories.weight')}</Label>
                <Input
                  id="cal-weight"
                  inputMode="decimal"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  aria-invalid={!!weight && isNaN(weightValue)}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="cal-height">{t('calories.height')}</Label>
                <Input
                  id="cal-height"
                  inputMode="numeric"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  aria-invalid={!!height && isNaN(heightValue)}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="cal-age">{t('calories.age')}</Label>
                <Input
                  id="cal-age"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  aria-invalid={!!age && isNaN(ageValue)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cal-sex">{t('calories.sex')}</Label>
              <Select value={sex} onValueChange={(value: 'male' | 'female' | 'none') => setSex(value)}>
                <SelectTrigger id="cal-sex" className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('calories.sexNone')}</SelectItem>
                  <SelectItem value="female">{t('calories.sexFemale')}</SelectItem>
                  <SelectItem value="male">{t('calories.sexMale')}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{t('calories.sexHint')}</p>
            </div>
            {(weight || height || age) && !valid && (
              <p className="text-sm text-destructive">{t('calories.invalid')}</p>
            )}
            <Button onClick={handleSave} disabled={!valid || !dirty || saving} className="h-11 w-full sm:w-auto">
              {t('calories.save')}
            </Button>
            <p className="text-xs text-muted-foreground">{t('calories.disclaimer')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PreferencesCard() {
  const { settings, updateSettings } = useGymStore();
  const { toast } = useToast();
  const { t } = useTranslation();

  // Edits stay in a draft until "Save", so a whole set of filters can be changed and confirmed at once.
  const [hidden, setHidden] = useState(settings.hiddenBodyParts);
  const [hiddenEquip, setHiddenEquip] = useState(settings.hiddenEquipment);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setHidden(settings.hiddenBodyParts); }, [settings.hiddenBodyParts]);
  useEffect(() => { setHiddenEquip(settings.hiddenEquipment); }, [settings.hiddenEquipment]);

  const bodyPartValues = BODY_PART_KEYS.map((bp) => bp.value);
  const equipmentValues = EQUIP_PREF_OPTIONS.map((eq) => eq.value);

  const dirty = !sameSet(hidden, settings.hiddenBodyParts) || !sameSet(hiddenEquip, settings.hiddenEquipment);
  const totalHidden = hidden.length + hiddenEquip.length;

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const handleSave = async () => {
    setSaving(true);
    const ok = await updateSettings({ hiddenBodyParts: hidden, hiddenEquipment: hiddenEquip });
    setSaving(false);
    toast(ok
      ? { title: t('preferences.saved') }
      : { title: t('toast.error'), description: t('preferences.saveFailed'), variant: 'destructive' });
  };

  const handleDiscard = () => {
    setHidden(settings.hiddenBodyParts);
    setHiddenEquip(settings.hiddenEquipment);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <EyeOff className="h-5 w-5" />
          {t('preferences.title')}
        </CardTitle>
        <CardDescription>
          {t('preferences.desc')}
          {totalHidden > 0 && (
            <span className="ml-2 text-primary font-medium">({totalHidden} {t('preferences.hiddenCount')})</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <Label className="text-sm font-medium">{t('preferences.bodyParts')}</Label>
            <BulkButtons onSelectAll={() => setHidden([])} onDeselectAll={() => setHidden(bodyPartValues)} />
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {BODY_PART_KEYS.map((bp) => {
              const isHidden = hidden.includes(bp.value);
              return (
                <Badge
                  key={bp.value}
                  variant={isHidden ? 'outline' : 'default'}
                  className={`min-h-11 sm:min-h-0 cursor-pointer px-3 py-1.5 text-xs touch-manipulation transition-opacity ${isHidden ? 'opacity-40 line-through' : ''}`}
                  onClick={() => setHidden(toggle(hidden, bp.value))}
                >
                  {t(bp.key)}
                </Badge>
              );
            })}
          </div>
        </div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <Label className="text-sm font-medium">{t('preferences.equipment')}</Label>
            <BulkButtons onSelectAll={() => setHiddenEquip([])} onDeselectAll={() => setHiddenEquip(equipmentValues)} />
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {EQUIP_PREF_OPTIONS.map((eq) => {
              const isHidden = hiddenEquip.includes(eq.value);
              return (
                <Badge
                  key={eq.value}
                  variant={isHidden ? 'outline' : 'default'}
                  className={`min-h-11 sm:min-h-0 cursor-pointer px-3 py-1.5 text-xs touch-manipulation transition-opacity ${isHidden ? 'opacity-40 line-through' : ''}`}
                  onClick={() => setHiddenEquip(toggle(hiddenEquip, eq.value))}
                >
                  {eq.label}
                </Badge>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t pt-4">
          {dirty && <p className="text-sm text-muted-foreground">{t('preferences.unsaved')}</p>}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="h-11 sm:min-w-44" disabled={!dirty || saving} onClick={handleSave}>
              {t('preferences.save')}
            </Button>
            {dirty && (
              <Button type="button" variant="outline" className="h-11" disabled={saving} onClick={handleDiscard}>
                {t('preferences.discard')}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function WeeklyGoalCard() {
  const { t } = useTranslation();
  const [goal, setGoal] = useState(getWeeklyGoal);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.trainingGoal')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Label htmlFor="weekly-goal">{t('settings.weeklyGoal')}</Label>
            <p className="text-sm text-muted-foreground">{t('settings.weeklyGoalDesc')}</p>
          </div>
          <Select value={String(goal)} onValueChange={(value) => setGoal(setWeeklyGoal(parseInt(value, 10)))}>
            <SelectTrigger id="weekly-goal" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const { settings, updateSettings, migrateFromLocalStorage } = useGymStore();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [migrating, setMigrating] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const hasLocalData = !!localStorage.getItem('gym-progress-storage');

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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: t('toast.error'), description: t('toast.passwordsMismatch'), variant: 'destructive' });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: t('toast.error'), description: t('toast.passwordTooShort'), variant: 'destructive' });
      return;
    }
    setChangingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      toast({ title: t('toast.success'), description: t('toast.passwordChanged') });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast({
        title: t('toast.error'),
        description: err.response?.data?.error || t('toast.passwordChangeError'),
        variant: 'destructive',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('settings.title')}</h1>

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.account')}</CardTitle>
          <CardDescription>{t('settings.accountDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{user?.displayName || user?.username}</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
            <Button variant="outline" onClick={logout}>
              <LogOut className="h-4 w-4 mr-2" />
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

      <WeeklyGoalCard />

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.changePassword')}</CardTitle>
          <CardDescription>{t('settings.changePasswordDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">{t('settings.currentPassword')}</Label>
              <input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">{t('settings.newPassword')}</Label>
              <input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t('settings.confirmPassword')}</Label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" disabled={changingPassword} className="w-full">
              <Lock className="h-4 w-4 mr-2" />
              {changingPassword ? t('settings.changingPassword') : t('settings.changePasswordButton')}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.appearance')}</CardTitle>
          <CardDescription>{t('settings.appearanceDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label>{t('settings.theme')}</Label>
              <p className="text-sm text-muted-foreground">
                {t('settings.themeDesc')}
              </p>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => updateSettings({ darkMode: !settings.darkMode })}
            >
              {settings.darkMode ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </Button>
          </div>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Label>{t('settings.language')}</Label>
              <p className="text-sm text-muted-foreground">
                {t('settings.languageDesc')}
              </p>
            </div>
            <Select
              value={settings.language}
              onValueChange={(value: 'pl' | 'en') =>
                updateSettings({ language: value })
              }
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pl">{t('settings.polish')}</SelectItem>
                <SelectItem value="en">{t('settings.english')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.units')}</CardTitle>
          <CardDescription>{t('settings.unitsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Label htmlFor="weight-unit">{t('settings.weightUnit')}</Label>
            <Select
              value={settings.weightUnit}
              onValueChange={(value: 'kg' | 'lbs') =>
                updateSettings({ weightUnit: value })
              }
            >
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="kg">{t('settings.kg')}</SelectItem>
                <SelectItem value="lbs">{t('settings.lbs')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Label htmlFor="rest-time">{t('settings.defaultRestTime')}</Label>
            <Select
              value={settings.defaultRestTime.toString()}
              onValueChange={(value) =>
                updateSettings({ defaultRestTime: parseInt(value) })
              }
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30s</SelectItem>
                <SelectItem value="60">60s</SelectItem>
                <SelectItem value="90">90s</SelectItem>
                <SelectItem value="120">120s</SelectItem>
                <SelectItem value="180">180s</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <CaloriesCard />

      <PreferencesCard />

      {hasLocalData && (
        <Card className="border-primary/50">
          <CardHeader>
            <CardTitle>{t('settings.migration')}</CardTitle>
            <CardDescription>
              {t('settings.migrationDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleMigrate} disabled={migrating} className="w-full">
              <Upload className="h-4 w-4 mr-2" />
              {migrating ? t('settings.migrating') : t('settings.migrateButton')}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Gymmetry</CardTitle>
          <CardDescription>Log · Track · Progress</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span className="text-muted-foreground">{t('settings.version')}</span>
            <span className="font-medium">1.0</span>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span className="text-muted-foreground">{t('settings.contact')}</span>
            <a href="mailto:ma.switala@gmail.com" className="font-medium text-primary hover:underline">
              ma.switala@gmail.com
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
