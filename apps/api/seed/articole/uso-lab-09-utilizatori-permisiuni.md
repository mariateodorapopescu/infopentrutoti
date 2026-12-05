---
title: "Laboratorul 9 USO: utilizatori și permisiuni"
description: "Cine ești în Linux (root, sudo, UID) și ce ai voie să faci cu un fișier (rwx, chmod). Cu un laborator în care bifezi permisiunile și vezi codul octal pe loc."
category: facultate
subject: uso
order: 9
lab: chmod
---

## Ideea laboratorului

**Linux e un stadion cu reguli clare despre cine are voie unde.** Nu poate oricine să schimbe orice. Laboratorul răspunde la două întrebări:

1. **Cine ești?** (utilizatori, root, sudo)
2. **Ce ai voie să faci cu un fișier?** (permisiunile rwx)

Analogii pentru microbiști:

| În Linux | Pe stadion |
| --- | --- |
| **root** | patronul clubului: are cheile de la tot stadionul și poate face orice, inclusiv să-l demoleze |
| **utilizator obișnuit** | suporter cu bilet: intră doar unde îi permite biletul |
| **grup** | tribuna sau loja: cei care au același tip de acces |
| **sudo** | „vreau o cheie de la patron, pentru o singură ușă, doar acum” |
| **permisiunile** | biletul tău: ce ai voie să faci în zona respectivă |

> **De reținut din prima:** `sudo rm -rf /` șterge tot sistemul. Root e puternic, deci îl folosim rar și atent. Nu rulați comanda nici măcar ca demonstrație.

## Teoria în opt idei

### 1. De ce există root?

Acțiunile periculoase (instalarea programelor, crearea utilizatorilor, setările de rețea) le poate face doar utilizatorul privilegiat. Altfel, un virus sau o greșeală ar strica tot. Regula: **lucrezi ca utilizator obișnuit și devii root doar când e nevoie.**

### 2. `sudo` înseamnă „rulează această comandă ca root”

```bash
apt install nmap        # Permission denied
sudo apt install nmap   # merge
```

Dacă `sudo` cere o parolă, e **parola ta**, nu a lui root.

### 3. Două erori care se încurcă des

| Eroare | Ce înseamnă | Rezolvă `sudo`? |
| --- | --- | --- |
| `Permission denied` | nu ai voie | **da** |
| `No such file or directory` | fișierul nu există | **nu** |

Mesajul erorii îți spune ce e greșit. Citește-l, nu pune `sudo` la întâmplare.

### 4. Sistemul te recunoaște după UID, nu după nume

Pentru sistem contează **numărul (UID)**. Numele sunt doar pentru oameni, la fel ca „Messi” față de tricoul cu numărul 10.

- **root are UID 0** și de aici îi vine puterea;
- primul utilizator normal are de obicei UID 1000;
- utilizatorii de sistem (`daemon`, `bin`...) sunt conturile programelor; nu te poți loga cu ele.

### 5. Fiecare proces aparține unui utilizator

Un utilizator „există” prin procesele lui. Când te loghezi, sistemul pornește un shell cu UID-ul tău (ultima coloană din `/etc/passwd`). Cu `sudo bash` pornește un shell nou, care aparține lui root.

### 6. Unde sunt datele despre utilizatori

| Fișier | Ce conține | Cine îl poate citi |
| --- | --- | --- |
| `/etc/passwd` | nume, UID, home, shell | oricine |
| `/etc/shadow` | parolele (criptate) | doar root: e „seiful” sistemului |

### 7. Permisiunile fișierelor

Fiecare fișier are **un owner, un grup** și permisiuni pentru **trei categorii**: owner (`u`), grup (`g`) și ceilalți (`o`).

| Literă | Valoare | La un fișier | La un director |
| --- | --- | --- | --- |
| **r** | 4 | citești conținutul | vezi ce e în el (`ls`) |
| **w** | 2 | modifici conținutul | creezi, ștergi sau redenumești fișiere în el |
| **x** | 1 | îl rulezi ca program | **intri în el (`cd`)** |

**Ordinea de verificare:** ești owner? Se aplică permisiunile owner-ului. Nu? Ești în grup? Se aplică cele de grup. Altfel, cele pentru ceilalți.

### 8. Cum citim `ls -l`

```text
-rwxr-xr--  1  student  profesori  4096  aug 6 17:41  nume
│└┬┘└┬┘└┬┘     │        │
│ │  │  │      owner    grup
│ │  │  └ ceilalți (r--) = 4
│ │  └ grupul    (r-x) = 5
│ └ owner-ul     (rwx) = 7     →  754
└ tipul: - fișier, d director
```

Aduni **r = 4, w = 2, x = 1** pe fiecare grupă: `rwx` = 7, `r-x` = 5, `r--` = 4, `rw-` = 6.

Încearcă în laboratorul interactiv de mai jos: bifezi permisiunile și vezi pe loc codul octal și rândul din `ls -l`, sau scrii codul și vezi ce bife îi corespund.

## Capcana lui `sudo` cu redirectarea

```bash
sudo echo "salut" > /etc/zealot.txt   # NU MERGE: Permission denied
```

`sudo` se aplică doar lui `echo`. **Redirectarea `>` o face shell-ul tău**, care nu are drepturi de root, deci deschiderea fișierului eșuează.

Soluțiile:

```bash
echo "salut" | sudo tee /etc/zealot.txt      # tee deschide fișierul ca root
echo "salut" | sudo tee -a /etc/zealot.txt   # -a adaugă la final
sudo su                                      # shell de root, apoi redirectarea merge
```

Analogia: patronul (`sudo`) ți-a dat cheia, dar cel care deschide ușa ești tot tu (shell-ul).

## Exercițiul cu Andrei și Maria

```bash
sudo adduser andrei
sudo adduser maria
su - maria
echo "Maria's TODO list" > /home/maria/todo_list
chmod 700 /home/maria/todo_list   # doar maria are acces (rwx------)
chmod 740 /home/maria/todo_list   # în plus, grupul poate citi (rwxr-----)
sudo adduser student maria        # student intră în grupul maria
sudo login student                # grupurile noi se aplică abia la o nouă autentificare
```

## Fișa de recapitulare

### Comenzi

| Comandă | Ce face | Exemplu |
| --- | --- | --- |
| `sudo <comandă>` | rulează comanda ca root | `sudo apt install nmap` |
| `sudo su` / `sudo su -` / `sudo bash` | deschide un shell de root (promptul se termină cu `#`); `-` te duce și în `/root` | `sudo su -` |
| `su <utilizator>` | schimbă utilizatorul; cere parola **utilizatorului țintă** | `su - maria` |
| `whoami` | cine sunt acum? | `whoami` |
| `id [-u] [-un] [<utilizator>]` | UID, GID și grupuri | `id -u maria` |
| `groups [<utilizator>]` | grupurile unui utilizator | `groups maria` |
| `login [<utilizator>]` | o autentificare nouă; aici se aplică grupurile noi | `sudo login student` |
| `passwd [<utilizator>]` | schimbă parola (root o poate schimba oricui) | `sudo passwd maria` |
| `adduser <utilizator>` | creează un cont nou, cu home și grup propriu | `sudo adduser andrei` |
| `adduser <utilizator> <grup>` | adaugă utilizatorul în grup (efect după re-login) | `sudo adduser student maria` |
| `ls -l` / `ls -ld <cale>` | permisiuni și owner; `-ld` pentru directorul în sine | `ls -ld /home/maria` |
| `chmod <permisiuni> <fișier>` | schimbă permisiunile, octal sau cu litere | `chmod 640 todo_list` |
| `chown <owner>:<grup> <fișier>` | schimbă owner-ul și grupul (aproape mereu cu sudo) | `sudo chown maria:maria f.txt` |
| `tee [-a] <fișier>` | scrie în fișier **și** pe ecran | `echo "x" \| sudo tee -a /etc/f` |
| `ps -f` / `pstree -Aup <pid>` | procesele și cui aparțin | `ps -f` |
| `exit` / `logout` / Ctrl+D | închide shell-ul curent | |

### Permisiuni frecvente

| Octal | Litere | Când |
| --- | --- | --- |
| **755** | `rwxr-xr-x` | scripturi, directoare obișnuite |
| **644** | `rw-r--r--` | fișiere obișnuite |
| **700** | `rwx------` | doar owner-ul are acces |
| **600** | `rw-------` | fișier privat |
| **750** | `rwxr-x---` | owner-ul are tot, grupul citește și intră |
| **640** | `rw-r-----` | owner-ul scrie, grupul citește |
| **777** | `rwxrwxrwx` | **de evitat**: oricine poate orice |

### Sfaturi

- **Primul reflex:** `whoami` (cine sunt?) și `pwd` (unde sunt?), înainte de orice altceva.
- **`#` sau `$` în prompt:** `#` înseamnă că ești root. Ieși cu `exit` imediat ce ai terminat.
- **Șablon pentru `chmod` octal:** gândește separat „owner-ul ce poate? grupul? ceilalți?” și adună r = 4, w = 2, x = 1.
- **Literele, pentru modificări mici:** `chmod +x script.sh` (adaugă execuția), `chmod o-rwx f` (scoate orice drept pentru ceilalți), `chmod g+r f` (grupul poate citi).
- **La directoare:** fără `x` nu poți intra, chiar dacă ai `r`.
- **Principiul privilegiului minim:** dai cât mai puțin acces posibil.
- **Verifică rezultatul:** după `chmod`, rulează `ls -l`.
- **Root nu e un „nume magic”:** e puternic pentru că are **UID 0**.
