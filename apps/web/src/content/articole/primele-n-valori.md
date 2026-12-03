---
title: Determinarea primelor n valori
description: Cum găsești primele n numere care respectă o proprietate - aici, suma cifrelor pară. Soluție explicată și testată live.
category: probleme
emoji: 🎯
order: 2
legacy: detprimn.html
lab: primele-n
---

Un tipar care apare în foarte multe probleme: cauți numere care respectă o condiție și te oprești când ai găsit câte îți trebuie.

```cpp
for (int i = 0; count < n; i++) {
    if (areProprietatea(i)) {
        cout << i << " ";
        count++;
    }
}
```

## Cerința

Să se determine primele **n numere** cu suma cifrelor **pară**.

## Soluția

```cpp
cin >> n;          // câte valori vrem

nr = 0;            // câte numere am găsit
x = 0;             // primul număr verificat

do {
    // calculăm suma cifrelor lui x
    s = 0;
    y = x;                 // păstrăm valoarea originală
    while (y != 0) {
        s = s + y % 10;    // adunăm ultima cifră
        y = y / 10;        // eliminăm ultima cifră
    }

    // verificăm dacă suma este pară
    if (s % 2 == 0) {
        cout << x << " ";
        nr++;
    }

    x++;                   // trecem la următorul număr
} while (nr < n);          // până găsim n numere
```

### Pas cu pas

1. **Inițializare:** `nr = 0` și începem cu `x = 0`.
2. **Bucla principală:** repetăm până găsim `n` numere bune.
3. **Suma cifrelor:** pentru fiecare `x`, o calculăm pe o copie (`y`), ca să nu-l stricăm pe `x`.
4. **Verificarea:** dacă suma e pară, afișăm numărul și creștem contorul.
5. **Continuarea:** trecem la următorul număr.

## De ce contează?

- **Tipar fundamental:** cauți elemente până ai găsit un număr fix de ele.
- **Lucrul cu cifrele:** exersezi `% 10` și `/ 10` (vezi [algoritmii cu cifre](/articole/algoritm-cifre)).
- **Eficiență:** te oprești exact când ai suficiente rezultate.
