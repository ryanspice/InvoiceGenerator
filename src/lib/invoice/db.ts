import { openDB } from 'idb';

const DB_NAME = 'invoice-generator-db';
const STORE_NAME = 'handles';
const KEY_HANDLE = 'dirHandle';

async function getDB() {
	return openDB(DB_NAME, 1, {
		upgrade(db) {
			db.createObjectStore(STORE_NAME);
		}
	});
}

export async function storeHandle(handle: FileSystemDirectoryHandle) {
	const db = await getDB();
	await db.put(STORE_NAME, handle, KEY_HANDLE);
}

export async function getHandle(): Promise<FileSystemDirectoryHandle | undefined> {
	const db = await getDB();
	return db.get(STORE_NAME, KEY_HANDLE);
}

export async function clearHandle() {
	const db = await getDB();
	await db.delete(STORE_NAME, KEY_HANDLE);
}
