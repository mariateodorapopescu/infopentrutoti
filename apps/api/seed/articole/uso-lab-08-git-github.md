---
title: "Laboratorul 8 USO: Git și GitHub"
description: "Versionarea codului explicată pe înțeles: repository, cele trei zone ale Git, commit, push și pull, ramuri, .gitignore și Pull Request. La final, fișa de recapitulare."
category: facultate
subject: uso
order: 8
---

## Ideea laboratorului: Ctrl+Z pentru tot proiectul, plus lucru în echipă

**Problema:** strici codul și nu mai știi cum era înainte. Sau lucrezi cu trei colegi și vă suprascrieți fișierele unii altora.

**Soluția:** un **sistem de versionare**. Ține istoricul tuturor modificărilor, poți reveni oricând și vezi cine ce a făcut.

> **Analogie cu fotbalul.** Git este caietul antrenorului. La fiecare meci (commit) notează formația exact așa cum a fost, deci poți reveni oricând la „formația cu care am câștigat cu 3-0”. Ramurile (branch-urile) sunt antrenamentele cu formații experimentale. Pe teren (master) intră doar ce a fost testat.

**Ce învățăm azi:** creăm un repo, salvăm modificări (commit), le trimitem pe GitHub (push), lucrăm pe ramuri separate (branch) și cerem aprobarea colegilor (Pull Request).

## 1. Git și GitHub nu sunt același lucru

| | Ce este | Unde |
| --- | --- | --- |
| **Git** | **programul** care ține istoricul | pe calculatorul tău |
| **GitHub** | **site-ul** unde păstrezi o copie online | pe Internet |

În limbajul fotbalului: Git este caietul antrenorului, GitHub este seiful clubului unde ții copia caietului.

Alternative la GitHub: GitLab, Bitbucket. **Comenzile Git sunt aceleași.**

## 2. Repository: folderul cu memorie

**Repository (repo)** înseamnă folderul proiectului plus tot istoricul lui, ascuns în `.git/`.

Același proiect are de obicei două „copii”:

- **local**, pe calculatorul tău;
- **remote**, pe GitHub, numit de obicei **origin**.

```bash
git init                                     # transformă folderul curent în repo (creează .git/)
git remote add origin <URL-ul-de-pe-GitHub>  # leagă repo-ul local de cel de pe GitHub
```

**README.md** este „cartea de vizită” a proiectului: ce face și cum se rulează. `.md` înseamnă Markdown, iar `#` la început de rând înseamnă titlu.

Configurarea se face **o singură dată**, la început. Fără ea, commiturile nu au autor:

```bash
git config --global user.name "Prenume Nume"
git config --global user.email "email@example.com"
```

## 3. Cele trei zone ale Git

```text
[Fișierele tale] --git add--> [Staging area] --git commit--> [Istoric] --git push--> [GitHub]
  (modifici aici)              (pregătești coletul)          (salvat local)          (online)
```

Gândește-te la un colet trimis prin curier:

1. Pui lucrurile pe masă (modifici fișiere).
2. `git add` pune lucrurile **în cutie** (alegi ce intră).
3. `git commit` **sigilează cutia** și lipește eticheta (mesajul).
4. `git push` **trimite coletul** (pe GitHub).

**De ce nu se poate direct?** Ca să alegi **exact ce** intră într-un commit. Nu trebuie să trimiți tot ce ai modificat.

## 4. Ciclul de bază: status, add, commit

```bash
git status                       # „ce s-a schimbat?” (rulează-l MEREU)
git add README.md                # pune fișierul în cutie
git commit -m "Add README file"  # sigilează cutia, cu mesaj
git status                       # verifici: "nothing to commit, working tree clean"
```

### Stările unui fișier, așa cum le arată `git status`

| Mesaj | Înseamnă |
| --- | --- |
| **Untracked** | fișier nou, Git încă nu îl urmărește |
| **Changes not staged** | fișier urmărit și modificat, dar încă nu e în „cutie” |
| **Changes to be committed** | e în „cutie”, gata de commit |
| **working tree clean** | totul e salvat, nimic nou |

Pașii sunt **aceiași** pentru un fișier nou și pentru unul modificat: `add`, apoi `commit`.

### Mesajul de commit

Scurt și clar, spune **ce ai făcut**. Exemple bune: `Add Bubble Sort skeleton`, `Update README title`. Exemple proaste: `asdf`, `modificari`, `final final 2`.

## 5. Istoricul: `git log`

```bash
git log            # istoricul complet (ieși cu q)
git log --oneline  # câte o linie pentru fiecare commit
```

Pentru fiecare commit vezi:

- **hash-ul**, un cod unic (`66b7c5f...`); primele 7 caractere sunt suficiente;
- **autorul**, **data** și **mesajul**;
- **HEAD**, adică „aici ești acum” (ultimul commit).

Ieșirea se face cu **q**, pentru că rezultatul se deschide în `less`, ca în laboratorul 6. Istoricul este un **lanț**: fiecare commit se sprijină pe cel de dinainte. Primul se numește **root-commit**.

## 6. Push și pull: sincronizarea cu GitHub

| Comandă | Direcția | Când |
| --- | --- | --- |
| `git push origin <ramură>` | local → GitHub | ai terminat și vrei să vadă și ceilalți |
| `git pull origin <ramură>` | GitHub → local | începi lucrul și aduci ce au făcut ceilalți |

**Regula de aur: pull când începi, push când termini.**

- **Conflictul** apare când tu și un coleg ați modificat **aceeași linie**. Git nu știe care variantă e corectă, deci decizi tu.
- La push, GitHub cere un **token** în loc de parolă. Îl creezi din setările contului și se afișează **o singură dată**, așa că îl salvezi.

În limbajul fotbalului: pull înseamnă să citești ce a scris antrenorul secund în caiet înainte să scrii tu. Dacă ați scris amândoi în același loc, apare conflictul.

## 7. Ramurile (branch-uri)

O **ramură** este o **linie paralelă de lucru**. Experimentezi fără să strici versiunea bună.

```text
master:  ●───●───●───●───────────●   (aici intră ce a fost aprobat)
              \             /
nou:           ●───●───●───●         (aici lucrezi tu)
```

- **master** (azi se numește adesea `main`) este ramura principală și trebuie să fie **mereu funcțională**.
- Lucrezi pe o **ramură separată**, iar când e gata o **unești** (merge) în master.
- **Regula din laborator: niciodată nu lucrezi direct pe master.**

De ce?

1. Master trebuie să meargă mereu, deci nu pui acolo cod neterminat.
2. Pe o ramură separată, colegii pot da **feedback** (code review) înainte ca modificările să intre în master.
3. Uneori nici nu ai voie să scrii direct pe master.

### Comenzi pentru ramuri

```bash
git branch                           # listează ramurile (* = cea curentă)
git branch nume-ramura               # creează o ramură
git checkout nume-ramura             # treci pe ea
git checkout -b nume-ramura          # le face pe amândouă dintr-o mișcare
git branch -d nume-ramura            # o ștergi local (după merge)
git push origin --delete nume-ramura # o ștergi de pe GitHub
```

### Merge: unești o ramură în master

```bash
git checkout master        # întâi mergi PE ramura în care aduci modificările
git pull origin master     # o sincronizezi cu GitHub
git merge nume-ramura      # aduci modificările
git push origin master     # publici
```

**Capcana:** merge se face **din ramura destinație** (master), nu din cea sursă. Mesajul `Fast-forward` este normal: nu au fost conflicte și a mers simplu.

### Rețeta completă a unei ramuri

1. `git checkout -b ramura-mea`
2. modifici, apoi `git add` și `git commit`
3. `git push origin ramura-mea`
4. unești în master (merge sau Pull Request)
5. ștergi ramura, local și de pe GitHub

## 8. `.gitignore`: ce NU intră în Git

Un fișier text cu numele fișierelor și folderelor pe care Git **le ignoră**:

```text
*.o      # toate fișierele obiect (generate la compilare)
build/   # tot folderul build
```

**De ce?** Fișierele generate (executabile, `.o`) se pot recrea oricând din codul sursă, deci nu are sens să le ții în repo. În plus, cele compilate pe sistemul tău s-ar putea să nu meargă pe al altcuiva.

Scrii numele **folderului**, nu al fiecărui fișier din el. Același `.gitignore` îl poți refolosi și în alte proiecte.

## 9. Pull Request: „te rog să verifici și să aprobi”

Un **Pull Request (PR)** este o cerere pe GitHub: „am lucrat pe o ramură și vreau să intre în master, uitați-vă peste ea”.

Față de un merge direct, are două avantaje:

1. de obicei trebuie **aprobat** de altcineva;
2. **code review** ușor: colegii comentează, sugerează, aprobă sau resping.

### Pașii pentru un PR

1. Creezi o **ramură nouă**, cu nume sugestiv: `bubble-sort-implementation`.
2. Faci unul sau mai multe commituri pe ea.
3. `git push origin ramura`. GitHub îți afișează în terminal un **link** pentru PR.
4. Deschizi linkul, scrii **titlul și descrierea**, apoi apeși **Create pull request**.
5. Recenzenții comentează. Tu corectezi și dai din nou push; PR-ul se actualizează singur.
6. Când e aprobat: **Merge pull request**, apoi **Confirm merge**.
7. **Delete branch** pe GitHub.
8. Local: `git checkout master`, `git pull origin master`, `git branch -d ramura`.

**Pasul 8 se uită des.** După merge-ul de pe GitHub, calculatorul tău nu știe nimic despre el. De aceea faci pull pe master.

În limbajul fotbalului: PR-ul înseamnă să îi arăți antrenorului noua tactică înainte s-o folosești în finală. El spune „ok” sau „mai schimbă ceva”.

## Fișa de recapitulare

### Configurare și pornire

| Comandă | Ce face |
| --- | --- |
| `git config --global user.name "Ana Pop"` | setezi numele autorului (o singură dată) |
| `git config --global user.email "ana@mail.com"` | setezi emailul |
| `git init` | transformă folderul curent în repository |
| `git clone <URL>` | copiază un repo de pe GitHub pe calculator |
| `git remote add origin <URL>` | leagă repo-ul local de cel de pe GitHub |

### Ciclul de bază și sincronizarea

| Comandă | Ce face |
| --- | --- |
| `git status` | starea curentă: ce s-a schimbat și pe ce ramură ești |
| `git add <fișier>` / `git add .` | pune un fișier (sau tot) în staging |
| `git commit -m "<mesaj>"` | salvează un commit |
| `git log --oneline` | istoricul, câte o linie pe commit |
| `git diff` | ce ai modificat, înainte de `add` |
| `git push origin <ramură>` | trimite commiturile pe GitHub |
| `git pull origin <ramură>` | aduce modificările de pe GitHub |

### Fișiere ajutătoare (legătura cu laboratorul 6)

```bash
echo "# Titlu" > README.md   # > suprascrie
echo "*.o" > .gitignore      # >> ar adăuga la final
ls -a                        # arată și fișierele ascunse (.git/, .gitignore)
git log | grep "Add"         # pipe-urile merg și aici
```

### Sfaturi

1. **Rețeta zilnică:** `git pull`, lucrezi, `git status`, `git add`, `git commit`, `git push`.
2. **`git status` este prietenul tău.** Îți spune și ce comandă să dai în continuare.
3. **Commituri mici și dese**, cu mesaje clare, sunt mai bune decât unul uriaș „am făcut tot”.
4. **Nume sugestive pentru ramuri:** `bubble-sort-implementation`, nu `test2`.
5. Înainte de `git add .`, uită-te în `git status`, ca să nu adaugi fișiere nedorite.
6. **Ai greșit ceva?** Git păstrează istoricul, deci aproape orice se repară. Întreabă înainte să folosești `--force` sau `reset --hard`.
7. **Fă-ți un repo propriu** pentru notițe și teme. Devine și portofoliu.
8. **GitHub Student Pack:** ca student primești gratuit multe servicii care altfel sunt plătite.

### De ținut minte

- **add, commit, push** = pui în cutie, sigilezi, trimiți.
- **pull** la început, **push** la sfârșit.
- **Niciodată direct pe master:** ramură, Pull Request, merge.
- **Git** e programul, **GitHub** e site-ul.
