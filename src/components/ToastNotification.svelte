<script lang="ts">
	import { onDestroy } from "svelte";
	import XIcon from "phosphor-svelte/lib/XIcon";

	type NotificationType = "success" | "error" | "warning" | "info";

	let notificationElement: HTMLDivElement;
	let message = $state("");
	let type = $state<NotificationType>("info");
	let isFallbackVisible = $state(false);
	let dismissTimer: ReturnType<typeof setTimeout> | undefined;
	let fallbackHideTimer: ReturnType<typeof setTimeout> | undefined;

	function dismiss(): void {
		if (dismissTimer) clearTimeout(dismissTimer);

		if (typeof notificationElement.hidePopover === "function") {
			notificationElement.hidePopover();
			return;
		}

		isFallbackVisible = false;
		fallbackHideTimer = setTimeout(() => {
			notificationElement.hidden = true;
		}, 220);
	}

	function showNotification(text: string, notificationType: NotificationType): void {
		message = text;
		type = notificationType;

		if (dismissTimer) clearTimeout(dismissTimer);
		if (fallbackHideTimer) clearTimeout(fallbackHideTimer);

		notificationElement.hidden = false;
		if (typeof notificationElement.showPopover === "function") {
			if (!notificationElement.matches(":popover-open")) notificationElement.showPopover();
		} else {
			isFallbackVisible = true;
		}

		dismissTimer = setTimeout(dismiss, 3500);
	}

	export const success = (text: string): void => showNotification(text, "success");
	export const error = (text: string): void => showNotification(text, "error");
	export const warning = (text: string): void => showNotification(text, "warning");
	export const info = (text: string): void => showNotification(text, "info");

	onDestroy(() => {
		if (dismissTimer) clearTimeout(dismissTimer);
		if (fallbackHideTimer) clearTimeout(fallbackHideTimer);
	});
</script>

<div
	bind:this={notificationElement}
	popover="manual"
	hidden
	class="toast alert shadow-lg"
	class:alert-success={type === "success"}
	class:alert-error={type === "error"}
	class:alert-warning={type === "warning"}
	class:alert-info={type === "info"}
	class:toast-visible={isFallbackVisible}
	role="status"
	aria-live="polite"
	aria-atomic="true"
>
	<span>{message}</span>
	<button class="btn btn-ghost close-button text-inherit" type="button" aria-label="Cerrar notificación" onclick={dismiss}>
		<XIcon size="1rem" aria-hidden="true" />
	</button>
</div>

<style>
	.toast[popover] {
		position: fixed;
		inset: auto auto max(1rem, env(safe-area-inset-bottom)) 50%;
		z-index: 1000;
		width: max-content;
		max-width: min(24rem, calc(100vw - 3rem));
		margin: 0;
		border: 0;
		opacity: 0;
		transform: translate(-50%, 0.75rem);
		transition:
			opacity 180ms ease,
			transform 180ms ease,
			display 180ms ease,
			overlay 180ms ease;
		transition-behavior: allow-discrete;
	}

	.toast[popover]:popover-open {
		opacity: 1;
		transform: translate(-50%, 0);
	}

	@starting-style {
		.toast[popover]:popover-open {
			opacity: 0;
			transform: translate(-50%, 0.75rem);
		}
	}

	.toast[popover].toast-visible {
		display: flex;
		opacity: 1;
		transform: translate(-50%, 0);
	}

	.toast[popover] .close-button:hover,
	.toast[popover] .close-button:focus-visible {
		background-color: color-mix(in srgb, var(--color-base-content) 12%, transparent);
	}

	.toast[popover] .close-button:active {
		background-color: color-mix(in srgb, var(--color-base-content) 18%, transparent);
	}

	@media (prefers-reduced-motion: reduce) {
		.toast[popover] {
			transition: none;
		}
	}
</style>
