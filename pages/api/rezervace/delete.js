import { requireAdmin } from '../../../lib/adminAuth';
import { deleteReservation } from '../../../lib/blobDatabase';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Metoda není povolena' });
  }

  try {
    if (!requireAdmin(req, res)) return;
    const { id } = req.query;

    if (!id) {
      return res.status(400).json({ error: 'Chybějící id' });
    }

    const deleted = await deleteReservation(id);
    if (!deleted) return res.status(404).json({ error: 'Rezervace nebyla nalezena' });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Chyba:', error);
    res.status(500).json({ error: 'Chyba' });
  }
}