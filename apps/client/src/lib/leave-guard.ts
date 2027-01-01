/** What has something unsaved, so the browser asks before it closes the page. */
const holders = new Set<object>();
const ask = (event: BeforeUnloadEvent) => event.preventDefault();

export function guardLeaving(holder: object, unsaved: boolean) {
  const asking = holders.size > 0;
  if (unsaved) holders.add(holder);
  else holders.delete(holder);
  if (!asking && holders.size) window.addEventListener('beforeunload', ask);
  if (asking && !holders.size) window.removeEventListener('beforeunload', ask);
}
