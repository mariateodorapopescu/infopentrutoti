---
title: Fișiere în C++
description: Citire, scriere și adăugare în fișiere text cu fstream - etapele de lucru, exemple complete și un simulator interactiv.
category: lectii
emoji: 📁
order: 2
legacy: fis.html
lab: fisiere
---

## Ce sunt fișierele?

Un **fișier** este o colecție omogenă de date, identificată prin `nume.extensie`. Fișierele ne permit să salvăm și să recuperăm informații în mod persistent, adică informațiile rămân și după ce programul se închide.

În C++ lucrăm cu fișiere text sau binare. Aici ne concentrăm pe **fișierele text**, mai ușor de înțeles și de folosit. Operațiile permise sunt: **citirea**, **scrierea** și **adăugarea** la sfârșit.

## Etapele de lucru cu fișiere

### 1. Crearea fișierelor

Un fișier deschis pentru citire trebuie să existe înainte de rularea programului, cu datele de intrare salvate în el.

```text
10 20
Ana Maria
3.14
```

### 2. Includerea bibliotecii

```cpp
#include <fstream>
// dacă folosești și cin/cout:
#include <iostream>
```

### 3. Deschiderea fișierului

```cpp
// pentru citire
ifstream f("input.txt");        // sau: fstream f("input.txt", ios::in);

// pentru scriere
ofstream g("output.txt");       // sau: fstream g("output.txt", ios::out);

// pentru adăugare la sfârșit
fstream h("data.txt", ios::app);
```

### 4. Prelucrarea datelor

Citim și scriem cu operatorii `>>` și `<<`, exact ca la `cin` și `cout`.

```cpp
f >> a >> b;                            // citire
g << "Rezultatul: " << suma << endl;    // scriere

while (f >> x) {                        // număr necunoscut de valori
    // prelucrăm x
}
```

### 5. Închiderea fișierului

Închide întotdeauna fișierele, ca să eliberezi resursele.

```cpp
f.close();
g.close();
h.close();
```

## Exemple practice

### Suma numerelor dintr-un fișier

```cpp
#include <iostream>
#include <fstream>
using namespace std;

int main() {
    ifstream input("numere.txt");
    ofstream output("rezultat.txt");

    int x, suma = 0;
    while (input >> x) {
        suma += x;
    }
    output << "Suma: " << suma;

    input.close();
    output.close();
    return 0;
}
```

### Statistici: sumă, medie, minim, maxim

```cpp
#include <iostream>
#include <fstream>
using namespace std;

int main() {
    ifstream f("date.txt");
    ofstream g("statistici.txt");

    double x, suma = 0, minim = 1e9, maxim = -1e9;
    int count = 0;

    while (f >> x) {
        suma += x;
        count++;
        if (x < minim) minim = x;
        if (x > maxim) maxim = x;
    }

    g << "Statistici pentru " << count << " numere:\n";
    g << "Suma: " << suma << endl;
    g << "Media: " << suma / count << endl;
    g << "Minim: " << minim << endl;
    g << "Maxim: " << maxim << endl;

    f.close();
    g.close();
    return 0;
}
```

## De reținut

- **Fișierele pentru citire** trebuie să existe înainte de rularea programului.
- **Închide** fișierele cu `.close()`.
- **Numele logic** (`f`, `g`, `input`) este identificatorul care reprezintă fișierul în program.
- Dacă folosești și `cin`/`cout`, include și `<iostream>` pe lângă `<fstream>`.
- Pentru fișiere mari, citește pe bucăți, nu încărca totul în memorie.
