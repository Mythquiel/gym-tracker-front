import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGymStore } from '@/store/useGymStore';

export function Header() {
  const { settings, updateSettings } = useGymStore();

  const toggleDarkMode = () => {
    updateSettings({ darkMode: !settings.darkMode });
  };

  return (
    <header className="flex items-center justify-between px-4 md:px-6 lg:px-8 py-3 border-b bg-card">
      <div className="flex-1 md:pl-0 pl-14" /> {/* Spacer for mobile with menu button */}

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleDarkMode}
          className="h-11 w-11"
        >
          {settings.darkMode ? (
            <Sun className="h-6 w-6" />
          ) : (
            <Moon className="h-6 w-6" />
          )}
        </Button>
      </div>
    </header>
  );
}
