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
import { Download, Upload, Trash2, Moon, Sun } from 'lucide-react';
import { useGymStore } from '@/store/useGymStore';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export function SettingsPage() {
  const { settings, updateSettings, exportData, importData, resetData } = useGymStore();
  const { toast } = useToast();
  const [importFile, setImportFile] = useState<File | null>(null);

  const handleExportData = () => {
    const data = exportData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gym-progress-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: 'Eksport zakończony',
      description: 'Dane zostały wyeksportowane pomyślnie',
    });
  };

  const handleImportData = async () => {
    if (!importFile) return;

    try {
      const text = await importFile.text();
      importData(text);

      toast({
        title: 'Import zakończony',
        description: 'Dane zostały zaimportowane pomyślnie',
      });

      setImportFile(null);
    } catch (error) {
      toast({
        title: 'Błąd importu',
        description: 'Nie udało się zaimportować danych. Sprawdź format pliku.',
        variant: 'destructive',
      });
    }
  };

  const handleResetData = () => {
    resetData();
    toast({
      title: 'Dane zresetowane',
      description: 'Wszystkie dane zostały usunięte',
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">Ustawienia</h1>

      <Card>
        <CardHeader>
          <CardTitle>Wygląd</CardTitle>
          <CardDescription>Dostosuj wygląd aplikacji</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Motyw</Label>
              <p className="text-sm text-muted-foreground">
                Przełącz między trybem jasnym a ciemnym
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Jednostki</CardTitle>
          <CardDescription>Ustaw preferowane jednostki miary</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="weight-unit">Jednostka wagi</Label>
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
                <SelectItem value="kg">Kilogramy (kg)</SelectItem>
                <SelectItem value="lbs">Funty (lbs)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="rest-time">Domyślny czas odpoczynku</Label>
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

      <Card>
        <CardHeader>
          <CardTitle>Zarządzanie Danymi</CardTitle>
          <CardDescription>Eksportuj, importuj lub resetuj swoje dane</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Eksportuj dane</Label>
            <p className="text-sm text-muted-foreground">
              Pobierz kopię zapasową wszystkich swoich danych
            </p>
            <Button onClick={handleExportData} variant="outline" className="w-full">
              <Download className="h-4 w-4 mr-2" />
              Eksportuj do JSON
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Importuj dane</Label>
            <p className="text-sm text-muted-foreground">
              Przywróć dane z pliku kopii zapasowej
            </p>
            <div className="flex gap-2">
              <input
                type="file"
                accept=".json"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="flex-1 text-sm"
              />
              <Button
                onClick={handleImportData}
                disabled={!importFile}
                variant="outline"
              >
                <Upload className="h-4 w-4 mr-2" />
                Importuj
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t">
            <Label className="text-destructive">Strefa niebezpieczna</Label>
            <p className="text-sm text-muted-foreground">
              Usuń wszystkie dane. Ta akcja jest nieodwracalna.
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="w-full">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Resetuj Wszystkie Dane
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Czy na pewno?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Ta akcja jest nieodwracalna. Wszystkie treningi, ćwiczenia i ustawienia zostaną trwale usunięte.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Anuluj</AlertDialogCancel>
                  <AlertDialogAction onClick={handleResetData}>
                    Usuń Wszystko
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>O Aplikacji</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Wersja</span>
            <span className="font-medium">0.1.0</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Technologia</span>
            <span className="font-medium">React + Vite + TypeScript</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Przechowywanie</span>
            <span className="font-medium">localStorage</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
