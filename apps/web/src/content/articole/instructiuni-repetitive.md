---
title: Instrucțiuni repetitive în C++
description: While, do-while și for - cum funcționează fiecare buclă, când o folosești și un laborator în care le rulezi pas cu pas.
category: lectii
emoji: 🔁
order: 4
legacy: instrrep.html
lab: bucle
featured: true
---

Buclele sunt instrumentele prin care un program repetă o acțiune. În C++ avem trei: **while**, **do-while** și **for**.

| Bucla | Tip | Pe scurt |
| --- | --- | --- |
| `while` | test inițial | poate să nu se execute deloc |
| `do-while` | test final | se execută cel puțin o dată |
| `for` | cu contor | ideală când știi de câte ori repeți |

## While — cu test inițial

Bucla **while** verifică condiția **înainte** de fiecare execuție. Dacă de la început condiția e falsă, corpul nu se execută niciodată.

```cpp
while (conditie) {
    // instrucțiunile care se repetă
    // IMPORTANT: modifică variabila din condiție, altfel bucla nu se oprește!
}
```

Fluxul: verifică condiția → dacă e adevărată, execută codul și repetă → dacă e falsă, ieși din buclă.

## Do-While — cu test final

Bucla **do-while** execută codul **o dată**, apoi verifică condiția. E utilă când vrei să garantezi că o acțiune se întâmplă măcar o dată.

```cpp
do {
    // se execută ÎNTOTDEAUNA cel puțin o dată
} while (conditie);
```

> **Diferența cheie:** while testează *înainte*, do-while testează *după*. Și nu uita punctul și virgula după `while (conditie);`!

## For — cu contor

Bucla **for** e perfectă când știi exact de câte ori vrei să repeți. Are trei părți:

```cpp
for (expresie1; expresie2; expresie3) {
    // codul care se repetă
}
// expresie1: inițializarea (ex: i = 0)
// expresie2: condiția (ex: i < 10)
// expresie3: incrementarea (ex: i++)
```

- **Prima expresie** dă contorului valoarea inițială. Poate conține mai multe inițializări, separate prin virgulă.
- **A doua expresie** verifică dacă s-a ajuns la final.
- **A treia expresie** crește sau scade contorul. Poate conține mai multe instrucțiuni.

## Exemplu: S = 2 + 4 + 6 + … + 2·n

Varianta clasică, clară și ușor de citit:

```cpp
s = 0;
for (i = 2; i <= 2 * n; i = i + 2)
    s = s + i;
```

Varianta compactă, totul într-o singură linie:

```cpp
for (s = 0, i = 2; i <= 2 * n; s = s + i, i = i + 2);
// corpul buclei este gol!
```

## De reținut

- Dacă secvența are cel puțin două instrucțiuni, acestea se grupează între `{}`.
- Între parantezele lui `for` sunt trei expresii, separate prin `;`.
- În varianta compactă, operațiile sunt separate prin virgulă.
- Corpul buclei poate fi chiar gol, dacă toată logica e în antet.

Pentru a transforma o buclă în alta, vezi [echivalența structurilor repetitive](/articole/echivalenta-structurilor).
