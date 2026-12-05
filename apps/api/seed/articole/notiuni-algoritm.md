---
title: Noțiuni de algoritm
description: Ce este un algoritm, ce caracteristici are, ce sunt datele, variabilele, expresiile și operatorii - fundamentele programării.
category: lectii
emoji: 🧠
order: 5
legacy: algo.html
lab: operatori
---

## Ce este un algoritm?

Se numește **algoritm** o metodă generală de rezolvare a unei categorii de probleme.

Un algoritm e ca o rețetă de gătit: un set de instrucțiuni pas cu pas care, urmate corect, duc la rezultatul dorit. În programare, algoritmii sunt esența oricărei soluții.

### Caracteristicile unui algoritm

- **Finalitatea** — se termină după un număr finit de pași.
- **Generalitatea** — rezolvă orice problemă din categoria pentru care a fost gândit.
- **Corectitudinea** — dă întotdeauna rezultatul corect.
- **Claritatea** — pașii sunt descriși clar, fără ambiguități.

## Datele

Datele sunt informațiile prelucrate de calculator, materia primă a algoritmilor:

- **date de intrare** — ce primește algoritmul;
- **date de ieșire** — rezultatul cerut;
- **date de lucru** — variabile auxiliare folosite în calcule.

## Variabilele

Variabilele sunt locații de memorie în care, la un moment dat, se rețin valori. Sunt ca niște cutii cu etichete. O variabilă are:

- **nume** — un șir de cifre, litere sau `_` care o identifică (`x`, `suma`, `numar_1`, `_temp`);
- **tip** — mulțimea de valori din care face parte (întregi, reale, caracter, logice);
- **adresă** — locul din memorie unde e reținută (de exemplu `0x7fff5fbff6ac`, în baza 16).

## Expresiile

Expresiile sunt combinații de variabile, constante și operatori.

- **Expresii aritmetice** calculează valori numerice: `a * b`, `(2 + 3) * 7`, `x + y - 5`.
- **Expresii logice** au valoarea adevărat sau fals: `a < b`, `x + 3 > 0`, `(x > 5) && (y < 10)`.

## Operatorii

| Tip | Operatori | Pentru ce |
| --- | --- | --- |
| Aritmetici | `+` `-` `*` `/` `%` | calcule matematice |
| Relaționali | `<` `>` `<=` `>=` `==` `!=` | comparații |
| Logici | `&&` `\|\|` `!` | operații cu valori logice |

### Tabela de adevăr

| p | q | p && q | p \|\| q | !p |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 1 |
| 0 | 1 | 0 | 1 | 1 |
| 1 | 0 | 0 | 1 | 0 |
| 1 | 1 | 1 | 1 | 0 |

### Relațiile lui De Morgan

```text
!(p && q) = !p || !q
!(p || q) = !p && !q
```
