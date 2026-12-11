import { requireAdmin } from '../../../lib/adminAuth';
import { deleteReservation, updateReservation } from '../../../lib/blobDatabase';

export default async function handler(req, res) {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'ID je povinné' });
  }

  if (req.method === 'DELETE') {
    try {
      if (!requireAdmin(req, res)) return;
      const deleted = await deleteReservation(id);
      if (!deleted) return res.status(404).json({ error: 'Rezervace nebyla nalezena' });
      return res.status(200).json({ success: true, message: 'Rezervace byla smazána' });
    } catch (error) {
      console.error('Chyba:', error);
      return res.status(500).json({ error: 'Chyba při mazání rezervace' });
    }
  }

  if (req.method === 'PUT') {
    try {
      if (!requireAdmin(req, res)) return;
      const {
        jmeno, email, telefon, adresa, datum, cas, akce, pocet_osob, pocet_mikrofonu, mista,
        zasuvka, elektrina, poznamka, status,
      } = req.body || {};
      const emailAddress = typeof email === 'string' ? email.trim() : '';
      const phone = typeof telefon === 'string' ? telefon.trim() : '';
      const parsedDate = typeof datum === 'string' ? Date.parse(`${datum}T00:00:00Z`) : Number.NaN;
      const microphoneCount = pocet_mikrofonu === '' || pocet_mikrofonu === undefined || pocet_mikrofonu === null
        ? null
        : Number(pocet_mikrofonu);
      if (typeof datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datum) ||
          !Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== datum ||
          typeof cas !== 'string' || !/^([01]\d|2[0-3]):00$/.test(cas) ||
          typeof jmeno !== 'string' || !jmeno.trim() || jmeno.length > 120 ||
          (!emailAddress && !phone) ||
          (emailAddress && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress) || emailAddress.length > 254)) ||
          (phone && (phone.length > 40 || !/^[+()\d.\-\s]+$/.test(phone) || phone.replace(/\D/g, '').length < 6)) ||
          (microphoneCount !== null && (!Number.isInteger(microphoneCount) || microphoneCount < 0 || microphoneCount > 100)) ||
          (status !== undefined && !['pending', 'approved', 'rejected'].includes(status))) {
        return res.status(400).json({ error: 'Neplatná data rezervace' });
      }

      const result = await updateReservation(id, {
        jmeno: jmeno.trim(), email: emailAddress, telefon: phone,
        adresa: typeof adresa === 'string' ? adresa.trim().slice(0, 200) : '',
        datum, cas, akce, pocet_osob, pocet_mikrofonu: microphoneCount, mista,
        zasuvka: Boolean(zasuvka), elektrina: Boolean(elektrina), poznamka,
        ...(status ? { status } : {}),
      });
      if (!result) return res.status(404).json({ error: 'Rezervace nebyla nalezena' });
      if (result.conflict) return res.status(409).json({ error: 'Vybraný termín je již obsazený' });
      return res.status(200).json({ success: true, message: 'Rezervace byla aktualizována' });
    } catch (error) {
      console.error('Chyba:', error);
      return res.status(500).json({ error: 'Chyba při aktualizaci rezervace' });
    }
  }

  return res.status(405).json({ error: 'Metoda není povolena' });
}
