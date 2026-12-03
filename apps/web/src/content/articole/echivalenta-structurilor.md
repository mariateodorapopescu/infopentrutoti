---
title: Echivalența structurilor repetitive
description: Cum transformi orice buclă în alta - while în do-while, do-while în while și for în while - fără să schimbi ce face programul.
category: lectii
emoji: 🔄
order: 1
legacy: echivalenta.html
lab: transformator
---

Orice tip de buclă poate fi rescris folosind alt tip. E un „superputere” utilă: înțelegi mai bine cum funcționează fiecare structură și poți alege varianta cea mai clară pentru problema ta.

## While → Do-While

Bucla **while** (cu test inițial) poate să nu se execute deloc, pe când **do-while** (cu test final) se execută cel puțin o dată. De aceea avem nevoie de un test în plus.

```cpp
// bucla originală
while (conditie) {
    // secvența
}
```

```cpp
// echivalentul cu do-while
if (conditie) {
    do {
        // secvența
    } while (conditie);
}
```

1. **Testarea preliminară:** adaugi un `if` care verifică condiția înainte de do-while.
2. **Corpul buclei:** copiezi secvența din while în corpul do-while.
3. **Condiția finală:** pui aceeași condiție la sfârșitul buclei.

> **Atenție!** Bucla while nu execută secvența dacă, de la început, condiția e falsă. De aceea testăm condiția suplimentar înainte de structura cu test final.

## Do-While → While

Aici trebuie să garantăm că secvența se execută cel puțin o dată.

```cpp
// bucla originală
do {
    // secvența
} while (conditie);
```

```cpp
// echivalentul cu while
// secvența (executată o dată)
while (conditie) {
    // secvența
}
```

1. **Execuția inițială:** scrii secvența o dată înainte de while.
2. **Bucla while:** cu aceeași condiție.
3. **Corpul buclei:** aceeași secvență.

> **Important:** do-while execută secvența cel puțin o dată, deci o scriem încă o dată înainte de structura cu test inițial.

## For → While

Bucla **for** are trei componente, pe care le separăm:

```cpp
// bucla originală
for (init; conditie; increment) {
    // secvența
}
```

```cpp
// echivalentul cu while
init;
while (conditie) {
    // secvența
    increment;
}
```

1. **Inițializarea** (`init`) se mută înainte de while.
2. **Condiția** devine condiția lui while.
3. **Incrementarea** se pune la sfârșitul corpului buclei.
4. **Corpul** rămâne între inițializare și incrementare.

### Exemplu practic

```cpp
for (i = 1; i <= 10; i++) {
    cout << i;
}
```

devine:

```cpp
i = 1;
while (i <= 10) {
    cout << i;
    i++;
}
```
