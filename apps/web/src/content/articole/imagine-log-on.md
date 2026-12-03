---
title: Schimbarea imaginii de log on
description: Personalizează ecranul de autentificare din Windows 7 cu o imagine aleasă de tine, din Registry Editor.
category: tic
emoji: 🖼️
order: 5
legacy: logon.html
---

## Ce este imaginea de log on?

Este imaginea care apare când pornești sau închizi calculatorul, în timpul autentificării. Dacă o personalizezi, îi dai sistemului tău o notă personală.

> **Cerințe:** imaginea trebuie să aibă extensia `.bmp` sau `.jpg` și să fie **mai mică de 245 KB**.

## Modificarea registrului Windows

1. Deschide meniul **Start**, scrie `regedit` în căutare și deschide aplicația.
2. Dă click dreapta pe dosarul `HKEY_LOCAL_MACHINE` și alege **Find…**.
3. Caută `OEMBackground` și apasă **Find Next**.
4. În partea dreaptă, dă click dreapta pe valoarea `OEMBackground` și schimb-o din `0` în `1`.

## Crearea structurii de dosare

Imaginea trebuie pusă exact aici:

```text
C:\Windows\System32\oobe\info\backgrounds
```

1. Deschide **Windows Explorer** și mergi la `Disk Local (C:)` → `Windows` → `System32` → `oobe`.
2. În `oobe` creează dosarul `info`, iar în `info` creează dosarul `backgrounds`.
3. Pune imaginea în `backgrounds` (format `.bmp` sau `.jpg`, sub 245 KB).

> Dacă ai nevoie să schimbi extensia imaginii, vezi [tutorialul despre extensii](/articole/schimbare-extensii).

## Gata!

Imaginea ta va apărea pe ecranul de log on la următoarea pornire.

> **Dacă nu apare:** verifică formatul și mărimea imaginii și asigură-te că dosarele sunt create exact în locația de mai sus.
