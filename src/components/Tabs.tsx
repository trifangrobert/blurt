import Link from 'next/link';

type Tab = { href: string; label: string; waiting?: number };
export function Tabs({ label, tabs, current }: { label: string; tabs: Tab[]; current: string }) {
  return (
    <nav className="segments tabs" aria-label={label}>
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === current ? 'page' : undefined}>{t.label}{!!t.waiting && <span className="badge" aria-label={`${t.waiting} waiting`}>{t.waiting}</span>}</Link>
      ))}
    </nav>
  );
}
export const AdminTabs = ({ current, waiting }: { current: '/admin' | '/admin/sounds' | '/admin/tags'; waiting: number }) =>
  <Tabs label="Admin" current={current} tabs={[{ href: '/admin', label: 'People', waiting }, { href: '/admin/sounds', label: 'Sounds' }, { href: '/admin/tags', label: 'Tags' }]} />;
