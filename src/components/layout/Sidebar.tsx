import { NavLink } from 'react-router-dom';
import {
  Home,
  Dumbbell,
  TrendingUp,
  Library,
  Settings,
  Menu
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useState } from 'react';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: Home },
  { name: 'Treningi', href: '/workouts', icon: Dumbbell },
  { name: 'Postępy', href: '/progress', icon: TrendingUp },
  { name: 'Ćwiczenia', href: '/exercises', icon: Library },
  { name: 'Ustawienia', href: '/settings', icon: Settings },
];

function SidebarContent() {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-6 py-5 border-b">
        <Dumbbell className="h-6 w-6 text-primary" />
        <h1 className="text-xl font-bold">GymProgress</h1>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-2">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-4 px-4 py-4 rounded-xl text-base font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-md'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )
              }
            >
              <Icon className="h-6 w-6" />
              {item.name}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t">
        <p className="text-xs text-muted-foreground text-center">
          GymProgress v0.1.0
        </p>
      </div>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Mobile Sidebar */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className="md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className="fixed top-3 left-3 z-40 h-12 w-12"
          >
            <Menu className="h-7 w-7" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-72">
          <SidebarContent />
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 border-r bg-card">
        <SidebarContent />
      </aside>
    </>
  );
}
