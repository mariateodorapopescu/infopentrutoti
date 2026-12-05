---
title: Funcții matematice în C++
description: Biblioteca cmath pe înțelesul tuturor - abs, sqrt, pow, funcții trigonometrice și logaritmi, cu un calculator interactiv.
category: lectii
emoji: ➗
order: 3
legacy: fctii.html
lab: matematica
featured: true
---

Biblioteca matematică din C++ îți dă toate instrumentele pentru calcule: de la valoarea absolută la funcții trigonometrice și logaritmi.

## Ce includem?

```cpp
#include <math.h>   // varianta clasică, moștenită din C
#include <cmath>    // varianta modernă C++, recomandată pentru proiecte noi
```

## Funcțiile disponibile

| Categorie | Funcție | Ce face |
| --- | --- | --- |
| De bază | `abs(x)` | valoarea absolută |
| De bază | `sqrt(x)` | radicalul |
| De bază | `pow(x, y)` | x la puterea y |
| De bază | `ceil(x)` / `floor(x)` | rotunjire în sus / în jos |
| Trigonometrice | `sin(x)`, `cos(x)`, `tan(x)` | sinus, cosinus, tangentă (x în radiani) |
| Trigonometrice | `asin(x)`, `acos(x)`, `atan(x)` | funcțiile inverse |
| Exponențiale | `exp(x)` | e la puterea x |
| Exponențiale | `log(x)` / `log10(x)` | logaritm natural / zecimal |

## Exemple practice

### Ipotenuza unui triunghi dreptunghic

```cpp
#include <iostream>
#include <cmath>
using namespace std;

int main() {
    double a = 3, b = 4;
    double c = sqrt(pow(a, 2) + pow(b, 2));
    cout << "Ipotenuza: " << c;   // Ipotenuza: 5
    return 0;
}
```

### Sinusul unui unghi în grade

```cpp
#include <iostream>
#include <cmath>
using namespace std;

int main() {
    double angle = 30;                    // grade
    double radians = angle * M_PI / 180;  // transformăm în radiani
    cout << "sin(" << angle << "°) = " << sin(radians);   // 0.5
    return 0;
}
```

### Creștere exponențială

```cpp
#include <iostream>
#include <cmath>
using namespace std;

int main() {
    double principal = 1000;   // suma inițială
    double rate = 0.05;        // dobândă de 5%
    int years = 10;
    double amount = principal * exp(rate * years);
    cout << "După " << years << " ani: " << amount;   // 1648.72
    return 0;
}
```

### Rotunjiri

```cpp
#include <iostream>
#include <cmath>
using namespace std;

int main() {
    double value = 3.7;
    cout << "ceil(): "  << ceil(value)  << endl;   // 4
    cout << "floor(): " << floor(value) << endl;   // 3
    cout << "round(): " << round(value);           // 4
    return 0;
}
```

## Sfaturi

- **Precizie:** folosește `double` în loc de `float`.
- **Trigonometrie:** funcțiile lucrează în **radiani**, nu în grade.
- **Domenii:** verifică datele (de exemplu, `sqrt` doar pentru numere pozitive).
- **Constante:** `M_PI` pentru π, `M_E` pentru numărul lui Euler.
