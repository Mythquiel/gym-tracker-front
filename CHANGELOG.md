# Changelog

## [0.2.0] - 2026-11-22

### ✨ Dodane
- **Obrazy ćwiczeń** - Wszystkie 40+ ćwiczeń mają teraz obrazy z Unsplash
  - Obrazy wyświetlane w ExerciseCard podczas treningu
  - Obrazy w ExerciseSelector podczas wyboru ćwiczeń
  - Duże obrazy w ExerciseLibraryPage (160px height)
  - Miniaturki w WorkoutDetailPage

- **Poprawione wyświetlanie obciążenia i powtórzeń**
  - Większe pola input (text-lg, h-12) dla łatwiejszego wprowadzania
  - Pogrubione liczby (font-bold) dla lepszej widoczności
  - Labele nad polami (Ciężar, Powtórzenia)
  - Większe przyciski (h-12) dla łatwiejszej obsługi
  - Lepsze wizualne wyróżnienie wykonanych serii
  - Większe numery serii (#1, #2, etc.)

- **Ulepszone karty ćwiczeń**
  - Większe odstępy (gap-3, p-3)
  - Border-2 dla lepszej widoczności
  - Hover effects na nieukończonych seriach
  - Shadow na ukończonych seriach

- **Poprawiony WorkoutDetailPage**
  - Duże liczby (text-2xl) dla ciężaru i powtórzeń
  - Lepszy layout z centrowanymi wartościami
  - Badge "✓ Wykonano" dla ukończonych serii
  - Obrazy ćwiczeń w szczegółach

### 🎨 Zmiany UI
- Wszystkie karty ćwiczeń mają teraz overflow-hidden dla ładnych obrazów
- Responsive images (w-20 h-20 w kartach, h-40 w bibliotece)
- Lepszy spacing i padding w całej aplikacji
- Większy przycisk "Dodaj Serię" (h-12)

### 📝 Uwagi
- Obrazy ładowane z Unsplash (wymaga połączenia internetowego)
- W przyszłości można zastąpić własnymi obrazami
- Wszystkie zmiany są backward compatible

---

## [0.1.0] - 2026-11-22

### 🎉 Początkowe wydanie
- Dashboard z statystykami
- Logowanie treningów
- Biblioteka 40+ ćwiczeń
- Progress tracking z wykresami
- Dark mode
- localStorage persistence
- Export/Import danych
