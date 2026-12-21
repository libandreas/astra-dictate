const APP_HOST_PORT = 3214;
// Temporary desktop pairing diagnostic. Keep signaling server reconnects enabled.
const DESKTOP_MANUAL_PAIRING = false;

function traceDesktopSignaling(peer) {
	const socket = peer.socket;
	if (!socket) return;
	// PeerJS 1.5.5 can return from send() before calling WebSocket.send().
	// Trace only this peer's transport, including its replacement after reconnect.
	const send = socket.send;
	let transport;
	socket.send = function (message) {
		const ws = this._socket;
		const label = `type=${message.type} to=${message.dst || 'server'} connection=${message.payload?.connectionId || '-'}`;
		console.debug(`[PeerJS] send requested ${label} readyState=${ws?.readyState ?? 'absent'} disconnected=${this._disconnected}`);
		if (ws && ws !== transport) {
			transport = ws;
			const sendFrame = ws.send;
			ws.send = function (frame) {
				const result = sendFrame.call(this, frame);
				try {
					const data = JSON.parse(frame);
					if (data.type !== 'HEARTBEAT') {
						console.debug(`[WebSocket] send returned type=${data.type} to=${data.dst || 'server'} connection=${data.payload?.connectionId || '-'} readyState=${this.readyState} bufferedBytes=${this.bufferedAmount}`);
					}
				} catch (error) {
					console.warn('[WebSocket] Frame diagnostics ' + formatOriginalError(error));
				}
				return result;
			};
		}
		try {
			return send.call(this, message);
		} catch (error) {
			console.error(`[PeerJS] send failed ${label} ${formatOriginalError(error)}`);
			throw error;
		}
	};
}

// Capture desktop console messages before PeerJS and the host bridges start.
(() => {
	const panel = document.getElementById('debug-logs');
	if (!panel) return;
	const output = document.getElementById('debug-output');
	document.getElementById('copy-debug-logs').addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(output.textContent);
			trigger_correct('Debug logs copied.');
		} catch (error) {
			trigger_error(error);
			window.getSelection()?.selectAllChildren(output);
		}
	});
	const report = console.error.bind(console);
	panel.addEventListener('toggle', () => {
		panel.querySelector('summary').textContent = panel.open ? 'Close debug logs' : 'Open debug logs';
		if (panel.open) output.scrollTop = output.scrollHeight;
	});
	for (const level of ['debug', 'log', 'info', 'warn', 'error']) {
		const original = console[level].bind(console);
		console[level] = (...args) => {
			original(...args);
			try {
				const message = args.map(value => {
					if (value instanceof Error || value instanceof DOMException) return formatOriginalError(value);
					// Keep raw objects (including SDP and dictation packets) in DevTools only.
					return typeof value === 'object' && value !== null ? Object.prototype.toString.call(value) : String(value);
				}).join(' ');
				const follow = panel.open && output.scrollHeight - output.clientHeight - output.scrollTop < 8;
				output.append(new Date().toISOString() + ' [' + level + '] ' + message + '\n');
				if (output.childNodes.length > 500) output.firstChild.remove();
				if (follow) output.scrollTop = output.scrollHeight;
			} catch (error) {
				report('[Debug logs] ' + formatOriginalError(error));
			}
		};
	}
	window.addEventListener('error', event => console.error(`[Window] ${event.message} @ ${event.filename}:${event.lineno}:${event.colno}`));
	window.addEventListener('unhandledrejection', event => console.error('[Unhandled rejection]', event.reason));
	for (const state of ['online', 'offline']) window.addEventListener(state, () => console.info('[Network] ' + state));
})();

const APP_MARKETPLACE_REVIEW_URL = 'https://apps.microsoft.com/detail/9NL9Z02D6PF0';
document.addEventListener('DOMContentLoaded', () => {
	document.getElementById('marketplace-review-link').href = APP_MARKETPLACE_REVIEW_URL;
});
const APP_GUMROAD_PRODUCT_IDS = ['EhiRNBQGvO36E_RskODW9Q=='];
const MSG_MANAGER_TRIAL_DAYS = 7;

// Storage callbacks required by the shared license and trial manager.
function initStorage() {
	return window.localStorage;
}

function getStorageData(key) {
	return localStorage.getItem('astra-dictate:' + key);
}

function setStorageData(key, value) {
	localStorage.setItem('astra-dictate:' + key, value);
}

const APP_MARKETPLACE_PURCHASE_URL = 'https://andreaspa.gumroad.com/l/astra-dictate';
const MSG_MANAGER_TRIAL_APP_NAME = 'Astra Dictate';
