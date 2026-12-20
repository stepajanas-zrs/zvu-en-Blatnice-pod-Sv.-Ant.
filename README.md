# 🎵 Zvučení Blatnické - Rezervační Systém

Moderní rezervační systém pro tradiční akci Zvučení Blatnické pod Sv. Antonínkem.

## 🚀 Funkce

✅ Rezervační formulář  
✅ Admin panel - správa rezervací  
✅ Email notifikace - automatické emaily  
✅ Vercel Blob - trvalé JSON soubory pro ceník a rezervace
✅ Responsivní design  

## 📋 Instalace

```bash
npm install
npm run dev
```

Otevři: http://localhost:3000

## ⚙️ Konfigurace

Vytvoř Vercel Blob store a nastav ve Vercelu jeho `BLOB_READ_WRITE_TOKEN`. Nastav také
serverové proměnné `ADMIN_PASSWORD` a `ADMIN_SESSION_SECRET` (náhodný tajný řetězec),
plus SMTP proměnné `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`, `EMAIL_USER`,
`EMAIL_PASSWORD`, `EMAIL_FROM` a `ADMIN_EMAIL`. Stejné proměnné nastav i lokálně
v `.env.local`, pokud aplikaci spouštíš mimo Vercel. Pokud `ADMIN_EMAIL` nenastavíš,
oznámení se posílají na `zvuceni.blatnicepodsvant@gmail.com`.
Pro bezplatná push oznámení nastav také `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`
a `WEB_PUSH_SUBJECT`. Vygeneruj VAPID pár příkazem `npx web-push generate-vapid-keys`
a obě hodnoty nastav jako proměnné prostředí (soukromý klíč nikdy neukládej do Git).

Ceník se ukládá do privátního souboru `cenik.json`; každá rezervace do samostatného
privátního JSON souboru. Osobní údaje nejsou ukládány do Git repozitáře. Termín se
rezervuje atomicky, takže dvě současné žádosti nemohou obsadit stejný čas.
Původní rezervace ve Firestore se automaticky nepřenášejí.

## 👨‍💼 Admin Panel

Přístup: http://localhost:3000/admin

---

**© 2024 ZVU Blatnická pod Sv. Antonínkem**
