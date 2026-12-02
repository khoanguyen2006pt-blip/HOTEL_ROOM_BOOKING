const storageKey = 'an:session-tab';
const tabIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
let tabId: Promise<string> | undefined;

function claimTab(id: string) {
  return new Promise<boolean>((resolve, reject) => {
    navigator.locks.request(`an-hotel-session:${id}`, { ifAvailable: true }, lock => {
      resolve(lock !== null);
      // The browser releases this lock when the document goes away.
      if (lock) return new Promise<void>(() => {});
    }).catch(reject);
  });
}

async function initializeTab() {
  const freshId = crypto.randomUUID();
  if (!navigator.locks) return freshId;

  try {
    // Duplicated tabs may start with a copy of sessionStorage.
    const previous = sessionStorage.getItem(storageKey);
    if (previous && tabIdPattern.test(previous) && await claimTab(previous)) return previous;
    await claimTab(freshId);
    sessionStorage.setItem(storageKey, freshId);
  } catch {
    // Use the new document's ID when storage or locks are unavailable.
  }
  return freshId;
}

export function getTabSessionId() {
  return (tabId ??= initializeTab());
}
