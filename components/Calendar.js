import { useEffect, useMemo, useState } from 'react';
import styles from '../styles/Calendar.module.css';

const MONTH_NAMES = [
  'Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen',
  'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec',
];
const DAY_NAMES = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export default function Calendar() {
  const today = new Date();
  const [visibleYear, setVisibleYear] = useState(today.getFullYear());
  const [visibleMonth, setVisibleMonth] = useState(today.getMonth());
  const [ranges, setRanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState('');

  useEffect(() => {
    let controller;
    const loadRanges = () => {
      controller?.abort();
      controller = new AbortController();
      setLoading(true);
      setError('');
      fetch('/api/rezervace/get?calendar=1', { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok || !data.success) {
            throw new Error(data.error || 'Obsazenost se nepodařilo načíst');
          }
          setRanges(Array.isArray(data.data) ? data.data : []);
        })
        .catch((fetchError) => {
          if (fetchError.name !== 'AbortError') {
            setError(fetchError.message || 'Obsazenost se nepodařilo načíst');
          }
        })
        .finally(() => setLoading(false));
    };

    loadRanges();
    window.addEventListener('reservations-updated', loadRanges);
    return () => {
      window.removeEventListener('reservations-updated', loadRanges);
      controller?.abort();
    };
  }, []);

  const reservationsByDate = useMemo(() => {
    const result = new Map();
    ranges.forEach((range) => {
      if (!range.datum) return;
      const start = parseDateKey(range.datum);
      const end = parseDateKey(range.datum_konec || range.datum);
      for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
        const key = dateKey(cursor);
        const existing = result.get(key) || [];
        existing.push(range);
        result.set(key, existing);
      }
    });
    return result;
  }, [ranges]);

  const changeMonth = (offset) => {
    const next = new Date(visibleYear, visibleMonth + offset, 1);
    setVisibleYear(next.getFullYear());
    setVisibleMonth(next.getMonth());
  };

  const firstDay = new Date(visibleYear, visibleMonth, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(visibleYear, visibleMonth + 1, 0).getDate();
  const cells = [
    ...Array(mondayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedReservations = selectedKey ? reservationsByDate.get(selectedKey) || [] : [];

  return (
    <section className={styles.calendar} aria-label="Kalendář obsazenosti">
      <div className={styles.header}>
        <button type="button" onClick={() => changeMonth(-1)} aria-label="Předchozí měsíc">←</button>
        <h2>{MONTH_NAMES[visibleMonth]} {visibleYear}</h2>
        <button type="button" onClick={() => changeMonth(1)} aria-label="Další měsíc">→</button>
      </div>

      {loading && <p className={styles.status}>Načítám obsazenost...</p>}
      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.grid}>
        {DAY_NAMES.map((day) => <div className={styles.dayName} key={day}>{day}</div>)}
        {cells.map((day, index) => {
          if (!day) return <div className={styles.empty} key={`empty-${index}`} />;
          const key = dateKey(new Date(visibleYear, visibleMonth, day));
          const reservations = reservationsByDate.get(key) || [];
          const isToday = key === dateKey(today);
          return (
            <button
              type="button"
              key={key}
              className={`${styles.day} ${reservations.length ? styles.occupied : ''} ${isToday ? styles.today : ''}`}
              onClick={() => setSelectedKey(key)}
              aria-label={`${day}. ${MONTH_NAMES[visibleMonth]} ${visibleYear}${reservations.length ? ', obsazeno' : ', volno'}`}
            >
              <span>{day}</span>
              {reservations.length > 0 && <span className={styles.dot} />}
            </button>
          );
        })}
      </div>

      <div className={styles.legend}>
        <span><i className={styles.legendOccupied} /> Obsazeno</span>
        <span><i className={styles.legendFree} /> Volné</span>
      </div>

      {selectedKey && (
        <div className={styles.selection}>
          <strong>{parseDateKey(selectedKey).toLocaleDateString('cs-CZ')}</strong>
          {selectedReservations.length === 0 ? (
            <span> — volný den</span>
          ) : (
            <span>
              {' '}— obsazeno
              {selectedReservations.map((reservation, index) => (
                <span key={`${reservation.datum}-${reservation.cas}-${index}`}>
                  {index === 0 ? ' ' : ', '}
                  {reservation.cas || 'čas neuveden'}
                  {reservation.cas_konec ? `–${reservation.cas_konec}` : ''}
                </span>
              ))}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
