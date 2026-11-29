import Link from 'next/link';
import { BackIcon, Mark } from './icons';

export function AccountHeader({ title, back, backLabel, admin }: { title: string; back: string; backLabel: string; admin?: { waiting: number } }) {
  return (
    <>
      <div className="topbar">
        <Link href={back} className="to-home"><BackIcon />{backLabel}</Link>
        {admin && <Link href="/admin" className="to-admin">Admin{admin.waiting > 0 && <span className="badge" aria-label={`${admin.waiting} waiting`}>{admin.waiting}</span>}</Link>}
      </div>
      <header className="brand"><Mark /><h1>{title}</h1></header>
    </>
  );
}
export const SignOut = ({ name }: { name: string }) => <form method="post" action="/api/auth/logout" className="sign-out"><button className="btn">Sign out {name}</button></form>;
