import { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Link2, Mail, RefreshCw, Ticket, TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/i18n/useTranslation';
import { inviteApi, InviteCode } from '@/api/inviteService';
import { ErrorState } from '@/components/state/ErrorState';
import { EmptyState } from '@/components/state/EmptyState';
import { classifyLoadError, type LoadErrorKind } from '@/lib/loadState';

type MailLanguage = 'pl' | 'en';

function registrationLink(code: string) {
  return `${window.location.origin}/register?invite=${encodeURIComponent(code)}`;
}

function errorMessage(err: unknown, fallback: string) {
  const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
  return message || fallback;
}

export function AdminPage() {
  const { t, lang } = useTranslation();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [mailLanguage, setMailLanguage] = useState<MailLanguage>(lang);
  const [generating, setGenerating] = useState(false);
  const [created, setCreated] = useState<InviteCode | null>(null);
  const [createdEmail, setCreatedEmail] = useState('');

  const [codes, setCodes] = useState<InviteCode[] | null>(null);
  const [listError, setListError] = useState<LoadErrorKind | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadCodes = useCallback(async () => {
    setRefreshing(true);
    setListError(null);
    try {
      const { data } = await inviteApi.list();
      setCodes(data);
    } catch (err) {
      setListError(classifyLoadError(err, navigator.onLine !== false));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCodes();
  }, [loadCodes]);

  const trimmedEmail = email.trim();

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const { data } = await inviteApi.create({
        email: trimmedEmail || undefined,
        language: mailLanguage,
      });
      setCreated(data);
      setCreatedEmail(trimmedEmail);
      setEmail('');
      await loadCodes();
    } catch (err) {
      toast({
        title: t('admin.generateError'),
        description: errorMessage(err, ''),
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: t('admin.copied') });
    } catch {
      toast({ title: t('admin.copyFailed'), variant: 'destructive' });
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  const usedCount = codes?.filter((c) => c.used).length ?? 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('admin.title')}</h1>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.generateTitle')}</CardTitle>
          <CardDescription>{t('admin.generateDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">{t('admin.emailLabel')}</Label>
              <Input
                id="invite-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('admin.emailPlaceholder')}
                className="h-12 text-base"
              />
            </div>

            {trimmedEmail && (
              <div className="space-y-2">
                <Label>{t('admin.emailLanguage')}</Label>
                <Select value={mailLanguage} onValueChange={(v) => setMailLanguage(v as MailLanguage)}>
                  <SelectTrigger className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pl">Polski</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <Button type="submit" disabled={generating} className="w-full h-12 text-base">
              {trimmedEmail ? <Mail className="mr-2 h-5 w-5" /> : null}
              {generating
                ? t('admin.generating')
                : trimmedEmail
                  ? t('admin.generateAndSend')
                  : t('admin.generate')}
            </Button>
          </form>

          {created && (
            <div className="rounded-lg border bg-muted/40 p-4 space-y-3" role="status">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">{t('admin.newCode')}</p>
              <p className="font-mono text-2xl sm:text-3xl font-bold tracking-widest select-all">{created.code}</p>

              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="outline" className="h-11" onClick={() => copy(created.code)}>
                  <Copy className="mr-2 h-4 w-4" />
                  {t('admin.copyCode')}
                </Button>
                <Button variant="outline" className="h-11" onClick={() => copy(registrationLink(created.code))}>
                  <Link2 className="mr-2 h-4 w-4" />
                  {t('admin.copyLink')}
                </Button>
              </div>

              {created.emailSent === true && (
                <p className="flex items-center gap-2 text-sm text-primary">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {t('admin.emailSent', { email: createdEmail })}
                </p>
              )}
              {created.emailSent === false && (
                <p className="flex items-start gap-2 text-sm text-destructive">
                  <TriangleAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  {t('admin.emailFailed')}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0">
          <div className="space-y-1.5">
            <CardTitle>{t('admin.listTitle')}</CardTitle>
            {codes && codes.length > 0 && (
              <CardDescription>
                {t('admin.summary', { used: usedCount, total: codes.length })}
              </CardDescription>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={loadCodes}
            disabled={refreshing}
            aria-label={t('admin.refresh')}
            className="h-11 w-11"
          >
            <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
        </CardHeader>
        <CardContent>
          {codes === null && !listError && (
            <div className="space-y-3" role="status" aria-busy="true">
              <span className="sr-only">{t('state.loading')}</span>
              <Skeleton className="h-16 w-full" aria-hidden="true" />
              <Skeleton className="h-16 w-full" aria-hidden="true" />
            </div>
          )}

          {/* A failed load is not "no codes": say so, and let the user try again (codes we already have stay below). */}
          {listError && (
            <ErrorState compact title={t('state.error.inviteCodes')} kind={listError} onRetry={loadCodes} retrying={refreshing} />
          )}

          {codes && codes.length === 0 && !listError && (
            <EmptyState compact icon={Ticket} message={t('admin.listEmpty')} />
          )}

          {codes && codes.length > 0 && (
            <ul className="divide-y">
              {codes.map((c) => (
                <li key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-lg font-semibold tracking-wider">{c.code}</span>
                      <Badge variant={c.used ? 'secondary' : 'default'}>
                        {c.used ? (
                          <>
                            <Check className="mr-1 h-3 w-3" />
                            {t('admin.statusUsed')}
                          </>
                        ) : (
                          t('admin.statusUnused')
                        )}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t('admin.createdAt')}: {formatDate(c.createdAt)}
                    </p>
                    {c.used && (
                      <p className="text-sm break-words">
                        {t('admin.usedBy')}: <span className="font-medium">{c.usedByUsername}</span>
                        {c.usedByEmail && (
                          <span className="text-muted-foreground"> ({c.usedByEmail})</span>
                        )}
                        {c.usedAt && (
                          <span className="text-muted-foreground"> · {formatDate(c.usedAt)}</span>
                        )}
                      </p>
                    )}
                  </div>
                  {!c.used && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0"
                      onClick={() => copy(registrationLink(c.code))}
                      aria-label={t('admin.copyLink')}
                    >
                      <Link2 className="h-5 w-5" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
