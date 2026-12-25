import { useState } from 'react';
import { authApi } from '@/api/authService';
import { RecoveryCard } from '@/components/auth/RecoveryCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/i18n/useTranslation';

export function ForgotPasswordPage() {
  const { t, lang } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      await authApi.forgotPassword({ email: email.trim(), language: lang });
      setSent(true);
    } catch {
      setError(t('auth.recoveryError'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <RecoveryCard title={t('auth.forgotPasswordTitle')} description={t('auth.forgotPasswordDescription')}>
      {sent ? (
        <div role="status" className="rounded-md bg-primary/10 p-4 text-sm space-y-2">
          <p>{t('auth.resetEmailSent')}</p>
          <p className="text-muted-foreground">{t('auth.resetEmailHint')}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
          {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            <Label htmlFor="recovery-email">{t('auth.email')}</Label>
            <Input id="recovery-email" type="email" autoComplete="email" required maxLength={255}
              value={email} onChange={(event) => setEmail(event.target.value)} disabled={loading}
              placeholder={t('auth.emailPlaceholder')} />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t('auth.sendingResetLink') : t('auth.sendResetLink')}
          </Button>
        </form>
      )}
    </RecoveryCard>
  );
}
