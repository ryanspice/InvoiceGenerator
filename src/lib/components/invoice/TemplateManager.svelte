<script lang="ts">
	import Modal from '../common/Modal.svelte';
	import Frame from '../common/Frame.svelte';

	interface Props {
		isOpen: boolean;
		onClose: () => void;
		onSelect: (id: string) => void;
	}

	let { isOpen, onClose, onSelect }: Props = $props();

	$effect(() => {
		if (isOpen) {
			window.addEventListener('message', handleMessage);
		} else {
			window.removeEventListener('message', handleMessage);
		}
		return () => window.removeEventListener('message', handleMessage);
	});

	function handleMessage(event: MessageEvent) {
		if (event.origin !== location.origin) return;
		if (event.data?.type === 'SELECT_TEMPLATE') {
			onSelect(event.data.id);
			onClose();
		}
	}
</script>

<Modal {isOpen} {onClose} title="Manage Templates" width="900px" minWidth={900}>
	<div class="manager-container">
		<Frame src="/invoice/templates" title="Templates" hideHeader={true} hideContainer={true} />
	</div>
</Modal>

<style>
	.manager-container {
		width: 100%;
		height: 70vh;
		min-height: 400px;
	}

	:global(.modal-panel.maximized) .manager-container {
		height: 100%;
	}
</style>
