import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function Admin() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/login');
  }, [router]);

  return <p style={{ textAlign: 'center', padding: '40px' }}>Přesměrování do administrace…</p>;
}
