# Gymmetry — Log · Track · Progress

[🇬🇧 English](README.md) · 🇵🇱 Polski

Osobisty dziennik treningów siłowych w formie PWA, który na iPhonie instaluje się jak zwykła aplikacja.
Serie, powtórzenia, obciążenia, rekordy osobiste i wykresy progresu.

To jest **frontend**. API jest w repozytorium [`gym-progress-back`](https://github.com/Mythquiel/gym-progress-back).

## Funkcje

- **Dashboard** — statystyki, ostatnie treningi, aktywność tygodniowa, rekordy osobiste
- **Aktywny trening** — timer, logowanie serii (ciężar × powtórzenia), czas odpoczynku
- **Biblioteka ćwiczeń** — ćwiczenia wbudowane i własne, szczegóły ćwiczenia
- **Postępy** — wykresy ciężaru i objętości, szacowane 1RM
- **Konta** — rejestracja z kodem zaproszenia, logowanie, reset hasła mailem
- **Panel admina** (tylko dla adminów) — generowanie kodów zaproszeń, opcjonalna wysyłka mailem, podgląd, które są wykorzystane i przez kogo
- **Ustawienia** — jednostki (kg/lbs), motyw, domyślny czas odpoczynku, język (PL/EN)
- **PWA** — ikona na ekranie głównym, pełny ekran, ekrany startowe iOS

## Stack

React 18 · TypeScript · Vite 5 · Tailwind CSS · shadcn/ui (Radix) · Zustand · React Router 6 ·
Recharts · Axios · vite-plugin-pwa

## Architektura

```
iPhone (PWA) → Vercel (to repo) → Fly.io (API Spring Boot) → Supabase (PostgreSQL)
```

## Uruchomienie lokalne

Wymagania: Node.js 20+ i działający backend (domyślnie `http://localhost:8080`, patrz README backendu).

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:8080
npm run dev              # http://localhost:5173
```

### Skrypty

| Skrypt | Opis |
|---|---|
| `npm run dev` | serwer deweloperski |
| `npm run build` | generuje ikony PNG, sprawdza typy i buduje do `dist/` |
| `npm run icons` | tylko generowanie ikon i ekranów startowych z `public/icon.svg` |
| `npm run preview` | lokalny podgląd buildu produkcyjnego |
| `npm run lint` | ESLint |

### Konfiguracja

| Zmienna | Opis |
|---|---|
| `VITE_API_URL` | Bazowy adres API, bez `/` na końcu. **Wbudowywany w czasie buildu**, więc po zmianie zrób redeploy. |

## Instalacja na iPhonie

Gymmetry działa jak aplikacja z ekranu głównego: własna ikona, pełny ekran bez paska Safari, ekran startowy.
Nie potrzebujesz App Store ani konta Apple Developer.

1. Otwórz adres aplikacji w **Safari**. Chrome i inne przeglądarki nie dodają PWA do ekranu głównego na iOS.
2. Dotknij **Udostępnij** (kwadrat ze strzałką) na dolnym pasku.
3. Wybierz **Dodaj do ekranu początkowego**.
4. Zostaw nazwę „Gymmetry" i dotknij **Dodaj**.
5. Uruchamiaj aplikację **z ikony**, nie z Safari, i zaloguj się.

Dobrze wiedzieć:

- Dane są na serwerze, więc na każdym urządzeniu zobaczysz te same treningi. Bez internetu aplikacja się
  otworzy, ale treningów nie wczytasz ani nie zapiszesz.
- Zainstalowana aplikacja ma własną sesję, osobną od Safari. Zalogujesz się w niej raz.
- Aktualizacje pobierają się same. Zamknij aplikację całkiem (przełącznik aplikacji) i otwórz ponownie,
  żeby dostać nową wersję.
- Link resetu hasła otwórz w Safari, a potem zaloguj się w aplikacji z ekranu głównego.
- PWA na iOS nie ma dostępu do Apple Health (HealthKit).

Rozwiązywanie problemów:

| Problem | Rozwiązanie |
|---|---|
| Brak opcji „Dodaj do ekranu początkowego" | Użyj zwykłego Safari (nie Chrome, nie karta prywatna) |
| Ikona to litera albo zrzut ekranu | Usuń skrót, odśwież stronę w Safari i dodaj od nowa |
| Rejestracja lub logowanie kończy się ogólnym błędem | Możesz mieć starą wersję w pamięci podręcznej. Usuń aplikację, wyczyść *Ustawienia → Safari → Zaawansowane → Dane witryn* dla tej strony i dodaj ją ponownie |
| Biały ekran przy starcie | Zamknij aplikację w przełączniku i uruchom ponownie; jeśli nie pomaga, usuń i dodaj od nowa |

## Ikony

Jedynym źródłem jest `public/icon.svg`. Ikony PNG (`icon-192`, `icon-512`, `apple-touch-icon`) i ekrany startowe
iOS (`splash-*.png`) generuje `scripts/generate-icons.mjs` przy każdym buildzie, bo iOS nie przyjmuje SVG jako
ikony ekranu głównego. Nie są commitowane. Lista rozmiarów splashy jest w skrypcie i w `index.html`
(`apple-touch-startup-image`); zmieniaj ją w obu miejscach naraz. Po zmianie ikony usuń aplikację z ekranu głównego
i dodaj ją ponownie, bo iOS cache'uje ikonę.

## Deploy

Frontend wdraża **Vercel**, automatycznie po każdym merge'u do `main`. `vercel.json` zapewnia rewrite SPA
(żeby `/workouts` i `/reset-password` nie dawały 404) oraz nagłówki cache.

Pierwszy deploy:

1. Zaimportuj to repozytorium w Vercelu (**Add New → Project**). Domyślne ustawienia Vite są poprawne.
2. Dodaj zmienną środowiskową `VITE_API_URL` = publiczny adres API (np. `https://<twoje-api>.fly.dev`).
3. Wdróż. Po każdej późniejszej zmianie `VITE_API_URL` zrób redeploy.
4. Upewnij się, że `CORS_ALLOWED_ORIGINS` i `FRONTEND_URL` w backendzie dokładnie zgadzają się z adresem
   z Vercela (bez `/` na końcu).

Backend (migracje i deploy na Fly.io) automatyzuje GitHub Actions w repozytorium backendu.

## Struktura projektu

```
src/
├── api/          # klient Axios (JWT + odświeżanie tokenu), serwisy auth i treningów
├── auth/         # AuthContext
├── components/   # ui (shadcn), layout, dashboard, workout, exercise, auth
├── pages/        # strony aplikacji
├── store/        # Zustand
├── i18n/         # tłumaczenia PL/EN
└── lib/, hooks/, types/, data/
public/           # icon.svg i pliki statyczne
scripts/          # generate-icons.mjs
vercel.json       # rewrite SPA i nagłówki cache
vite.config.ts    # konfiguracja PWA i manifest
```
