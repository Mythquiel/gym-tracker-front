# Gymmetry — Log · Track · Progress

Osobisty dziennik treningów siłowych w formie PWA, który na iPhonie instaluje się jak zwykła aplikacja.
Serie, powtórzenia, obciążenia, rekordy i wykresy progresu.

- Instalacja na telefonie i deploy: [`Instructions.md`](Instructions.md)
- Backend (Spring Boot + PostgreSQL): osobne repo `gym-progress-back`

## Funkcje

- **Dashboard** — statystyki, ostatnie treningi, aktywność tygodniowa, rekordy osobiste
- **Aktywny trening** — timer, logowanie serii (ciężar × powtórzenia), czas odpoczynku
- **Biblioteka ćwiczeń** — ćwiczenia domyślne i własne, szczegóły ćwiczenia
- **Postępy** — wykresy ciężaru i objętości, szacowane 1RM
- **Konta** — rejestracja z kodem zaproszenia, logowanie, reset hasła mailem
- **Ustawienia** — jednostki (kg/lbs), motyw, czas odpoczynku, język (PL/EN)
- **PWA** — ikona na ekranie głównym, pełny ekran, ekran startowy iOS

## Stack

React 18 · TypeScript · Vite 5 · Tailwind CSS · shadcn/ui (Radix) · Zustand · React Router 6 ·
Recharts · Axios · vite-plugin-pwa

## Uruchomienie lokalne

Wymaga działającego backendu (domyślnie `http://localhost:8080`, patrz README w `gym-progress-back`).

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:8080
npm run dev              # http://localhost:5173
```

| Skrypt | Opis |
|---|---|
| `npm run dev` | serwer deweloperski |
| `npm run build` | generuje ikony PNG i buduje aplikację do `dist/` |
| `npm run icons` | tylko generowanie ikon i ekranów startowych z `public/icon.svg` |
| `npm run preview` | podgląd buildu |
| `npm run lint` | ESLint |

## Ikony

Jedynym źródłem jest `public/icon.svg`. Ikony PNG (`icon-192`, `icon-512`, `apple-touch-icon`)
i ekrany startowe iOS (`splash-*.png`) generuje `scripts/generate-icons.mjs` przy każdym buildzie,
bo iOS nie obsługuje SVG jako ikony ekranu głównego. Nie ma ich w repo.
Lista rozmiarów splashy jest w skrypcie i w `index.html` (`apple-touch-startup-image`); zmieniaj ją w obu miejscach.

## Struktura

```
src/
├── api/          # klient Axios (JWT + odświeżanie tokenu), serwisy auth i treningów
├── auth/         # AuthContext
├── components/   # ui (shadcn), layout, dashboard, workout, exercise, auth
├── pages/        # strony aplikacji
├── store/        # Zustand
├── i18n/         # tłumaczenia PL/EN
└── lib/, hooks/, types/, data/
public/           # icon.svg + pliki statyczne
scripts/          # generate-icons.mjs
vercel.json       # rewrite SPA + nagłówki cache
vite.config.ts    # konfiguracja PWA i manifest
```
