# Juhend: leht internetti ja tekstide muutmine

Leht asub aadressil **https://www.maunonomaaapinen.com**.
Lehe failid on hoiul GitHubis (tasuta). Hostingeris on ainult domeen ehk aadress.
Kui GitHubis midagi muudad, uueneb leht umbes 2 minutiga ise.

## A. Ühekordne seadistus

### 1. GitHub: lülita veebileht sisse

1. Ava https://github.com/simbastages-cell/simbastages ja logi sisse.
2. Kliki ülemisel ribal **Settings** (hammasratas).
3. Vaata kõigepealt lõiku **Default branch** (leht **General**). Kui seal on midagi muud kui `main`,
   kliki selle kõrval kahe noolega nuppu, vali `main` ja kinnita.
4. Kliki vasakus menüüs **Pages**.
5. Lõigus **Build and deployment** vali **Source** alt **GitHub Actions**.
6. Kirjuta lahtrisse **Custom domain** `www.maunonomaaapinen.com` ja vajuta **Save**.
   GitHub võib alguses näidata punast teadet „DNS check unsuccessful“. See on normaalne ja kaob,
   kui Hostingeri osa on tehtud ja jõustunud.

Kui vahekaardil **Actions** on punane rist ja teade
„Branch "main" is not allowed to deploy to github-pages due to environment protection rules“:
**Settings → Environments → github-pages → Add deployment branch or tag rule**, vali **Branch**,
kirjuta `main` ja vajuta **Add rule**. Siis vajuta vahekaardil **Actions** viimase katse juures **Re-run jobs**.

### 2. Hostinger: suuna aadress GitHubi

1. Logi sisse https://hpanel.hostinger.com.
2. Kliki vasakul **Domains** ja siis `maunonomaaapinen.com` kõrval **Manage**.
3. Kliki vasakul **DNS / Nameservers**. Ava vahekaart **DNS records**.
4. **Kustuta** loendist (nupp **Delete**) ainult need read:
   - kõik read, kus **Type** on `A`, `AAAA` või `ALIAS` ja **Name** on `@`
   - read, kus **Name** on `www` (Type `CNAME` või `A`)

   Ära kustuta muid ridu (näiteks `MX`, `TXT`, `CAA`).
5. Lisa ülevalt vormiga **5 uut rida**. TTL jäta selliseks, nagu see on.
   Pärast iga rida vajuta **Add Record**.

   | Type  | Name  | Points to                    |
   |-------|-------|------------------------------|
   | A     | @     | 185.199.108.153              |
   | A     | @     | 185.199.109.153              |
   | A     | @     | 185.199.110.153              |
   | A     | @     | 185.199.111.153              |
   | CNAME | www   | simbastages-cell.github.io   |

### 3. Oota ja lülita sisse turvaline ühendus

- Muudatus jõuab internetti tavaliselt 15 minuti kuni mõne tunniga, harva kuni 24 tunniga.
- Kui GitHubis **Settings → Pages** lehel on roheline linnuke „DNS check successful“,
  märgi seal ruut **Enforce HTTPS**. Kui ruut on hall, oota veel umbes tund ja proovi uuesti.
- Ava https://www.maunonomaaapinen.com, kontrolli ET / FI / EN ja piletinuppe.

## B. Tekstide muutmine ise

Kõik tekstid on kaustas `content`:

| Fail | Sisu |
|---|---|
| `content/locales/et.json` | eestikeelsed tekstid |
| `content/locales/fi.json` | soomekeelsed tekstid |
| `content/locales/en.json` | ingliskeelsed tekstid |
| `content/events.json` | etenduste kuupäevad, kellaajad ja keeled |
| `content/site.json` | piletilink, aadress, meeskond, kontaktid |

1. Ava https://github.com/simbastages-cell/simbastages ja kliki failini (näiteks `content` → `locales` → `fi.json`).
2. Kliki paremal üleval pliiatsi ikooni ✏️ (**Edit this file**).
3. Leia tekst (Ctrl+F või Cmd+F) ja muuda **ainult sõnu jutumärkide vahel**.
   Ära kustuta jutumärke `"`, komasid `,` ega sulge `{ } [ ]`.
   Kui tekstis on vaja jutumärke, kasuta „neid“ või «neid», mitte "neid".
4. Vajuta rohelist nuppu **Commit changes…** ja aknas uuesti **Commit changes**.
5. Umbes 2 minuti pärast on muudatus lehel. Lae leht uuesti (vajadusel Ctrl+Shift+R või Cmd+Shift+R).

**Kui midagi läheb valesti:** leht ei lähe katki. Kui failis on viga, jääb internetti eelmine
versioon ja GitHubi vahekaardil **Actions** on punane rist. Ava see ja vaata veateadet või palu Claude'il parandada.
Vana versiooni saab alati tagasi: faili lehel **History** näitab kõiki varasemaid versioone.

**Fotode vahetamine** vajab pilditöötlust. Selleks palu Claude'i abi (vt `media/originals/README.md`).
