import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dumbbell, Loader2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTranslation } from '@/i18n/useTranslation';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { FormError } from '@/components/auth/FormError';
import { authErrorKind, authErrorMessage } from '@/lib/authErrors';
import { useDesktopAutoFocus } from '@/hooks/useDesktopAutoFocus';

export function LoginPage() {
  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [credentialsRejected, setCredentialsRejected] = useState(false);
  const [loading, setLoading] = useState(false);
  // A ref, not only state: two quick taps can both run before the re-render that disables the button.
  const submitting = useRef(false);
  const loginRef = useRef<HTMLInputElement>(null);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // The one autofocus in the app's forms: the first field of the login page, and only with a mouse/keyboard.
  // On a phone it would open the keyboard over the form before the user has seen it.
  useDesktopAutoFocus(loginRef);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setCredentialsRejected(false);
    setLoading(true);
    try {
      await login(loginValue.trim(), password);
      navigate('/dashboard');
    } catch (err: unknown) {
      const online = navigator.onLine !== false;
      setCredentialsRejected(authErrorKind(err, online) === 'invalid-credentials');
      setError(authErrorMessage(err, online, t, 'auth.loginError'));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const describedBy = error ? 'login-error' : undefined;

  return (
    <div className="auth-page flex items-center justify-center bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <Dumbbell className="h-10 w-10 text-primary" aria-hidden="true" />
          </div>
          <CardTitle role="heading" aria-level={1} className="text-2xl tracking-tight">{t('auth.appName')}</CardTitle>
          <p className="text-xs text-muted-foreground tracking-widest mt-1">{t('auth.slogan')}</p>
          <CardDescription className="mt-3">{t('auth.loginTitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
            {error && <FormError id="login-error">{error}</FormError>}
            <div className="space-y-2">
              <Label htmlFor="login">{t('auth.loginLabel')}</Label>
              <Input
                ref={loginRef}
                id="login"
                name="username"
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={loginValue}
                onChange={(e) => setLoginValue(e.target.value)}
                required
                aria-invalid={credentialsRejected || undefined}
                aria-describedby={describedBy}
                placeholder={t('auth.loginPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                enterKeyHint="go"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                aria-invalid={credentialsRejected || undefined}
                aria-describedby={describedBy}
              />
            </div>
            <div className="text-right">
              <Link to="/forgot-password" className="inline-flex min-h-11 items-center rounded-md text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t('auth.forgotPassword')}
              </Link>
            </div>
            <Button type="submit" className="h-11 w-full" disabled={loading}>
              {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
              {loading ? t('auth.loggingIn') : t('auth.loginButton')}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {t('auth.noAccount')}{' '}
              <Link to="/register" className="inline-flex min-h-11 items-center rounded-md px-1 text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t('auth.register')}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
