import Link from 'next/link';
import { BackIcon, Mark, ShieldIcon } from './icons';

export const ProfileLink = ({ name }: { name: string }) => <Link href="/profile" className="to-profile" aria-label="Your profile" title="Your profile"><span>{[...name][0]}</span></Link>;
export const AdminLink = ({ waiting }: { waiting: number }) => (
  <Link href="/admin" className="to-admin" aria-label={waiting ? `Admin, ${waiting} waiting` : 'Admin'} title="Admin"><ShieldIcon />{waiting > 0 && <span className="badge" aria-hidden="true">{waiting}</span>}</Link>
);

type Props = { title: string; back: string; backLabel: string; profileName?: string };
export function AccountHeader({ title, back, backLabel, profileName }: Props) {
  return (
    <>
      <div className="topbar">
        <Link href={back} className="to-home"><BackIcon />{backLabel}</Link>
        {profileName && <ProfileLink name={profileName} />}
      </div>
      <header className="brand"><Mark /><h1>{title}</h1></header>
    </>
  );
}
