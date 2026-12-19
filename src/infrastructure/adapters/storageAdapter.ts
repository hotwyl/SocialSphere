import { createStorage, type Storage } from 'unstorage';
import localStorageDriver from 'unstorage/drivers/localstorage';
import memoryDriver from 'unstorage/drivers/memory';

const STORAGE_NAMESPACE = 'socialsphere_unstorage';

function buildUniversalStorage(): Storage {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return createStorage({
      driver: localStorageDriver({ base: `${STORAGE_NAMESPACE}:` }),
    });
  }
  return createStorage({
    driver: memoryDriver(),
  });
}

/**
 * Camada universal Unstorage para cache e preferências locais offline/online.
 */
export const universalStorage = buildUniversalStorage();

export async function saveScopedRecord<T>(key: string, value: T): Promise<void> {
  const safeKey = key.replace(/[^a-zA-Z0-9:_-]/g, '_');
  await universalStorage.setItem(safeKey, value as unknown as Record<string, unknown>);
}

export async function readScopedRecord<T>(key: string): Promise<T | null> {
  const safeKey = key.replace(/[^a-zA-Z0-9:_-]/g, '_');
  const data = await universalStorage.getItem(safeKey);
  return (data as T | null) ?? null;
}
