import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_EMAIL = 'gamalielyehezkieldeardo@yahoo.com';

const firebaseConfigWithDb = firebaseConfig as typeof firebaseConfig & {
  firestoreDatabaseId?: string;
};

export const firebaseProjectId = firebaseConfigWithDb.projectId;

const app = initializeApp(firebaseConfigWithDb);
export const db = firebaseConfigWithDb.firestoreDatabaseId
  ? getFirestore(app, firebaseConfigWithDb.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errMessage = error instanceof Error ? error.message : String(error);
  let friendly = errMessage;
  if (errMessage.includes('Missing or insufficient permissions') || errMessage.includes('permission-denied')) {
    friendly = 'Gagal menyimpan ke Firestore karena Aturan Keamanan (Firestore Rules) menolak izin akses. Pastikan file /firestore.rules di proyek Anda telah diperbarui sesuai petunjuk.';
  }

  const errInfo: FirestoreErrorInfo = {
    error: friendly,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(friendly);
}

export async function checkFirebaseConnection(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      msg.includes('the client is offline') ||
      msg.includes('unavailable') ||
      msg.includes('Permission denied on the service')
    ) {
      return {
        ok: false,
        reason: `Firestore pada proyek "${firebaseProjectId}" belum aktif atau tidak dapat dijangkau. Pastikan Cloud Firestore sudah dibuat di Firebase Console.`,
      };
    }
    // permission-denied on test/connection doc means Firestore service IS reachable and rules responded
    return { ok: true };
  }
}
