export function formatMoney(value, currency = 'LKR') {
  const parsed = Number(value);
  const num = Number.isFinite(parsed) ? parsed : 0;
  const [intPart, decPart] = num.toFixed(2).split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatted = `${withCommas}.${decPart}`;
  return currency === 'USD' ? `USD ${formatted}` : `LKR ${formatted}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  return String(dateStr).slice(0, 10);
}

export function stripHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getJobStatusMeta(status) {
  switch (Number(status)) {
    case 0:
      return { label: 'Pending', variant: 'warning' };
    case 1:
      return { label: 'Quotation', variant: 'accent' };
    case 2:
      return { label: 'Work Done', variant: 'danger' };
    case 3:
      return { label: 'Invoiced', variant: 'success' };
    case 4:
      return { label: 'Void', variant: 'dark' };
    default:
      return { label: 'Unknown', variant: 'dark' };
  }
}

export function getWorkDoneStatusMeta(status) {
  switch (Number(status)) {
    case 0:
      return { label: 'Pending', variant: 'warning' };
    case 1:
      return { label: 'Invoiced', variant: 'success' };
    default:
      return { label: 'Unknown', variant: 'dark' };
  }
}

export function getPoStatusMeta(status) {
  switch (Number(status)) {
    case 0:
      return { label: 'Pending', variant: 'warning' };
    case 1:
      return { label: 'Approved', variant: 'success' };
    case 2:
      return { label: 'Cancelled', variant: 'danger' };
    default:
      return { label: 'Unknown', variant: 'dark' };
  }
}

export function getPoPaymentMeta(paymentStatus) {
  switch (Number(paymentStatus)) {
    case 0:
      return { label: 'Unpaid', variant: 'warning' };
    case 1:
      return { label: 'Paid', variant: 'success' };
    default:
      return { label: 'Unknown', variant: 'dark' };
  }
}
