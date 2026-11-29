import Link from 'next/link';
import { BackIcon, Mark } from './icons';

export const ProfileLink = ({ name }: { name: string }) => <Link href="/profile" className="to-profile" aria-label="Your profile" title="Your profile"><span>{[...name][0]}</span></Link>;

type Props = { title: string; back: string; backLabel: string; admin?: { waiting: number }; profileName?: string };
export function AccountHeader({ title, back, backLabel, admin, profileName }: Props) {
  return (
    <>
      <div className="topbar">
        <Link href={back} className="to-home"><BackIcon />{backLabel}</Link>
        <div className="top-links">
          {admin && <Link href="/admin" className="to-admin">Admin{admin.waiting > 0 && <span className="badge" aria-label={`${admin.waiting} waiting`}>{admin.waiting}</span>}</Link>}
          {profileName && <ProfileLink name={profileName} />}
        </div>
      </div>
      <header className="brand"><Mark /><h1>{title}</h1></header>
    </>
  );
}
