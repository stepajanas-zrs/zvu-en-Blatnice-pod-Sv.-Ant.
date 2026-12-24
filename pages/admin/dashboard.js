import { Fragment, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import Cenik from '../../components/Cenik';
import Calendar from '../../components/Calendar';

function decodeVapidPublicKey(value) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(window.atob(base64), (character) => character.charCodeAt(0));
}

export default function AdminDashboard() {
  const router = useRouter();
  const [rezervace, setRezervace] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [expandedReservationId, setExpandedReservationId] = useState(null);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushMessage, setPushMessage] = useState('');

  const fetchRezervace = useCallback(async () => {
    try {
      const response = await fetch('/api/rezervace/get');
      if (response.status === 401) {
        router.push('/admin/login');
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Chyba při načítání rezervací');
      if (data.success) {
        // Seřazení podle data
        const sorted = data.data.sort((a, b) => new Date(a.datum) - new Date(b.datum));
        setRezervace(sorted);
      }
    } catch (err) {
      setError('Chyba při načítání rezervací');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  const checkAuth = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/session');
      if (!response.ok) {
        router.replace('/admin/login');
        return;
      }
      await fetchRezervace();
    } catch {
      setError('Nepodařilo se ověřit přihlášení');
      setLoading(false);
    }
  }, [fetchRezervace, router]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistration('/').then(async (registration) => {
      const subscription = await registration?.pushManager.getSubscription();
      setPushEnabled(Boolean(subscription));
    }).catch((pushError) => {
      console.error('Nepodařilo se zjistit stav oznámení:', pushError);
    });
  }, []);

  const enablePushNotifications = async () => {
    setPushLoading(true);
    setPushMessage('');
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        throw new Error('Tento prohlížeč nepodporuje webová oznámení.');
      }

      const configResponse = await fetch('/api/admin/push-subscriptions');
      if (configResponse.status === 401) {
        router.replace('/admin/login');
        return;
      }
      const config = await configResponse.json();
      if (!configResponse.ok) throw new Error(config.error || 'Nastavení oznámení se nepodařilo načíst.');
      if (!config.configured || !config.publicKey) {
        throw new Error('Push oznámení ještě nejsou nakonfigurována na serveru.');
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushMessage('Povolení oznámení nebylo uděleno.');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription = await registration.pushManager.getSubscription() ||
        await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidPublicKey(config.publicKey),
        });
      const response = await fetch('/api/admin/push-subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      const data = await response.json();
      if (response.status === 401) {
        router.replace('/admin/login');
        return;
      }
      if (!response.ok) throw new Error(data.error || 'Oznámení se nepodařilo zapnout.');

      setPushEnabled(true);
      setPushMessage('Zapnuto pouze pro oznámení z tohoto rezervačního webu.');
    } catch (pushError) {
      setPushMessage(pushError.message || 'Oznámení se nepodařilo zapnout.');
    } finally {
      setPushLoading(false);
    }
  };

  const disablePushNotifications = async () => {
    setPushLoading(true);
    setPushMessage('');
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch('/api/admin/push-subscriptions', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        const data = await response.json();
        if (response.status === 401) {
          router.replace('/admin/login');
          return;
        }
        if (!response.ok) throw new Error(data.error || 'Oznámení se nepodařilo vypnout.');
        await subscription.unsubscribe();
      }
      setPushEnabled(false);
      setPushMessage('Oznámení z tohoto zařízení jsou vypnutá.');
    } catch (pushError) {
      setPushMessage(pushError.message || 'Oznámení se nepodařilo vypnout.');
    } finally {
      setPushLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Opravdu chceš smazat tuto rezervaci?')) return;

    try {
      const response = await fetch(`/api/rezervace/${id}`, {
        method: 'DELETE'
      });
      if (response.status === 401) {
        router.replace('/admin/login');
        return;
      }
      if (!response.ok) throw new Error('Rezervaci se nepodařilo smazat');
      if (response.ok) {
        setRezervace(rezervace.filter(r => r.id !== id));
        window.dispatchEvent(new Event('reservations-updated'));
        alert('✅ Rezervace byla smazána');
      }
    } catch (error) {
      alert(`❌ ${error.message}`);
    }
  };

  const handleEdit = (r) => {
    setEditingId(r.id);
    setEditData({ ...r });
  };

  const handleSaveEdit = async () => {
    try {
      const response = await fetch(`/api/rezervace/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editData)
      });
      if (response.status === 401) {
        router.replace('/admin/login');
        return;
      }
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Rezervaci se nepodařilo aktualizovat');
      }
      if (response.ok) {
        setRezervace(rezervace.map(r => r.id === editingId ? editData : r));
        setEditingId(null);
        window.dispatchEvent(new Event('reservations-updated'));
        alert('✅ Rezervace byla aktualizována');
      }
    } catch (error) {
      alert(`❌ ${error.message}`);
    }
  };

  const handleLogout = () => {
    fetch('/api/admin/session', { method: 'DELETE' })
      .finally(() => router.push('/'));
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '50px' }}>⏳ Načítám...</div>;
  }

  const stats = {
    total: rezervace.length,
    upcoming: rezervace.filter(r => new Date(r.datum) >= new Date()).length,
    byType: {}
  };

  rezervace.forEach(r => {
    stats.byType[r.akce] = (stats.byType[r.akce] || 0) + 1;
  });

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h1>📊 Admin Dashboard</h1>
        <button
          onClick={handleLogout}
          style={{
            background: 'rgba(255,255,255,0.2)',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          🚪 Odhlásit se
        </button>
      </div>

      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '20px' }}>
        <Calendar />

        <section style={{
          background: 'white',
          padding: '18px 20px',
          marginBottom: '24px',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap'
        }}>
          <div>
            <h2 style={{ margin: '0 0 6px' }}>Upozornění na nové rezervace</h2>
            <p style={{ margin: 0, color: '#555' }}>
              Upozornění chodí pouze z tohoto webu na toto zařízení.
            </p>
            {pushMessage && <p role="status" style={{ margin: '8px 0 0', color: '#555' }}>{pushMessage}</p>}
          </div>
          <button
            type="button"
            onClick={pushEnabled ? disablePushNotifications : enablePushNotifications}
            disabled={pushLoading}
            style={{
              background: pushEnabled ? '#6c757d' : '#28a745',
              color: 'white',
              border: 'none',
              padding: '10px 16px',
              borderRadius: '4px',
              cursor: pushLoading ? 'wait' : 'pointer'
            }}
          >
            {pushLoading ? 'Chvíli strpení...' : pushEnabled ? 'Vypnout upozornění' : 'Zapnout upozornění'}
          </button>
        </section>

        <div style={{ marginBottom: 30 }}>
          <Cenik
            admin
            onUnauthorized={() => router.replace('/admin/login')}
          />
        </div>

        {/* Statistiky */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '20px',
          marginBottom: '30px'
        }}>
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#667eea' }}>📅 Všechny rezervace</h3>
            <p style={{ fontSize: '32px', fontWeight: 'bold', margin: '10px 0' }}>{stats.total}</p>
          </div>

          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#28a745' }}>🔔 Nadcházející</h3>
            <p style={{ fontSize: '32px', fontWeight: 'bold', margin: '10px 0' }}>{stats.upcoming}</p>
          </div>

          {Object.entries(stats.byType).map(([type, count]) => (
            <div key={type} style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
              textAlign: 'center'
            }}>
              <h3 style={{ color: '#764ba2' }}>{type}</h3>
              <p style={{ fontSize: '32px', fontWeight: 'bold', margin: '10px 0' }}>{count}</p>
            </div>
          ))}
        </div>

        {/* Tabulka rezervací */}
        <div style={{
          background: 'white',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          overflow: 'hidden'
        }}>
          <h2 style={{ padding: '20px', borderBottom: '1px solid #eee', margin: 0 }}>📋 Rezervace</h2>

          {error && <p style={{ color: 'red', padding: '20px' }}>{error}</p>}

          {rezervace.length === 0 ? (
            <p style={{ padding: '20px', textAlign: 'center', color: '#666' }}>Žádné rezervace</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '14px'
              }}>
                <thead>
                  <tr style={{ background: '#f8f9fa', borderBottom: '2px solid #ddd' }}>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Jméno</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Email</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Telefon</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Datum</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Čas</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Typ akce</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>Osob</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>Akce</th>
                  </tr>
                </thead>
                <tbody>
                  {rezervace.map((r, idx) => (
                    <Fragment key={r.id}>
                      <tr style={{
                        borderBottom: '1px solid #ddd',
                        background: idx % 2 === 0 ? '#fff' : '#f9f9f9',
                        transition: 'background 0.2s'
                      }}>
                        <td style={{ padding: '12px' }}>{r.jmeno}</td>
                        <td style={{ padding: '12px' }}>{r.email}</td>
                        <td style={{ padding: '12px' }}>{r.telefon}</td>
                        <td style={{ padding: '12px' }}>{r.datum}</td>
                        <td style={{ padding: '12px' }}>{r.cas}</td>
                        <td style={{ padding: '12px' }}>{r.akce}</td>
                        <td style={{ padding: '12px' }}>{r.pocet_osob}</td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <button
                            onClick={() => setExpandedReservationId(
                              expandedReservationId === r.id ? null : r.id
                            )}
                            aria-expanded={expandedReservationId === r.id}
                            style={{
                              background: '#17a2b8',
                              color: 'white',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              marginRight: '5px',
                              fontSize: '12px'
                            }}
                          >
                            {expandedReservationId === r.id ? 'Skrýt údaje' : 'Zobrazit údaje'}
                          </button>
                          <button
                            onClick={() => handleEdit(r)}
                            style={{
                              background: '#007bff',
                              color: 'white',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              marginRight: '5px',
                              fontSize: '12px'
                            }}
                          >
                            ✏️ Editovat
                          </button>
                          <button
                            onClick={() => handleDelete(r.id)}
                            style={{
                              background: '#dc3545',
                              color: 'white',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '12px'
                            }}
                          >
                            🗑️ Smazat
                          </button>
                        </td>
                      </tr>
                      {expandedReservationId === r.id && (
                        <tr key={`${r.id}-details`}>
                          <td colSpan="8" style={{ padding: '18px 24px', background: '#f1f5f9' }}>
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                              gap: '12px 24px'
                            }}>
                              {[
                                ['Jméno', r.jmeno],
                                ['E-mail', r.email],
                                ['Telefon', r.telefon],
                                ['Datum začátku', r.datum],
                                ['Čas začátku', r.cas],
                                ['Datum konce', r.datum_konec || r.datum],
                                ['Čas konce', r.cas_konec],
                                ['Adresa místa konání', r.adresa_mista],
                                ['Typ akce', r.akce],
                                ['Počet osob', r.pocet_osob],
                                ['Počet mikrofonů', r.pocet_mikrofonu],
                                ['Místa v rezervaci', r.mista],
                                ['Potřebuji elektřinu', r.zasuvka ? 'Ano' : 'Ne'],
                                ['Elektřina 230V', r.elektrina_230 ? 'Ano' : 'Ne'],
                                ['Elektřina 400V', r.elektrina_400 ? 'Ano' : 'Ne'],
                                ['Zajistit podkres', r.zajistit_podkres ? 'Ano' : 'Ne'],
                                ...(r.zajistit_podkres ? [['Téma podkresu', r.tema_podkresu]] : []),
                                ['Poznámka', r.poznamka],
                                ['Stav', r.status],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <strong>{label}:</strong>{' '}
                                  {value === undefined || value === null || value === '' ? 'Neuvedeno' : value}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editingId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '8px',
            maxWidth: '500px',
            width: '90%',
            maxHeight: '80vh',
            overflowY: 'auto'
          }}>
            <h2>✏️ Upravit rezervaci</h2>

            {Object.keys(editData).map(key => {
              if (key === 'id' || key === 'createdAt' || key === 'status') return null;
              if (typeof editData[key] === 'boolean') {
                return (
                  <div key={key} style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'flex', gap: '10px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={editData[key]}
                        onChange={(e) => setEditData({ ...editData, [key]: e.target.checked })}
                      />
                      <span>{key}</span>
                    </label>
                  </div>
                );
              }
              return (
                <div key={key} style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>{key}:</label>
                  <input
                    type="text"
                    value={editData[key] || ''}
                    onChange={(e) => setEditData({ ...editData, [key]: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              );
            })}

            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
              <button
                onClick={handleSaveEdit}
                style={{
                  flex: 1,
                  background: '#28a745',
                  color: 'white',
                  border: 'none',
                  padding: '10px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                💾 Uložit
              </button>
              <button
                onClick={() => setEditingId(null)}
                style={{
                  flex: 1,
                  background: '#6c757d',
                  color: 'white',
                  border: 'none',
                  padding: '10px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                ❌ Zrušit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}