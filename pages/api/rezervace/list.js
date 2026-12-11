import { requireAdmin } from '../../../lib/adminAuth';
import { getReservations } from '../../../lib/blobDatabase';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Metoda není povolena' });
  }

  try {
    if (!requireAdmin(req, res)) return;
    const rezervace = await getReservations();
    return res.status(200).json(rezervace);
  } catch (error) {
    console.error('Chyba při načítání rezervací:', error);
    return res.status(500).json({ error: 'Rezervace se nepodařilo načíst' });
  }
}
