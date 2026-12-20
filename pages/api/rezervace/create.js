import nodemailer from 'nodemailer';
import { createReservation } from '../../../lib/blobDatabase';
import { sendReservationPush } from '../../../lib/pushNotifications';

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
    datum,
    datum_konec,
    cas,
    cas_konec,
    adresa_mista,
    akce,
    pocet_osob,
    pocet_mikrofonu,
    mista,
    zasuvka,
    elektrina_230,
    elektrina_400,
    zajistit_podkres,
    tema_podkresu,
    poznamka,
  } = req.body || {};

  const name = typeof jmeno === 'string' ? jmeno.trim() : '';
  const emailAddress = typeof email === 'string' ? email.trim() : '';
  const podkresTheme = typeof tema_podkresu === 'string' ? tema_podkresu.trim() : '';
  const needPodkres = Boolean(zajistit_podkres);
  const date = typeof datum === 'string' ? datum : '';
  const endDate = typeof datum_konec === 'string' ? datum_konec : '';
  const time = typeof cas === 'string' ? cas : '';
  const venueAddress = typeof adresa_mista === 'string' ? adresa_mista.trim() : '';
  const microphoneCount = typeof pocet_mikrofonu === 'string'
    ? pocet_mikrofonu.trim()
    : pocet_mikrofonu == null ? '' : String(pocet_mikrofonu).trim();
  const validMicrophoneCount = microphoneCount === '' ||
    (/^\d+$/.test(microphoneCount) && Number(microphoneCount) <= 100);
  const normalizedTime = /^([01]\d|2[0-3])(?::00)?$/.test(time)
    ? `${time.slice(0, 2)}:00`
    : '';
  const endTime = typeof cas_konec === 'string' ? cas_konec : '';
  const normalizedEndTime = /^([01]\d|2[0-3])(?::00)?$/.test(endTime)
    ? `${endTime.slice(0, 2)}:00`
    : '';
  const startHour = normalizedTime ? Number(normalizedTime.slice(0, 2)) : -1;
  const endHour = normalizedEndTime ? Number(normalizedEndTime.slice(0, 2)) : -1;
  const adjustedEndHour = endHour !== -1 && endHour <= startHour ? endHour + 24 : endHour;
  const validTimeRange = startHour !== -1 && adjustedEndHour > startHour;
  const parsedDate = Date.parse(`${date}T00:00:00Z`);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(parsedDate) &&
    new Date(parsedDate).toISOString().slice(0, 10) === date;
  const parsedEndDate = Date.parse(`${endDate}T00:00:00Z`);
  const validEndDate = /^\d{4}-\d{2}-\d{2}$/.test(endDate) &&
    Number.isFinite(parsedEndDate) &&
    new Date(parsedEndDate).toISOString().slice(0, 10) === endDate &&
    parsedEndDate >= parsedDate;
  const combinedEndIsAfterStart = parsedEndDate > parsedDate ||
    (endDate === date && endHour > startHour);

  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress) ||
      emailAddress.length > 254 || !validDate || !validEndDate || !normalizedTime ||
      !normalizedEndTime || !validTimeRange || !combinedEndIsAfterStart ||
      !venueAddress || venueAddress.length > 300) {
    return res.status(400).json({ error: 'Chybějící povinná pole' });
  }
  if (!validMicrophoneCount) {
    return res.status(400).json({ error: 'Počet mikrofonů musí být nezáporné celé číslo do 100' });
  }
  if (needPodkres && (!podkresTheme || podkresTheme.length > 300)) {
    return res.status(400).json({ error: 'Zadejte téma podkresu' });
  }

  let reservation;
  try {
    reservation = await createReservation({
      jmeno: name,
      email: emailAddress,
      telefon: typeof telefon === 'string' ? telefon.trim().slice(0, 40) : '',
      datum: date,
      datum_konec: endDate,
      cas: normalizedTime,
      cas_konec: normalizedEndTime,
      adresa_mista: venueAddress,
      akce: typeof akce === 'string' ? akce.trim().slice(0, 80) : '',
      pocet_osob: String(pocet_osob || '').slice(0, 10),
      pocet_mikrofonu: microphoneCount,
      mista: typeof mista === 'string' ? mista.trim().slice(0, 120) : '',
      zasuvka: Boolean(zasuvka),
      elektrina_230: Boolean(elektrina_230),
      elektrina_400: Boolean(elektrina_400),
      zajistit_podkres: needPodkres,
      tema_podkresu: needPodkres ? podkresTheme.slice(0, 300) : '',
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
    await Promise.all([
      transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: emailAddress,
        subject: 'Potvrzení rezervace - Zvučení Blatnické',
        text: `Děkujeme za vaši rezervaci! Vaše rezervace čeká na schválení.\n\nJméno: ${name}\nDatum začátku: ${date}\nDatum konce: ${endDate}\nZačátek akce: ${normalizedTime}\nKonec akce: ${normalizedEndTime}\nAdresa místa konání: ${venueAddress}\nPočet osob: ${pocet_osob || 'Neuvedeno'}\nPočet mikrofonů: ${microphoneCount || 'Neuvedeno'}\nAkce: ${akce || 'Neurčeno'}\nPotřebuji elektřinu: ${zasuvka ? 'Ano' : 'Ne'}\nElektřina 230V: ${elektrina_230 ? 'Ano' : 'Ne'}\nElektřina 400V: ${elektrina_400 ? 'Ano' : 'Ne'}\nZajistit podkres: ${needPodkres ? 'Ano' : 'Ne'}\nTéma podkresu: ${needPodkres ? podkresTheme : 'Neuvedeno'}`,
      }),
      transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: process.env.ADMIN_EMAIL || 'zvuceni.blatnicepodsvant@gmail.com',
        subject: `Nová rezervace od ${name.replace(/[\r\n]/g, ' ')}`,
        text: `Od: ${name} (${emailAddress}, ${telefon || 'neuveden'})\nDatum začátku: ${date}\nDatum konce: ${endDate}\nZačátek akce: ${normalizedTime}\nKonec akce: ${normalizedEndTime}\nAdresa místa konání: ${venueAddress}\nPočet osob: ${pocet_osob || 'Neuvedeno'}\nPočet mikrofonů: ${microphoneCount || 'Neuvedeno'}\nAkce: ${akce || 'Neurčeno'}\nPotřebuji elektřinu: ${zasuvka ? 'Ano' : 'Ne'}\nElektřina 230V: ${elektrina_230 ? 'Ano' : 'Ne'}\nElektřina 400V: ${elektrina_400 ? 'Ano' : 'Ne'}\nZajistit podkres: ${needPodkres ? 'Ano' : 'Ne'}\nTéma podkresu: ${needPodkres ? podkresTheme : 'Neuvedeno'}\nPoznámka: ${poznamka || '-'}`,
      }),
    ]);
  } catch (error) {
    console.error('Rezervace je uložena, ale e-mail se nepodařilo odeslat:', error);
  }

  try {
    await sendReservationPush(reservation);
  } catch (error) {
    console.error('Rezervace je uložena, ale push oznámení se nepodařilo odeslat:', error);
  }

  return res.status(201).json({
    success: true,
    id: reservation.id,
    message: 'Rezervace byla uložena',
  });
}
