# Kylskåpskoll

En webbapp (PWA) för att hålla koll på vad som finns i kylskåp, frys och skafferi.
Skanna streckkoder med mobilkameran för att lägga till eller ta bort varor, och redigera
listan precis lika enkelt från datorn.

Appen är helt statisk (HTML/CSS/JS, inget byggsteg) och använder Google Firebase (gratis nivå)
för att synka listan mellan dina enheter i realtid.

---

## 1. Skapa ett gratis Firebase-projekt (ca 5 minuter)

1. Gå till https://console.firebase.google.com och logga in med ett Google-konto.
2. Klicka **Lägg till projekt** (Add project). Ge det ett namn, t.ex. `kylskapskoll`.
   Du kan stänga av Google Analytics för projektet, det behövs inte.
3. När projektet är skapat, klicka på webb-ikonen (`</>`) under "Get started by adding
   Firebase to your app" för att registrera en webbapp. Ge den ett smeknamn, t.ex. `web`.
   Du behöver **inte** kryssa i Firebase Hosting här.
4. Du får nu upp ett kodblock som ser ut ungefär så här:

   ```js
   const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "kylskapskoll-xxxx.firebaseapp.com",
     projectId: "kylskapskoll-xxxx",
     storageBucket: "kylskapskoll-xxxx.appspot.com",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abcdef"
   };
   ```

   Öppna filen **`js/firebase-config.js`** i det här projektet och klistra in dina egna
   värden i stället för `FYLL_I_...`-texterna.

5. I vänstermenyn i Firebase Console: gå till **Build > Firestore Database** och klicka
   **Create database**. Välj ett läge nära dig (t.ex. `europe-west1`), och starta i
   **produktionsläge** (production mode) — vi ersätter reglerna i nästa steg.

6. Gå till fliken **Rules** i Firestore och klistra in:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /households/{householdId}/{document=**} {
         allow read, write: if true;
       }
     }
   }
   ```

   Klicka **Publish**.

   **Om säkerheten:** de här reglerna gör att vem som helst som känner till din
   hushållskod (den slumpade 8-teckenskod appen skapar åt dig) kan läsa och skriva i din
   lista — precis som ett lösenord. Det är en rimlig avvägning för ett privat
   matförråd, men dela aldrig koden offentligt. Vill du ha "riktig" inloggning
   (Firebase Authentication) i stället går det också, men det är mer att sätta upp
   och beskrivs inte här.

Firebase är klart! Nästa steg är att lägga appen på webben.

---

## 2. Driftsätt appen (välj ett alternativ)

### Alternativ A: Vercel (rekommenderas, helt gratis, ingen kod att skriva)

1. Skapa ett konto på https://vercel.com (går bra med GitHub-inloggning).
2. Ladda upp den här mappen (`kylskapskoll`) till ett nytt repo på https://github.com
   (skapa ett repo, dra in filerna via "Add file > Upload files" i webbläsaren).
3. I Vercel: **Add New > Project**, välj ditt GitHub-repo. Lämna alla inställningar
   som standard (inget "build command" behövs, det är en statisk sajt) och klicka **Deploy**.
4. Efter ~30 sekunder får du en länk, t.ex. `https://kylskapskoll.vercel.app`. Öppna den
   på både datorn och mobilen.

### Alternativ B: GitHub Pages (också gratis)

1. Ladda upp mappen till ett nytt GitHub-repo (se ovan).
2. Gå till repots **Settings > Pages**, välj branch `main` och mappen `/ (root)`, spara.
3. Efter någon minut är sajten synlig på `https://dittanvandarnamn.github.io/reponamn/`.

### Alternativ C: Testa lokalt först

Om du bara vill testa på datorn innan du driftsätter, kör i mappen:

```
npx serve .
```

och öppna länken som skrivs ut. (Kameraskanning kräver dock antingen `https://` eller
`localhost` — den fungerar lokalt men inte om du öppnar `index.html` som en vanlig fil.)

---

## 3. Lägg till på hemskärmen (så det känns som en riktig app)

- **iPhone (Safari):** öppna länken → tryck på Dela-ikonen → **Lägg till på hemskärmen**.
- **Android (Chrome):** öppna länken → menyn (⋮) → **Lägg till på startskärmen** /
  **Installera app**.
- **Dator (Chrome/Edge):** klicka på install-ikonen i adressfältet.

---

## 4. Använda appen

- Första gången du öppnar appen på en enhet: klicka **Skapa nytt hushåll**. Du får en kod
  (t.ex. `7K2M-9QRT`) — den hittar du sen igen genom att klicka på "···" uppe till höger.
- På dina andra enheter (t.ex. mobilen): klicka **Anslut till hushåll** och skriv in samma kod.
  Nu ser alla enheter samma lista, i realtid.
- **Skanna för att lägga till:** tryck på den runda kameraknappen, välj "Lägg till", rikta
  mot streckkoden. Appen slår automatiskt upp produktnamnet (via Open Food Facts) och du
  bekräftar kategori (Kylskåp/Frys/Skafferi), antal och enhet.
- **Skanna för att ta bort:** samma knapp, men välj "Ta bort" innan du skannar. Hittar
  varan i din lista minskas antalet med 1 (och tas bort helt vid 0).
- **Redigera för hand:** klicka på ett namn i listan för att ändra namn/kategori/antal,
  eller använd +/− direkt i listan. Det fungerar precis lika bra med mus och tangentbord
  på datorn som med touch på mobilen.
- **Lägg till utan att skanna:** knappen "+ Lägg till för hand".

---

## Om produkten inte hittas vid skanning

Open Food Facts är en öppen, community-driven databas och saknar en del produkter
(särskilt svenska handlarmärken). Då lämnas namnfältet tomt och du fyller i det själv —
streckkoden sparas ändå, så nästa skanning av samma vara känns igen direkt.

## Filstruktur

```
kylskapskoll/
├── index.html
├── manifest.json          PWA-manifest (namn, ikon, färger)
├── sw.js                  Service worker (cache för snabb start/offline-läge)
├── css/style.css
├── js/
│   ├── app.js             All UI-logik
│   ├── db.js              Firestore (databas)
│   ├── scanner.js         Kamera + streckkodsavläsning + Open Food Facts
│   └── firebase-config.js Dina Firebase-nycklar (fyll i, se steg 1)
└── icons/                 App-ikoner för hemskärmen
```

## Möjliga vidareutvecklingar

- Riktig inloggning (Firebase Authentication) i stället för delad kod.
- "Går ut snart"-varningar baserat på ett bäst-före-datum-fält.
- Export till inköpslista när något tar slut.
