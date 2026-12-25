<script lang="ts">
	import StorageViewer from '$lib/components/viewer/StorageViewer.svelte';
</script>

<div class="storage-page">
	<StorageViewer />
</div>

<style>
	.storage-page {
		height: 100vh;
		min-height: 600px;
		display: flex;
		flex-direction: column;
		background: #f8fafc;
	}

	:global(body) {
		margin: 0;
		padding: 0;
		overflow: hidden;
	}
</style>
