const brazilDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo"
});

const utcDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC"
});

export function formatBrazilDate(value: string | Date) {
  return brazilDateFormatter.format(new Date(value));
}

export function formatStoredDate(value: string | Date) {
  return utcDateFormatter.format(new Date(value));
}
