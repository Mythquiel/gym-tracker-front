import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '@/api/authService';
import { useAuth } from '@/auth/AuthContext';
import { RecoveryCard } from '@/components/auth/RecoveryCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/i18n/useTranslation';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // The fragment is not sent to the web server or included in referrer headers.
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState('');
  const invalidLink = invalid || !/^[A-Za-z0-9_-]{43}$/.test(token);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading || invalidLink) return;
    setError('');
    if (password !== confirmation) {
      setError(t('toast.passwordsMismatch'));
      return;
    }
    if (password.trim().length === 0 || password.length < 6) {
      setError(t('auth.resetPasswordRequirements'));
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError(t('auth.passwordTooLong'));
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      logout();
      setDone(true);
      setPassword('');
      setConfirmation('');
      navigate('/reset-password', { replace: true });
    } catch (err) {
      if (isAxiosError(err) && err.response?.data?.code === 'INVALID_RESET_TOKEN') {
        setInvalid(true);
      } else {
        setError(t('auth.recoveryError'));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <RecoveryCard title={t('auth.resetPasswordTitle')} description={t('auth.resetPasswordDescription')}>
      {done ? (
        <p role="status" className="rounded-md bg-primary/10 p-4 text-sm">{t('auth.resetPasswordSuccess')}</p>
      ) : invalidLink ? (
        <div className="space-y-4 text-sm">
          <p role="alert" className="rounded-md bg-destructive/10 p-3 text-destructive">{t('auth.invalidResetLink')}</p>
          <Button asChild className="w-full"><Link to="/forgot-password">{t('auth.requestNewResetLink')}</Link></Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
          {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label htmlFor="new-password">{t('settings.newPassword')}</Label>
            <Input id="new-password" type="password" autoComplete="new-password" required minLength={6} maxLength={72}
              value={password} onChange={(event) => setPassword(event.target.value)} disabled={loading}
              aria-describedby="password-requirements" />
            <p id="password-requirements" className="text-xs text-muted-foreground">{t('auth.resetPasswordRequirements')}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">{t('settings.confirmPassword')}</Label>
            <Input id="confirm-password" type="password" autoComplete="new-password" required minLength={6} maxLength={72}
              value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={loading} />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t('settings.changingPassword') : t('auth.saveNewPassword')}
          </Button>
        </form>
      )}
    </RecoveryCard>
  );
}
