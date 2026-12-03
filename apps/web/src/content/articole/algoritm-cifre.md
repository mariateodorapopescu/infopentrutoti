---
title: Algoritmi cu cifrele unui număr
description: Suma cifrelor, numărul de cifre, oglinditul și testul de palindrom - cu execuție pas cu pas și un laborator interactiv.
category: probleme
emoji: 🔢
order: 1
legacy: algcfr.html
lab: cifre
featured: true
---

Exemplu: pentru **732848**, suma cifrelor este 7+3+2+8+4+8 = **32**, are **6 cifre**, iar oglinditul lui este **848237**.

## Cele două operații magice

Toți acești algoritmi se bazează pe două expresii care ne lasă să parcurgem un număr cifră cu cifră:

| Expresie | Ce face | Exemplu |
| --- | --- | --- |
| `n % 10` | ultima cifră (restul împărțirii la 10) | `732848 % 10 = 8` |
| `n / 10` | elimină ultima cifră (împărțire întreagă) | `732848 / 10 = 73284` |

## 1. Suma cifrelor

```text
citește n
s = 0
cât timp n ≠ 0 execută
    c = n % 10     // aflăm ultima cifră
    s = s + c      // o adunăm la sumă
    n = n / 10     // eliminăm cifra procesată
scrie s
```

Execuția pas cu pas pentru `n = 732848`:

| Pas | n | c | s |
| --- | --- | --- | --- |
| 1 | 732848 | 8 | 0 + 8 = 8 |
| 2 | 73284 | 4 | 8 + 4 = 12 |
| 3 | 7328 | 8 | 12 + 8 = 20 |
| 4 | 732 | 2 | 20 + 2 = 22 |
| 5 | 73 | 3 | 22 + 3 = 25 |
| 6 | 7 | 7 | 25 + 7 = 32 → STOP |

## 2. Numărul de cifre

```text
citește n
nr = 0
cât timp n ≠ 0 execută
    nr = nr + 1    // numărăm cifra
    n = n / 10     // eliminăm ultima cifră
scrie nr
```

## 3. Oglinditul unui număr

```text
citește n
inv = 0
cât timp n ≠ 0 execută
    c = n % 10            // ultima cifră
    inv = inv * 10 + c    // o lipim la sfârșitul lui inv
    n = n / 10            // eliminăm cifra procesată
scrie inv
```

Cum funcționează `inv = inv * 10 + c`? Fiecare cifră nouă se adaugă la sfârșit:

```text
inv = 0,   c = 8  →  inv = 0 * 10 + 8   = 8
inv = 8,   c = 4  →  inv = 8 * 10 + 4   = 84
inv = 84,  c = 8  →  inv = 84 * 10 + 8  = 848
inv = 848, c = 2  →  inv = 848 * 10 + 2 = 8482
```

## Palindromul

Un număr este **palindrom** dacă este egal cu oglinditul său. Exemple: 11, 121, 3, 36763, 12321.

```text
dacă n == oglinditul_lui_n atunci
    scrie "Palindrom!"
altfel
    scrie "Nu este palindrom"
```
