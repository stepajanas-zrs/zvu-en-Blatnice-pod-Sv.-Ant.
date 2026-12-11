import nodemailer from 'nodemailer';
import { createReservation } from '../../../lib/blobDatabase';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metoda není povolena' });
  }

  const {
    jmeno,
    email,
    telefon,
    adresa,
    datum,
    cas,
    akce,
    pocet_osob,
    pocet_mikrofonu,
    mista,
    zasuvka,
    elektrina,
    poznamka,
  } = req.body || {};

  const name = typeof jmeno === 'string' ? jmeno.trim() : '';
  const emailAddress = typeof email === 'string' ? email.trim() : '';
  const phone = typeof telefon === 'string' ? telefon.trim() : '';
  const hasValidEmail = !emailAddress || (
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress) && emailAddress.length <= 254
  );
  const hasValidPhone = !phone || (
    phone.length <= 40 &&
    /^[+()\d.\-\s]+$/.test(phone) &&
    phone.replace(/\D/g, '').length >= 6
  );
  const date = typeof datum === 'string' ? datum : '';
  const time = typeof cas === 'string' ? cas : '';
  const normalizedTime = /^([01]\d|2[0-3])(?::00)?$/.test(time)
    ? `${time.slice(0, 2)}:00`
    : '';
  const parsedDate = Date.parse(`${date}T00:00:00Z`);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(parsedDate) &&
    new Date(parsedDate).toISOString().slice(0, 10) === date;

  const microphoneCount = pocet_mikrofonu === '' || pocet_mikrofonu === undefined || pocet_mikrofonu === null
    ? null
    : Number(pocet_mikrofonu);
  if (!name || name.length > 120 || (!emailAddress && !phone) || !hasValidEmail || !hasValidPhone ||
      !validDate || !normalizedTime || (microphoneCount !== null &&
      (!Number.isInteger(microphoneCount) || microphoneCount < 0 || microphoneCount > 100))) {
    return res.status(400).json({ error: 'Vyplňte jméno, platný e-mail nebo telefon a platný termín.' });
  }

  let reservation;
  try {
    reservation = await createReservation({
      jmeno: name,
      email: emailAddress,
      telefon: phone.slice(0, 40),
      adresa: typeof adresa === 'string' ? adresa.trim().slice(0, 200) : '',
      datum: date,
      cas: normalizedTime,
      akce: typeof akce === 'string' ? akce.trim().slice(0, 80) : '',
      pocet_osob: String(pocet_osob || '').slice(0, 10),
      pocet_mikrofonu: microphoneCount,
      mista: typeof mista === 'string' ? mista.trim().slice(0, 120) : '',
      zasuvka: Boolean(zasuvka),
      elektrina: Boolean(elektrina),
      poznamka: typeof poznamka === 'string' ? poznamka.trim().slice(0, 1000) : '',
    });
  } catch (error) {
    console.error('Chyba při ukládání rezervace:', error);
    return res.status(500).json({ error: 'Rezervaci se nepodařilo uložit' });
  }

  if (!reservation) {
    return res.status(409).json({ error: 'Vybraný termín je již obsazený' });
  }

  // E-mail je pouze upozornění; jeho chyba nesmí způsobit opakované odeslání rezervace.
  try {
    const notifications = [];
    if (emailAddress) {
      notifications.push(transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: emailAddress,
        subject: 'Potvrzení rezervace - Zvučení Blatnické',
        text: `Děkujeme za vaši rezervaci! Vaše rezervace čeká na schválení.\n\nJméno: ${name}\nDatum: ${date}\nČas: ${normalizedTime}\nPočet osob: ${pocet_osob || 'Neuvedeno'}\nPočet mikrofonů: ${microphoneCount ?? 'Neuvedeno'}\nAdresa: ${adresa || 'Neuvedena'}\nAkce: ${akce || 'Neurčeno'}\nZásuvka: ${zasuvka ? 'Ano' : 'Ne'}\nElektřina: ${elektrina ? 'Ano' : 'Ne'}`,
      }));
    }
    notifications.push(transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.ADMIN_EMAIL,
      subject: `Nová rezervace od ${name.replace(/[\r\n]/g, ' ')}`,
      text: `Od: ${name} (${emailAddress || 'e-mail neuveden'}, ${phone || 'telefon neuveden'})\nDatum: ${date} v ${normalizedTime}\nAdresa: ${adresa || 'Neuvedena'}\nPočet osob: ${pocet_osob || 'Neuvedeno'}\nPočet mikrofonů: ${microphoneCount ?? 'Neuvedeno'}\nAkce: ${akce || 'Neurčeno'}\nPoznámka: ${poznamka || '-'}`,
    }));
    await Promise.all(notifications);
  } catch (error) {
    console.error('Rezervace je uložena, ale e-mail se nepodařilo odeslat:', error);
  }

  return res.status(201).json({
    success: true,
    id: reservation.id,
    message: 'Rezervace byla uložena',
  });
}
