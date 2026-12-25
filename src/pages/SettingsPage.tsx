import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Moon, Sun, LogOut, Upload, Lock, EyeOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useGymStore } from '@/store/useGymStore';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { authApi } from '@/api/authService';
import { useTranslation } from '@/i18n/useTranslation';
import { TranslationKey } from '@/i18n/translations';
import { EQUIPMENT_FILTER_GROUPS } from '@/lib/translations';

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

function PreferencesCard() {
  const { settings, updateSettings } = useGymStore();
  const { t } = useTranslation();
  const hidden = settings.hiddenBodyParts;
  const hiddenEquip = settings.hiddenEquipment;

  const toggleBodyPart = (value: string) => {
    const next = hidden.includes(value)
      ? hidden.filter(v => v !== value)
      : [...hidden, value];
    updateSettings({ hiddenBodyParts: next });
  };

  const toggleEquipment = (value: string) => {
    const next = hiddenEquip.includes(value)
      ? hiddenEquip.filter(v => v !== value)
      : [...hiddenEquip, value];
    updateSettings({ hiddenEquipment: next });
  };

  const totalHidden = hidden.length + hiddenEquip.length;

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
          <Label className="text-sm font-medium">{t('preferences.bodyParts')}</Label>
          <div className="flex flex-wrap gap-2 mt-2">
            {BODY_PART_KEYS.map((bp) => {
              const isHidden = hidden.includes(bp.value);
              return (
                <Badge
                  key={bp.value}
                  variant={isHidden ? 'outline' : 'default'}
                  className={`min-h-11 sm:min-h-0 cursor-pointer px-3 py-1.5 text-xs touch-manipulation transition-opacity ${isHidden ? 'opacity-40 line-through' : ''}`}
                  onClick={() => toggleBodyPart(bp.value)}
                >
                  {t(bp.key)}
                </Badge>
              );
            })}
          </div>
        </div>
        <div>
          <Label className="text-sm font-medium">{t('preferences.equipment')}</Label>
          <div className="flex flex-wrap gap-2 mt-2">
            {EQUIP_PREF_OPTIONS.map((eq) => {
              const isHidden = hiddenEquip.includes(eq.value);
              return (
                <Badge
                  key={eq.value}
                  variant={isHidden ? 'outline' : 'default'}
                  className={`min-h-11 sm:min-h-0 cursor-pointer px-3 py-1.5 text-xs touch-manipulation transition-opacity ${isHidden ? 'opacity-40 line-through' : ''}`}
                  onClick={() => toggleEquipment(eq.value)}
                >
                  {eq.label}
                </Badge>
              );
            })}
          </div>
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
              <SelectTrigger className="w-32">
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
