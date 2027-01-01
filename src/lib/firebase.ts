import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  collectionScope: string | null;
  authenticated: boolean;
  emailVerified: boolean;
}

function redactPath(path: string | null): string | null {
  if (!path) return null;
  // Never expose raw user UIDs in logs or thrown messages
  return path.replace(/^users\/[^/]+/, 'users/[redacted]');
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const rawMessage = error instanceof Error ? error.message : 'Request failed';
  const safeMessage = rawMessage
    .replace(/[\w.+-]+@[\w.-]+\.\w+/g, '[email-redacted]')
    .slice(0, 240);

  const errInfo: FirestoreErrorInfo = {
    error: safeMessage,
    operationType,
    collectionScope: redactPath(path),
    authenticated: Boolean(auth.currentUser),
    emailVerified: Boolean(auth.currentUser?.emailVerified),
  };

  if (import.meta.env.DEV) {
    console.error('Firestore Error:', errInfo.operationType, errInfo.collectionScope, errInfo.error);
  }
  throw new Error(JSON.stringify(errInfo));
}

export function isQuotaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.toLowerCase().includes('quota exceeded');
}

export function safeHttpsUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      import.meta.env.DEV &&
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Firestore client is offline; verify configuration.');
    }
  }
}

testConnection();
