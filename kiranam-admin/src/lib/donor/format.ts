// Shared by server pages and client components.

export function formatRupees(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDueDate(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
}
