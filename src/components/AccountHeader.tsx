import Link from 'next/link';
import { BackIcon, Mark, SlidersIcon } from './icons';

export const ProfileLink = ({ name }: { name: string }) => <Link href="/profile" className="to-profile" aria-label="Your profile"><span>{[...name][0]}</span></Link>;
export const AdminLink = ({ waiting }: { waiting: number }) => (
  <Link href="/admin" className="btn to-admin" aria-label={waiting ? `Admin, ${waiting} waiting` : 'Admin'}><SlidersIcon /><span className="label">Admin</span>{waiting > 0 && <span className="badge" aria-hidden="true">{waiting}</span>}</Link>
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
