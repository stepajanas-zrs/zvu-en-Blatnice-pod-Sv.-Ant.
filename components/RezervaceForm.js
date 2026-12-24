import { useEffect, useState } from 'react';
import styles from '../styles/RezervaceForm.module.css';

export default function RezervaceForm() {
  const [formData, setFormData] = useState({
    jmeno: '',
    email: '',
    telefon: '',
    datum: '',
    datum_konec: '',
    cas: '',
    cas_konec: '',
    adresa_mista: '',
    akce: '',
    pocet_osob: '1',
    pocet_mikrofonu: '',
    mista: '',
    zasuvka: false,
    elektrina_230: false,
    elektrina_400: false,
    zajistit_podkres: false,
    tema_podkresu: '',
    poznamka: '',
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [errors, setErrors] = useState({});
  const [bookedSlots, setBookedSlots] = useState([]);

  useEffect(() => {
    if (!formData.datum) {
      setBookedSlots([]);
      return;
    }

    const controller = new AbortController();

    fetch(`/api/rezervace/get?datum=${formData.datum}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.success) {
          setBookedSlots(data.data.map((reservation) => reservation.cas));
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Chyba při načítání obsazených časů:', error);
        }
      });

    return () => controller.abort();
  }, [formData.datum]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const next = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      };
      if (name === 'datum' && (!prev.datum_konec || prev.datum_konec < value)) {
        next.datum_konec = value;
      }
      return next;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (message) {
      setMessage('');
      setMessageType('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setMessageType('');
    setErrors({});

    try {
      const response = await fetch('/api/rezervace/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('✅ Rezervace byla úspěšně odeslána! Brzy se vám ozveme.');
        setMessageType('success');
        setFormData({
          jmeno: '',
          email: '',
          telefon: '',
          datum: '',
          datum_konec: '',
          cas: '',
          cas_konec: '',
          adresa_mista: '',
          akce: '',
          pocet_osob: '1',
          pocet_mikrofonu: '',
          mista: '',
          zasuvka: false,
          elektrina_230: false,
          elektrina_400: false,
          zajistit_podkres: false,
          tema_podkresu: '',
          poznamka: '',
        });
        setBookedSlots([]);
        window.dispatchEvent(new Event('reservations-updated'));
      } else if (data.errors) {
        setErrors(data.errors);
        setMessage('❌ Opravte zvýrazněná pole.');
        setMessageType('error');
      } else {
        setMessage(`❌ Chyba: ${data.error}`);
        setMessageType('error');
      }
    } catch (_error) {
      setMessage('❌ Chyba při odesílání formuláře');
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const timeSlots = [];
  for (let hour = 8; hour < 20; hour++) {
    timeSlots.push(`${String(hour).padStart(2, '0')}:00`);
  }
  const endTimeSlots = [];
  for (let hour = 9; hour <= 23; hour++) {
    endTimeSlots.push(`${String(hour).padStart(2, '0')}:00`);
  }
  for (let hour = 0; hour <= 3; hour++) {
    endTimeSlots.push(`${String(hour).padStart(2, '0')}:00`);
  }

  const today = new Date().toISOString().split('T')[0];

  return (
    <div className={styles.container}>
      <h1>Rezervace místa na Zvučení</h1>
      
      {message && (
        <div className={`${styles.message} ${styles[messageType]}`}>{message}</div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <fieldset className={styles.fieldset}>
          <legend>Kontaktní údaje</legend>
          <label>
            Jméno *
            <input
              type="text"
              name="jmeno"
              value={formData.jmeno}
              onChange={handleChange}
              required
              className={errors.jmeno ? styles.invalid : ''}
            />
            {errors.jmeno && <span className={styles.fieldError}>{errors.jmeno}</span>}
          </label>
          <div className={styles.row}>
            <label>
              Email *
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className={errors.email ? styles.invalid : ''}
              />
              {errors.email && <span className={styles.fieldError}>{errors.email}</span>}
            </label>
            <label>
              Telefon (+420/+421) *
              <input
                type="tel"
                name="telefon"
                value={formData.telefon}
                onChange={handleChange}
                placeholder="+420 123 456 789"
                required
                className={errors.telefon ? styles.invalid : ''}
              />
              {errors.telefon && <span className={styles.fieldError}>{errors.telefon}</span>}
            </label>
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>Datum a čas</legend>
          <div className={styles.row}>
            <label>
              Datum začátku *
              <input
                type="date"
                name="datum"
                value={formData.datum}
                onChange={handleChange}
                min={today}
                required
                className={errors.datum ? styles.invalid : ''}
              />
              {errors.datum && <span className={styles.fieldError}>{errors.datum}</span>}
            </label>
            <label>
              Datum konce *
              <input
                type="date"
                name="datum_konec"
                value={formData.datum_konec}
                onChange={handleChange}
                min={formData.datum || today}
                required
                className={errors.datum_konec ? styles.invalid : ''}
              />
              {errors.datum_konec && <span className={styles.fieldError}>{errors.datum_konec}</span>}
            </label>
          </div>
          <div className={styles.row}>
            <label>
              Čas *
              <select
                name="cas"
                value={formData.cas}
                onChange={handleChange}
                required
                className={errors.cas ? styles.invalid : ''}
              >
                <option value="">Vyberte čas</option>
                {timeSlots.map((slot) => (
                  <option key={slot} value={slot} disabled={bookedSlots.includes(slot)}>
                    {slot}{bookedSlots.includes(slot) ? ' (obsazeno)' : ''}
                  </option>
                ))}
              </select>
              {errors.cas && <span className={styles.fieldError}>{errors.cas}</span>}
            </label>
            <label>
              Konec akce *
              <select
                name="cas_konec"
                value={formData.cas_konec}
                onChange={handleChange}
                required
                className={errors.cas_konec ? styles.invalid : ''}
              >
                <option value="">Vyberte konec</option>
                {endTimeSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              {errors.cas_konec && <span className={styles.fieldError}>{errors.cas_konec}</span>}
            </label>
          </div>
          <label>
            Adresa místa konání *
            <input
              type="text"
              name="adresa_mista"
              value={formData.adresa_mista}
              onChange={handleChange}
              placeholder="Ulice, číslo popisné, město"
              required
              className={errors.adresa_mista ? styles.invalid : ''}
            />
            {errors.adresa_mista && <span className={styles.fieldError}>{errors.adresa_mista}</span>}
          </label>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>Typ akce</legend>
          <div className={styles.row}>
            <label>
              Typ akce *
              <select
                name="akce"
                value={formData.akce}
                onChange={handleChange}
                required
                className={errors.akce ? styles.invalid : ''}
              >
                <option value="">Vyberte typ akce</option>
                <option value="Svatba">Svatba</option>
                <option value="Cinibál">Cinibál</option>
                <option value="Koncert">Koncert</option>
                <option value="Mluvené slovo">Mluvené slovo</option>
                <option value="Jiné">Jiné</option>
              </select>
              {errors.akce && <span className={styles.fieldError}>{errors.akce}</span>}
            </label>
            <label>
              Počet osob *
              <input
                type="number"
                name="pocet_osob"
                value={formData.pocet_osob}
                onChange={handleChange}
                min="1"
                required
                className={errors.pocet_osob ? styles.invalid : ''}
              />
              {errors.pocet_osob && <span className={styles.fieldError}>{errors.pocet_osob}</span>}
            </label>
            <label>
              Počet mikrofonů
              <input
                type="number"
                name="pocet_mikrofonu"
                value={formData.pocet_mikrofonu}
                onChange={handleChange}
                min="0"
                step="1"
                placeholder="Nepovinné"
                className={errors.pocet_mikrofonu ? styles.invalid : ''}
              />
              {errors.pocet_mikrofonu && <span className={styles.fieldError}>{errors.pocet_mikrofonu}</span>}
            </label>
          </div>
          <label>
            Místa v rezervaci
            <input
              type="text"
              name="mista"
              value={formData.mista}
              onChange={handleChange}
              placeholder="např. Hlavní sál, Venkovní terasa"
            />
          </label>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>Technické detaily</legend>
          <div className={styles.checkboxRow}>
            <label>
              <input
                type="checkbox"
                name="zasuvka"
                checked={formData.zasuvka}
                onChange={handleChange}
              />
              Potřebuji elektřinu
            </label>
            <label>
              <input
                type="checkbox"
                name="elektrina_230"
                checked={formData.elektrina_230}
                onChange={handleChange}
              />
              Elektřina 230V
            </label>
            <label>
              <input
                type="checkbox"
                name="elektrina_400"
                checked={formData.elektrina_400}
                onChange={handleChange}
              />
              Elektřina 400V
            </label>
            <label>
              <input
                type="checkbox"
                name="zajistit_podkres"
                checked={formData.zajistit_podkres}
                onChange={handleChange}
              />
              Zajistit podkres
            </label>
          </div>
          {formData.zajistit_podkres && (
            <label>
              Téma podkresu *
              <input
                type="text"
                name="tema_podkresu"
                value={formData.tema_podkresu}
                onChange={handleChange}
                required
                placeholder="Zadejte téma podkresu"
                className={errors.tema_podkresu ? styles.invalid : ''}
              />
              {errors.tema_podkresu && (
                <span className={styles.fieldError}>{errors.tema_podkresu}</span>
              )}
            </label>
          )}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>Poznámka</legend>
          <textarea
            name="poznamka"
            value={formData.poznamka}
            onChange={handleChange}
            rows="4"
            placeholder="Zde můžete přidat jakékoliv poznámky..."
          />
        </fieldset>

        <button type="submit" disabled={loading}>
          {loading ? 'Odesílám...' : 'Zaslat rezervaci'}
        </button>
      </form>
    </div>
  );
}
