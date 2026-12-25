import { storeHandle, getHandle, clearHandle } from './db';

export let dirHandle: FileSystemDirectoryHandle | null = null;

export async function connectLocalFolder(): Promise<boolean> {
	if (typeof window === 'undefined' || !window.showDirectoryPicker) {
		alert('Your browser does not support the File System Access API.');
		return false;
	}

	try {
		dirHandle = await window.showDirectoryPicker({
			mode: 'readwrite',
			id: 'invoice-data'
		});
		await storeHandle(dirHandle);
		return true;
	} catch (e) {
		console.error('User cancelled or failed to open folder', e);
		return false;
	}
}

export async function restoreConnection(): Promise<boolean> {
	try {
		const handle = await getHandle();
		if (!handle) return false;

		// Check permissions
		const opts = { mode: 'readwrite' };
		// @ts-expect-error queryPermission might not be in standard types yet
		if ((await handle.queryPermission(opts)) === 'granted') {
			dirHandle = handle;
			return true;
		}
		// @ts-expect-error requestPermission might not be in standard types yet
		if ((await handle.requestPermission(opts)) === 'granted') {
			dirHandle = handle;
			return true;
		}
		return false;
	} catch (e) {
		console.error('Failed to restore connection', e);
		return false;
	}
}

export async function disconnect() {
	dirHandle = null;
	await clearHandle();
}

export async function saveTextFile(filename: string, content: string) {
	if (!dirHandle) throw new Error('No folder connected');
	try {
		const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
		const writable = await fileHandle.createWritable();
		await writable.write(content);
		await writable.close();
	} catch (e) {
		console.error(`Failed to save ${filename}`, e);
		throw e;
	}
}

export async function readTextFile(filename: string): Promise<string | null> {
	if (!dirHandle) throw new Error('No folder connected');
	try {
		const fileHandle = await dirHandle.getFileHandle(filename, { create: false });
		const file = await fileHandle.getFile();
		const content = await file.text();

		return content;
	} catch {
		// File likely doesn't exist
		return null;
	}
}

export function isConnected() {
	return dirHandle !== null;
}

export function setDirHandle(handle: FileSystemDirectoryHandle) {
	dirHandle = handle;
}
