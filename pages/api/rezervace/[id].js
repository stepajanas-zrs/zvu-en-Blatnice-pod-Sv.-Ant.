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
        jmeno, email, telefon, datum, datum_konec, cas, cas_konec, akce, pocet_osob, mista,
        zasuvka, elektrina_230, elektrina_400, zajistit_podkres, tema_podkresu, poznamka, status,
      } = req.body || {};
      const parsedDate = typeof datum === 'string' ? Date.parse(`${datum}T00:00:00Z`) : Number.NaN;
      if (typeof datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datum) ||
          !Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== datum ||
          (datum_konec !== undefined && (typeof datum_konec !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datum_konec))) ||
          typeof cas !== 'string' || !/^([01]\d|2[0-3]):00$/.test(cas) ||
          (cas_konec !== undefined && (typeof cas_konec !== 'string' || !/^([01]\d|2[0-3]):00$/.test(cas_konec))) ||
          (Boolean(zajistit_podkres) && (typeof tema_podkresu !== 'string' || !tema_podkresu.trim() || tema_podkresu.trim().length > 300)) ||
          typeof jmeno !== 'string' || !jmeno.trim() || jmeno.length > 120 ||
          typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          (status !== undefined && !['pending', 'approved', 'rejected'].includes(status))) {
        return res.status(400).json({ error: 'Neplatná data rezervace' });
      }

      const result = await updateReservation(id, {
        jmeno, email, telefon, datum, datum_konec, cas, cas_konec, akce, pocet_osob, mista,
        zasuvka: Boolean(zasuvka),
        elektrina_230: Boolean(elektrina_230),
        elektrina_400: Boolean(elektrina_400),
        zajistit_podkres: Boolean(zajistit_podkres),
        tema_podkresu: zajistit_podkres ? String(tema_podkresu || '').trim().slice(0, 300) : '',
        poznamka,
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
