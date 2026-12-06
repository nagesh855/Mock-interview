import { deletePendingContact, getPendingContacts } from './db';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
let contactSyncPromise = null;

export class ContactNetworkError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ContactNetworkError';
  }
}

export async function submitContactMessage(message) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/contact/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message)
    });
  } catch {
    throw new ContactNetworkError('Unable to connect to the contact service.');
  }

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const detail = Array.isArray(result?.detail)
      ? result.detail.map((item) => item.msg).join(', ')
      : result?.detail;
    throw new Error(detail || `Contact request failed with status ${response.status}.`);
  }
}

export function syncPendingContactMessages() {
  if (contactSyncPromise) return contactSyncPromise;
  contactSyncPromise = (async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;

    const pendingMessages = await getPendingContacts();
    let sentCount = 0;
    for (const message of pendingMessages) {
      await submitContactMessage({
        name: message.name,
        email: message.email,
        phone: message.phone,
        subject: message.subject,
        message: message.message
      });
      await deletePendingContact(message.id);
      sentCount += 1;
    }
    return sentCount;
  })().finally(() => {
    contactSyncPromise = null;
  });
  return contactSyncPromise;
}
