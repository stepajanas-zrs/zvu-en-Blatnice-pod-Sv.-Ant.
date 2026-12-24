import { requireAdmin } from '../../../lib/adminAuth';
import {
  getOccupiedDateRanges,
  getReservations,
  getReservationsForDate,
} from '../../../lib/blobDatabase';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Metoda není povolena' });
  }

  try {
    if (req.query.calendar === '1') {
      const data = await getOccupiedDateRanges();
      return res.status(200).json({ success: true, data });
    }

    if (req.query.datum) {
      const date = req.query.datum;
      const parsedDate = typeof date === 'string' ? Date.parse(`${date}T00:00:00Z`) : Number.NaN;
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          !Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== date) {
        return res.status(400).json({ success: false, error: 'Neplatné datum' });
      }
      const rezervace = await getReservationsForDate(date);
      return res.status(200).json({ success: true, data: rezervace });
    }

    if (!requireAdmin(req, res)) return;
    const rezervace = await getReservations();

    return res.status(200).json({ success: true, data: rezervace });
  } catch (error) {
    console.error('Chyba při načítání rezervací:', error);
    return res.status(500).json({ success: false, error: 'Rezervace se nepodařilo načíst' });
  }
}
