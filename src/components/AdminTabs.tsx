import Link from 'next/link';

export function AdminTabs({ current, waiting }: { current: 'people' | 'sounds'; waiting: number }) {
  return (
    <nav className="segments tabs" aria-label="Admin">
      <Link href="/admin" aria-current={current === 'people' ? 'page' : undefined}>People{waiting > 0 && <span className="badge" aria-label={`${waiting} waiting`}>{waiting}</span>}</Link>
      <Link href="/admin/sounds" aria-current={current === 'sounds' ? 'page' : undefined}>Sounds</Link>
    </nav>
  );
}
