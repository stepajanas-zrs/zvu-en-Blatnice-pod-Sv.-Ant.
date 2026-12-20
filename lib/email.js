import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

export const sendReservationEmail = async (email, rezervaceData) => {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: email,
    subject: '✅ Potvrzení vaší rezervace - Blatnická rezervace',
    html: `
      <h2>Potvrzení rezervace</h2>
      <p>Vaše rezervace byla úspěšně přijata!</p>
      
      <h3>Detaily rezervace:</h3>
      <ul>
        <li><strong>Jméno:</strong> ${rezervaceData.jmeno}</li>
        <li><strong>Datum začátku:</strong> ${rezervaceData.datum}</li>
        <li><strong>Datum konce:</strong> ${rezervaceData.datum_konec || rezervaceData.datum}</li>
        <li><strong>Čas začátku:</strong> ${rezervaceData.cas}</li>
        <li><strong>Čas konce:</strong> ${rezervaceData.cas_konec || 'Neuvedeno'}</li>
        <li><strong>Typ akce:</strong> ${rezervaceData.akce}</li>
        <li><strong>Počet osob:</strong> ${rezervaceData.pocet_osob}</li>
        <li><strong>Místo:</strong> ${rezervaceData.mista || 'Neurčeno'}</li>
      </ul>

      <p><strong>Technické detaily:</strong></p>
      <ul>
        <li>Potřebuji elektřinu: ${rezervaceData.zasuvka ? 'Ano' : 'Ne'}</li>
        <li>Elektřina 230V: ${rezervaceData.elektrina_230 ? 'Ano' : 'Ne'}</li>
        <li>Elektřina 400V: ${rezervaceData.elektrina_400 ? 'Ano' : 'Ne'}</li>
        <li>Zajistit podkres: ${rezervaceData.zajistit_podkres ? 'Ano' : 'Ne'}</li>
        ${rezervaceData.zajistit_podkres ? `<li>Téma podkresu: ${rezervaceData.tema_podkresu}</li>` : ''}
      </ul>

      <p>${rezervaceData.poznamka ? '<strong>Vaše poznámka:</strong> ' + rezervaceData.poznamka : ''}</p>

      <p>Na viděnou v Blatnické rezervaci! 🎉</p>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('Email odeslán na:', email);
  } catch (error) {
    console.error('Chyba při odesílání emailu:', error);
    throw error;
  }
};

export const sendAdminNotification = async (rezervaceData) => {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: process.env.ADMIN_EMAIL || 'zvuceni.blatnicepodsvant@gmail.com',
    subject: '🔔 Nová rezervace - ' + rezervaceData.akce,
    html: `
      <h2>Nová rezervace</h2>
      <p><strong>Klient:</strong> ${rezervaceData.jmeno}</p>
      <p><strong>Email:</strong> ${rezervaceData.email}</p>
      <p><strong>Telefon:</strong> ${rezervaceData.telefon}</p>
      <p><strong>Datum:</strong> ${rezervaceData.datum}</p>
      <p><strong>Čas:</strong> ${rezervaceData.cas}</p>
      <p><strong>Typ akce:</strong> ${rezervaceData.akce}</p>
      <p><strong>Počet osob:</strong> ${rezervaceData.pocet_osob}</p>
      <p><strong>Poznámka:</strong> ${rezervaceData.poznamka || 'Žádná'}</p>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('Notifikace odeslána adminovi');
  } catch (error) {
    console.error('Chyba při odesílání notifikace:', error);
    throw error;
  }
};
