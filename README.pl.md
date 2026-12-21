# 🐸 Zhabka

[English](README.md) · [Українська](README.uk.md) · **Polski**

Ruchowe gry przeglądarkowe dla maluchów, sterowane kapslem **Żabka Triki**: kontrolerem Bluetooth wielkości kapsla, z żyroskopem, akcelerometrem i przyciskiem. Bez kont i bez instalacji: otwórz stronę w Chrome, połącz Triki i graj.

**▶️ Zagraj: https://andrii.is-a.dev/TrikiGames/** (Google Chrome)

Gra mówi **po polsku, angielsku i ukraińsku**. Język jest wybierany według ustawień przeglądarki, a zmienić go można na dole menu.

## Gry

| Gra | Gdzie jest Triki | Co robić |
|---|---|---|
| 🕺 **Powtarzaj ruchy** | w kieszeni | Żabka pokazuje ruch (skok, obrót, bezruch, położenie się…), a dziecko go powtarza, żeby zapełnić pasek |
| 🍉 **Żabka ninja** | na zabawkowym mieczu | Celuj mieczem, celownik widać na ekranie, i przecinaj owoce zamachem |
| 🎣 **Łowienie ryb** | na patyku | Zarzuć wędkę zamachem, poczekaj na branie, zatnij szarpnięciem i kręć Triki, żeby wyciągnąć rybę |

Nie da się przegrać. Jeśli ruch się nie uda, gra zaproponuje inny, a jeśli ryba ucieknie, wystarczy zarzucić jeszcze raz. Za sukcesy są gwiazdki, konfetti i pochwały niskim głosem spikera.

Można też grać bez Triki: spacją, kliknięciem lub myszką.

## Jak grać

1. Otwórz grę w **Google Chrome** na komputerze lub urządzeniu z Androidem. Safari i iPhone nie obsługują Web Bluetooth.
2. Zamknij aplikację Żappka na telefonie: Triki przyjmuje tylko jedno połączenie naraz.
3. Naciśnij przycisk na Triki, żeby go wybudzić, potem kliknij **🧢 Połącz Triki** i wybierz go z listy w Chrome.

**Dokładność.** Suwak **🎯 Dokładność** w menu ma pięć poziomów, od surowego do bardzo łatwego. Dla najmłodszych przesuń go w prawo.

**Ustawienie miecza.** Przy pierwszej grze w ninja z Triki gra poprosi o skierowanie miecza prosto w górę i naciśnięcie przycisku na Triki. Po ponownym przymocowaniu Triki kliknij **🗡️ Ustaw miecz**. W trakcie gry przycisk na Triki przywraca celownik na środek.

**Podgląd czujników.** [sensors.html](https://andrii.is-a.dev/TrikiGames/sensors.html) pokazuje na żywo wykresy żyroskopu i akcelerometru, przycisk oraz rozpoznane gesty, a także zapisuje pliki CSV.

## Uruchamianie lokalne

To zwykłe pliki statyczne, niczego nie trzeba budować. Pobierz repozytorium i otwórz `index.html` w Chrome.

### Teksty i głos

Wszystkie teksty są w pliku `i18n.js`. Nagrania powstały z głosów systemu macOS, przetworzonych tak, żeby brzmiały niżej. Po zmianie wypowiadanej frazy (klucze `v_…`) lub ustawień dźwięku w `tools/make_voice.py` uruchom na Macu:

```bash
tools/make_voice.command
```

Dodaj `pl`, `en` lub `uk`, aby nagrać tylko jeden język. Pierwsze uruchomienie utworzy `tools/.venv` i zainstaluje tam numpy.

## Licencja

[MIT](LICENSE)

To nieoficjalny projekt, niezwiązany z Żabka Polska. „Żabka” i „Triki” to znaki towarowe ich właściciela.
