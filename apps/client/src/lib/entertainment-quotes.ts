import type { BookQuote } from '@/types/entertainment';
import { numericDate } from './entertainment-item';

export const QUOTE_MAX = 2000;
export const QUOTE_PAGE_MAX = 100_000;

export type QuoteDraft = { text: string; page: string; quotedOn: string };
export type QuoteErrors = Partial<Record<keyof QuoteDraft, string>>;

export function quoteErrors(draft: QuoteDraft, today: string): QuoteErrors {
  const errors: QuoteErrors = {};
  if (!draft.text.trim()) errors.text = 'Escreva a citação.';
  const page = draft.page.trim();
  if (page && !(/^\d+$/.test(page) && Number(page) >= 1 && Number(page) <= QUOTE_PAGE_MAX))
    errors.page = `Informe uma página de 1 a ${QUOTE_PAGE_MAX.toLocaleString('pt-BR')}.`;
  if (!draft.quotedOn) errors.quotedOn = 'Informe a data.';
  else if (draft.quotedOn > today) errors.quotedOn = 'A data não pode ser futura.';
  return errors;
}

/** The quote as the API keeps it: trimmed, and a blank page is none. */
export const quoteInput = (draft: QuoteDraft) => ({
  text: draft.text.trim(), page: draft.page.trim() ? Number(draft.page) : null, quotedOn: draft.quotedOn,
});

/** “Página 38, 02/12/2026, 1º ciclo”; the cycle only when the book was read more than once. */
export function quoteDetails(quote: BookQuote, cycles: number) {
  return [
    quote.page != null && `Página ${quote.page}`, numericDate(quote.quotedOn), cycles > 1 && `${quote.cycleNumber}º ciclo`,
  ].filter(Boolean).join(', ');
}
