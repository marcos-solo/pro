import test from 'node:test';
import assert from 'node:assert/strict';
import { isSoundEnabled, setSoundEnabled, toggleSound, playUiClick } from '../src/soundEngine.js';
import { showToast, toast, subscribeToasts } from '../src/toastStore.js';

test('soundEngine manages sound toggle states and safely handles click synthesis in non-browser env', () => {
  const initial = isSoundEnabled();
  setSoundEnabled(false);
  assert.strictEqual(isSoundEnabled(), false);

  const toggled = toggleSound();
  assert.strictEqual(toggled, true);
  assert.strictEqual(isSoundEnabled(), true);

  // playUiClick variants should execute without throwing in test/node environment
  const variants = ['mechanical', 'soft', 'tab', 'toggle', 'toggle-on', 'toggle-off', 'snap', 'drop', 'delete', 'key', 'fanfare', 'error', 'pop'];
  for (const variant of variants) {
    assert.doesNotThrow(() => playUiClick(variant));
  }

  // Restore initial state
  setSoundEnabled(initial);
});

test('toastStore delivers toast notifications to subscribers with custom titles and types', () => {
  const received = [];
  const unsubscribe = subscribeToasts((event) => {
    received.push(event);
  });

  const id0 = showToast('Direct showToast call', 'info', 'Direct Call');
  assert.ok(id0);
  assert.strictEqual(received.length, 1);

  const id1 = toast.success('Packet transmitted successfully!', 'Transmission OK');
  assert.ok(id1);
  assert.strictEqual(received.length, 2);
  assert.strictEqual(received[1].action, 'add');
  assert.strictEqual(received[1].toast.type, 'success');
  assert.strictEqual(received[1].toast.title, 'Transmission OK');

  const id2 = toast.error('Connection dropped', 'Host Unreachable');
  assert.ok(id2);
  assert.strictEqual(received.length, 3);
  assert.strictEqual(received[2].toast.type, 'error');

  unsubscribe();

  // Further toasts should not trigger the unsubscribed listener
  toast.info('Test unsubscribed');
  assert.strictEqual(received.length, 3);
});
