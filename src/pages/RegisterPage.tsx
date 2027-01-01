import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dumbbell, Loader2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTranslation } from '@/i18n/useTranslation';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { FormError } from '@/components/auth/FormError';
import { authErrorMessage } from '@/lib/authErrors';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  // Invitation e-mails link to /register?invite=CODE, so the code is already filled in.
  const [inviteCode, setInviteCode] = useState(searchParams.get('invite') ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // No autofocus here: the form is longer than the screen above the keyboard, and the invite link pre-fills the first field.

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setLoading(true);
    try {
      await register(email.trim(), username.trim(), password, inviteCode.trim(), displayName.trim() || undefined);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(authErrorMessage(err, navigator.onLine !== false, t, 'auth.registerError'));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="auth-page flex items-center justify-center bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <Dumbbell className="h-10 w-10 text-primary" aria-hidden="true" />
          </div>
          <CardTitle role="heading" aria-level={1} className="text-2xl tracking-tight">{t('auth.appName')}</CardTitle>
          <p className="text-xs text-muted-foreground tracking-widest mt-1">{t('auth.slogan')}</p>
          <CardDescription className="mt-3">{t('auth.registerTitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
            {error && <FormError id="register-error">{error}</FormError>}
            <div className="space-y-2">
              <Label htmlFor="inviteCode">{t('auth.inviteCode')}</Label>
              <Input
                id="inviteCode"
                name="inviteCode"
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
                placeholder={t('auth.inviteCodePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <Input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder={t('auth.emailPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">{t('auth.username')}</Label>
              <Input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                aria-describedby="username-hint"
              />
              <p id="username-hint" className="text-xs text-muted-foreground">{t('auth.usernameMin')}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayName">{t('auth.displayName')}</Label>
              <Input
                id="displayName"
                name="name"
                type="text"
                autoComplete="name"
                autoCapitalize="words"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('auth.optional')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <PasswordInput
                id="password"
                name="new-password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                aria-describedby="password-hint"
              />
              <p id="password-hint" className="text-xs text-muted-foreground">{t('auth.passwordMin')}</p>
            </div>
            <Button type="submit" className="h-11 w-full" disabled={loading}>
              {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
              {loading ? t('auth.registering') : t('auth.registerButton')}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {t('auth.hasAccount')}{' '}
              <Link to="/login" className="inline-flex min-h-11 items-center rounded-md px-1 text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t('auth.login')}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
