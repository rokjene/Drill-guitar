# 🎸 Navodila za GitHub Pages Deployment

Vaša aplikacija je pripravljena za objavo na GitHub Pages! Tukaj so navodila korak-po-korak.

## Pred začetkom
- ✅ Potrebujete GitHub račun (zastonski je dovolj)
- ✅ Git mora biti nameščen na vašem računalniku

## 1️⃣ Ustvarite nov GitHub repository

1. Pojdite na https://github.com in se prijavite
2. Kliknite na zeleni gumb **"New"** (ali **"+"** → **"New repository"**)
3. Vnesite ime (npr. `guitar-chords-drill`)
4. **POMEMBNO:** Repository mora biti **PUBLIC** (da deluje GitHub Pages brezplačno)
5. **NE** dodajajte README, .gitignore ali license
6. Kliknite **"Create repository"**

## 2️⃣ Povežite Replit projekt z GitHub

V Replit terminalu zaženite naslednje ukaze (zamenjajte `USERNAME` in `REPO_NAME`):

\`\`\`bash
# Inicializirajte Git (če še ni)
git init

# Dodajte vse datoteke
git add .

# Naredite prvi commit
git commit -m "Initial commit - Guitar Chords Drill App"

# Dodajte GitHub remote (zamenjajte USERNAME in REPO_NAME!)
git remote add origin https://github.com/USERNAME/REPO_NAME.git

# Pošljite kodo na GitHub
git push -u origin main
\`\`\`

**Primer:**
Če je vaš GitHub username `janez123` in ste repo poimenovali `guitar-chords`, bi bilo:
\`\`\`bash
git remote add origin https://github.com/janez123/guitar-chords.git
\`\`\`

## 3️⃣ Omogočite GitHub Pages

1. Pojdite na vaš GitHub repository
2. Kliknite na **Settings** (zavihek na vrhu)
3. V levi navigaciji kliknite **Pages**
4. Pod **"Source"** izberite **"GitHub Actions"**
5. Ne potrebujete ničesar drugega - GitHub Actions bo avtomatično deployal!

## 4️⃣ Počakajte na deployment

1. Pojdite na zavihek **Actions** v vašem repo
2. Videli boste workflow **"Deploy to GitHub Pages"** - počakajte da postane zelena ✅
3. Ko je končano, pojdite nazaj na **Settings** → **Pages**
4. Na vrhu boste videli URL vaše aplikacije:
   
   **Vaša aplikacija je na voljo na:**
   \`https://USERNAME.github.io/REPO_NAME/\`

## 5️⃣ Avtomatična konfiguracija ✨

Aplikacija je že **popolnoma konfigurirana** za GitHub Pages deployment!

**Kaj je že narejeno:**
- ✅ GitHub Actions workflow za avtomatični build in deployment
- ✅ PWA manifest in service worker konfigurirani za subdirectory deployment
- ✅ Relativne poti za vse ikone in assets
- ✅ Dinamično nastavljen base URL glede na ime repository-ja

Vaša aplikacija bo dostopna na:
\`\`\`
https://USERNAME.github.io/REPO_NAME/
\`\`\`

**Primer:**
- Če je vaš username `janez123` in repo `guitar-chords`
- URL bo: `https://janez123.github.io/guitar-chords/`

**Ni potrebno spreminjati nobenih datotek - vse je že pripravljeno!** 🎉

## 6️⃣ Testirajte na telefonu! 📱

1. Odprite URL na telefonu: \`https://USERNAME.github.io/REPO_NAME/\`
2. V Chrome/Safari kliknite **Share** → **Add to Home Screen**
3. Aplikacija deluje kot native app s PWA! 🎉

## 🔄 Kako posodabljam aplikacijo?

Kadarkoli naredite spremembe v Replit:

\`\`\`bash
git add .
git commit -m "Opis sprememb"
git push
\`\`\`

GitHub Actions bo avtomatično deployal novo verzijo v ~2 minutah!

## 🆘 Pomoč

**Deployment ne deluje?**
- Preverite da je repository PUBLIC (v Settings → General → Danger Zone)
- Preverite da ste nastavili pravilno `base` v vite.config.ts
- Poglejte v Actions tab za error logove

**URL ne dela?**
- Počakajte 2-3 minute po prvem deploymentu
- Preverite da je workflow postal zelen v Actions tab
- Poskusite hard refresh (Ctrl+Shift+R ali Cmd+Shift+R)

**Mikrofon ne dela na telefonu?**
- GitHub Pages zahteva HTTPS (kar že imate)
- V brskalniku morate dovoliti mikrofon permissions ko vas vpraša
- Nekateri brskalniki ne podpirajo Web Audio API - poskusite Chrome

---

🎸 **Enjoy practicing your guitar chords!** 🎸
