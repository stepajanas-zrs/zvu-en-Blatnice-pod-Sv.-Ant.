import {
  clearAdminSession,
  createAdminSession,
  isAdminAuthenticated,
  verifyAdminPassword,
} from '../../../lib/adminAuth';

export default function handler(req, res) {
  if (req.method === 'GET') {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ authenticated: false });
    }
    return res.status(200).json({ authenticated: true });
  }

  if (req.method === 'POST') {
    try {
      if (!verifyAdminPassword(req.body?.password)) {
        return res.status(401).json({ error: 'Nesprávné heslo' });
      }
      createAdminSession(res);
      return res.status(200).json({ authenticated: true });
    } catch (error) {
      console.error('Chyba při přihlašování administrátora:', error);
      return res.status(500).json({ error: 'Přihlášení není nakonfigurováno' });
    }
  }

  if (req.method === 'DELETE') {
    clearAdminSession(res);
    return res.status(200).json({ authenticated: false });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ error: 'Metoda není povolena' });
}
