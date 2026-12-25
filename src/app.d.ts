// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	interface Window {
		showDirectoryPicker(options?: unknown): Promise<FileSystemDirectoryHandle>;
	}

	interface FileSystemDirectoryHandle {
		getFileHandle(name: string, options?: unknown): Promise<FileSystemFileHandle>;
		createWritable(): Promise<FileSystemWritableFileStream>;
	}

	interface FileSystemFileHandle {
		getFile(): Promise<File>;
		createWritable(): Promise<FileSystemWritableFileStream>;
	}

	interface FileSystemWritableFileStream {
		write(data: unknown): Promise<void>;
		close(): Promise<void>;
	}
}

export {};
