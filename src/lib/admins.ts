import { onVercel } from './env';
import { DEV_ID, ownerIds } from './roles';

/** Every account whose sounds are the admin's. The local login never counts on Vercel. */
export const adminAccounts = () => [...ownerIds(process.env.ADMIN_GOOGLE_ID, process.env.ADMIN_GITHUB_ID), ...(onVercel() ? [] : [DEV_ID])];
