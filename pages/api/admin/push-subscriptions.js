import { requireAdmin } from '../../../lib/adminAuth';
import {
  deletePushSubscription,
  savePushSubscription,
} from '../../../lib/blobDatabase';
import { isPushConfigured } from '../../../lib/pushNotifications';

function isValidSubscription(subscription) {
  return subscription &&
    typeof subscription.endpoint === 'string' &&
    subscription.endpoint.startsWith('https://') &&
    typeof subscription.keys?.p256dh === 'string' &&
    typeof subscription.keys?.auth === 'string';
}

export default async function handler(req, res) {
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) {
    return res.status(405).json({ error: 'Metoda není povolena' });
  }
  if (!requireAdmin(req, res)) return;

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: isPushConfigured(),
      publicKey: process.env.WEB_PUSH_PUBLIC_KEY || '',
    });
  }

  try {
    if (req.method === 'POST') {
      const { subscription } = req.body || {};
      if (!isValidSubscription(subscription)) {
        return res.status(400).json({ error: 'Neplatné předplatné oznámení' });
      }
      if (!isPushConfigured()) {
        return res.status(503).json({ error: 'Push oznámení nejsou nakonfigurována' });
      }
      await savePushSubscription(subscription);
      return res.status(201).json({ success: true });
    }

    const { endpoint } = req.body || {};
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) {
      return res.status(400).json({ error: 'Neplatný endpoint oznámení' });
    }
    await deletePushSubscription(endpoint);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Chyba při správě push oznámení:', error);
    return res.status(500).json({ error: 'Push oznámení se nepodařilo uložit' });
  }
}
