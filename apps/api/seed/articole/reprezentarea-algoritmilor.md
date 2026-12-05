---
title: Reprezentarea algoritmilor în pseudocod
description: Limbajul pseudocod și cele trei structuri de control - liniară, alternativă și repetitivă - cu exemple rezolvate.
category: lectii
emoji: 📝
order: 6
legacy: reprez.html
---

## Ce este pseudocodul?

Se numește **limbaj pseudocod** o metodă de reprezentare a algoritmilor care folosește cuvinte cheie luate din limbajul natural.

Pseudocodul e o limbă universală pentru programatori: exprimi logica unui algoritm fără să te încurci în sintaxa unui limbaj anume. E perfect pentru:

- **planificare** — îți structurezi ideile înainte să scrii cod;
- **comunicare** — explici algoritmi fără bariere tehnice;
- **testare** — verifici logica înainte de implementare.

## Structurile de control

### 1. Structura liniară

Instrucțiuni executate în ordine: scriere, citire și atribuire.

```text
scrie x, y, z
scrie "info"

citește variabila1, variabila2, ..., variabilan
// a citi o variabilă înseamnă a cere o valoare

variabila ← expresie
// „←” se citește „ia valoarea”
```

### 2. Structura alternativă

Execută una dintre două secvențe, în funcție de o condiție:

```text
dacă condiția atunci
    secvența 1
altfel
    secvența 2
sfârșit dacă
```

Dacă condiția e adevărată se execută secvența 1, altfel secvența 2.

### 3. Structura repetitivă

Trei variante:

```text
// cu număr cunoscut de pași (cu contor)
pentru c = vi până la vf cu pasul p execută
    secvența
sfârșit pentru

// cu test inițial
cât timp condiția execută
    secvența
sfârșit cât timp

// cu test final
repetă
    secvența
până când condiția
```

## Exemple

### Modulul unui număr

Citește un număr real `x` și afișează modulul lui:

```text
citește x
dacă x ≥ 0 atunci
    scrie x
altfel
    scrie -x
sfârșit dacă
```

### Afișare cu contor

Afișează valorile 3, 8, 13, 18, 23, 28:

```text
pentru i = 3 până la 28 cu pasul 5 execută
    scrie i
sfârșit pentru
// Rezultat: 3 8 13 18 23 28
```

## De reținut

- Dacă `p = 1`, pasul poate lipsi din sintaxă.
- Dacă `p < 0`, atunci trebuie ca `vi ≥ vf`; altfel instrucțiunea nu se execută.
- Structura cu **test final** se execută cel puțin o dată.
- Structura cu **test inițial** poate să nu se execute deloc.
