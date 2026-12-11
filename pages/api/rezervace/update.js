import { requireAdmin } from '../../../lib/adminAuth';
import { updateReservation } from '../../../lib/blobDatabase';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ error: 'Metoda není povolena' });
  }

  try {
    if (!requireAdmin(req, res)) return;
    const { id, status } = req.body;

    if (!id || !['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Chybějící údaje' });
    }

    const result = await updateReservation(id, { status });
    if (!result) return res.status(404).json({ error: 'Rezervace nebyla nalezena' });
    if (result.conflict) return res.status(409).json({ error: 'Vybraný termín je již obsazený' });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Chyba:', error);
    res.status(500).json({ error: 'Chyba' });
  }
}