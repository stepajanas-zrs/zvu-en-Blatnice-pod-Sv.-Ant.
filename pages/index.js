import RezervaceForm from '../components/RezervaceForm';
import Calendar from '../components/Calendar';
import Cenik from '../components/Cenik';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import styles from '../styles/Home.module.css';

export default function Home({ initialYear }) {
  const [currentYear, setCurrentYear] = useState(initialYear);

  useEffect(() => {
    const updateYear = () => setCurrentYear(new Date().getFullYear());
    updateYear();

    let timeout;

    const scheduleNextUpdate = () => {
      const now = new Date();
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timeout = setTimeout(() => {
        updateYear();
        scheduleNextUpdate();
      }, nextDay.getTime() - now.getTime());
    };

    scheduleNextUpdate();

    return () => clearTimeout(timeout);
  }, []);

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
        <p>&copy; {currentYear} ozvučení Blatnice pod Sv. Ant. Všechna práva vyhrazena.</p>
        <p><Link href="/admin/login/">Admin panel</Link></p>
      </footer>
    </div>
  );
}

export async function getServerSideProps() {
  return {
    props: {
      initialYear: new Date().getFullYear(),
    },
  };
}
