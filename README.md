# GymProgress - Aplikacja do Śledzenia Postępów na Siłowni

Nowoczesna aplikacja React do śledzenia treningów i postępów na siłowni. Zbudowana z wykorzystaniem najnowszych technologii 2026.

## ✨ Funkcjonalności

- 📊 **Dashboard** - Przegląd statystyk, ostatnich treningów i postępów
- 💪 **Logowanie Treningów** - Łatwe tworzenie i śledzenie treningów w czasie rzeczywistym
- 📈 **Analiza Postępów** - Wykresy pokazujące postępy dla każdego ćwiczenia
- 🏆 **Rekordy Osobiste** - Automatyczne wykrywanie i śledzenie rekordów
- 📚 **Biblioteka Ćwiczeń** - 40+ predefiniowanych ćwiczeń + możliwość dodawania własnych
- ⚙️ **Ustawienia** - Dostosowywanie jednostek, motywu i eksport/import danych
- 🌙 **Dark Mode** - Elegancki tryb ciemny (domyślny)
- 💾 **LocalStorage** - Wszystkie dane przechowywane lokalnie

## 🚀 Technologie

### Core
- **React 18** - Najnowsza wersja React
- **TypeScript** - Pełne typowanie
- **Vite 5** - Błyskawiczny build (9x szybszy niż CRA)
- **React Router v6** - Routing

### UI
- **shadcn/ui** - Nowoczesne, dostępne komponenty
- **Tailwind CSS** - Utility-first CSS
- **Lucide React** - Ikony

### State & Data
- **Zustand** - Lekki state management (3KB)
- **immer** - Immutable state updates
- **localStorage** - Persistence

### Charts & Analytics
- **Recharts** - Wykresy i wizualizacje
- **date-fns** - Obsługa dat

## 📦 Instalacja

```bash
# Klonuj repozytorium
cd gym_progress

# Zainstaluj zależności
npm install

# Uruchom dev server
npm run dev

# Otwórz http://localhost:5173
```

## 🛠️ Dostępne Skrypty

```bash
npm run dev      # Uruchom serwer deweloperski
npm run build    # Zbuduj dla produkcji
npm run preview  # Podgląd buildu produkcyjnego
npm run lint     # Sprawdź kod
```

## 📱 Responsywność

Aplikacja jest w pełni responsywna i działa na:
- 📱 Mobile (375px+)
- 💻 Tablet
- 🖥️ Desktop

## 🏗️ Struktura Projektu

```
gym_progress/
├── src/
│   ├── components/
│   │   ├── ui/              # shadcn/ui komponenty
│   │   ├── layout/          # Layout, Sidebar, Header
│   │   ├── dashboard/       # Komponenty dashboardu
│   │   ├── workout/         # Komponenty treningów
│   │   ├── exercise/        # Komponenty ćwiczeń
│   │   └── progress/        # Komponenty postępów
│   ├── pages/               # Strony aplikacji
│   ├── store/               # Zustand store
│   ├── types/               # TypeScript types
│   ├── lib/                 # Utility functions
│   ├── hooks/               # Custom React hooks
│   └── data/                # Default exercises
├── public/                  # Statyczne pliki
└── package.json
```

## 🎯 Główne Funkcje

### Dashboard
- Statystyki treningów (liczba, średnia tygodniowa, passy)
- Ostatnie treningi
- Wykres aktywności tygodniowej
- Widget z rekordami osobistymi

### Treningi
- Tworzenie nowych treningów
- Aktywny trening z timerem
- Logowanie serii (ciężar, powtórzenia)
- Historia wszystkich treningów
- Szczegółowy widok treningu

### Ćwiczenia
- 40+ predefiniowanych ćwiczeń
- Kategorie (siłowe, cardio, stretching)
- Grupy mięśniowe
- Możliwość dodawania własnych ćwiczeń

### Postępy
- Wykresy postępu dla każdego ćwiczenia
- Tracking ciężaru w czasie
- Obliczanie 1RM (one-rep max)
- Volume tracking
- Tabela rekordów osobistych

### Ustawienia
- Tryb ciemny/jasny
- Jednostki (kg/lbs)
- Domyślny czas odpoczynku
- Eksport danych do JSON
- Import danych z JSON
- Reset wszystkich danych

## 🔄 Eksport/Import Danych

Aplikacja umożliwia:
- **Eksport** - Pobierz kopię zapasową wszystkich danych jako JSON
- **Import** - Przywróć dane z pliku JSON
- Format JSON jest kompatybilny z przyszłym backendem

## 🚀 Deploy

### Vercel (Zalecane)

1. Połącz repozytorium GitHub z Vercel
2. Ustaw:
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Deploy!

### Netlify

1. Połącz repozytorium GitHub z Netlify
2. Ustaw:
   - Build Command: `npm run build`
   - Publish Directory: `dist`
3. Deploy!

## 🔮 Przyszłe Rozszerzenia

Aplikacja została zaprojektowana z myślą o łatwej migracji do backendu:
- UUID-based IDs (database-ready)
- ISO date strings
- Timestamps (createdAt, updatedAt)
- JSON export = API format
- Możliwość podmienienia storage layer bez zmian w UI

## 📄 Licencja

MIT

## 👨‍💻 Autor

Stworzone z wykorzystaniem Claude Code i najnowszych technologii React (2026).

---

**Uwaga:** Dane są przechowywane lokalnie w localStorage przeglądarki. Pamiętaj o regularnym tworzeniu kopii zapasowych!
