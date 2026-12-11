import seedPriceList from '../../data/cenik.json';
import { requireAdmin } from '../../lib/adminAuth';
import { getPriceList, savePriceList } from '../../lib/blobDatabase';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const priceList = await getPriceList();
      return res.status(200).json(priceList || seedPriceList);
    } catch (error) {
      console.error('Chyba při načítání ceníku:', error);
      return res.status(500).json({ error: 'Ceník se nepodařilo načíst' });
    }
  }

  if (req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    if (typeof req.body?.text !== 'string') {
      return res.status(400).json({ error: "Chybí 'text' v požadavku" });
    }

    try {
      await savePriceList({ text: req.body.text });
      return res.status(200).json({ ok: true, message: 'Ceník uložen' });
    } catch (error) {
      console.error('Chyba při ukládání ceníku:', error);
      return res.status(500).json({ error: 'Ceník se nepodařilo uložit' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Metoda není povolena' });
}
