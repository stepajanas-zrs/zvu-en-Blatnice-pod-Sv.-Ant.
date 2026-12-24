import RezervaceForm from '../components/RezervaceForm';
import Calendar from '../components/Calendar';
import Cenik from '../components/Cenik';
import Link from 'next/link';
import styles from '../styles/Home.module.css';

export default function Home() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <h1>🎵 Ozvučení Blatnice 🎵</h1>
          <p>Rezervační systém pro místní tradici</p>
        </div>
      </header>

      <main>
        <Cenik />
        <RezervaceForm />
        <Calendar />
      </main>

      <footer className={styles.footer}>
        <p>&copy; 2026 ZVUČENÍ Blatnické pod Sv. Ant. Všechna práva vyhrazena.</p>
        <p><Link href="/admin/login/">Admin panel</Link></p>
      </footer>
    </div>
  );
}
