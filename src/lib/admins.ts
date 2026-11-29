import { onVercel } from './env';
import { adminIds, DEV_ID } from './roles';

/** Every account that acts as the admin. The local login never counts on Vercel. */
export const adminAccounts = () => [...adminIds(process.env.ADMIN_GITHUB_ID, process.env.ADMIN_GOOGLE_ID), ...(onVercel() ? [] : [DEV_ID])];
