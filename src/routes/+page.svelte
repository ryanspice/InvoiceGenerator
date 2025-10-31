<script lang="ts">
	import { onMount, createEventDispatcher } from 'svelte';
	import FilePond, { registerPlugin, type FilePondFile } from 'svelte-filepond';
	import FilePondPluginImagePreview from 'filepond-plugin-image-preview';
	import FilePondPluginImageExifOrientation from 'filepond-plugin-image-exif-orientation';
	import FilePondPluginFileValidateType from 'filepond-plugin-file-validate-type';
	import FilePondPluginFileValidateSize from 'filepond-plugin-file-validate-size';

	// import CSS for filepond + preview plugin
	import 'filepond/dist/filepond.min.css';
	import 'filepond-plugin-image-preview/dist/filepond-plugin-image-preview.min.css';

	registerPlugin(
		FilePondPluginImagePreview,
		FilePondPluginImageExifOrientation,
		FilePondPluginFileValidateType,
		FilePondPluginFileValidateSize
	);

	export let uploadUrl: string;
	export let acceptedFileTypes: string = 'image/*';
	export let maxFiles: number = 1;
	export let allowMultiple: boolean = false;
	export let metadata: Record<string, any> = {};

	const dispatch = createEventDispatcher();

	let pondRef: FilePond | null = null;

	function handleInit() {
		// optional: console or dispatch
		// console.log('FilePond instance ready', pondRef);
	}

	function handleProcessFile(error: any, file: FilePondFile) {
		if (error) {
			dispatch('uploadError', { error, file });
		}
		// else file processed successfully; waiting server response maybe handled by server callbacks.
	}

	function handleUpdateProgress(progress: number) {
		dispatch('progress', { progress });
	}

	function handleProcessFiles() {
		const files = pondRef?.getFiles() ?? [];
		dispatch('uploadSuccess', { files });
	}

	// FilePond “server” config for upload
	const serverConfig = {
		url: uploadUrl,
		process: {
			url: '',
			method: 'POST',
			withCredentials: false,
			headers: {},
			timeout: 7000,
			onload: (response: any) => {
				// server responded – parse maybe JSON
				dispatch('uploadSuccess', { response });
				return response;
			},
			onerror: (response: any) => {
				dispatch('uploadError', { response });
				return response;
			},
			ondata: (formData: any) => {
				// add metadata
				Object.entries(metadata).forEach(([key, val]) => {
					formData.append(key, String(val));
				});
				return formData;
			}
		},
		revert: null,
		restore: null,
		load: null,
		fetch: null
	};
</script>

<div class="upload-dropzone">
	<FilePond
		bind:this={pondRef}
		{allowMultiple}
		{maxFiles}
		acceptedFileTypes={acceptedFileTypes.split(',')}
		server={serverConfig}
		on:init={handleInit}
		on:processfile={handleProcessFile}
		on:processfiles={handleProcessFiles}
		on:processfileprogress={(e) => handleUpdateProgress(e.detail.progress)}
		labelIdle="Drag & Drop your files or Browse</span>"
	/>
</div>

<style>
	.upload-dropzone {
		/* you can style the container as you like */
		max-width: 600px;
		margin: auto;
	}
</style>
