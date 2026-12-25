import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useTranslation } from '@/i18n/useTranslation';

export function RecoveryCard({ title, description, children }: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <Dumbbell className="h-10 w-10 text-primary" aria-hidden="true" />
          </div>
          <p className="text-sm text-muted-foreground">{t('auth.appName')}</p>
          <CardTitle className="text-2xl tracking-tight">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {children}
          <p className="text-center text-sm">
            <Link to="/login" className="text-primary hover:underline">{t('auth.backToLogin')}</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
