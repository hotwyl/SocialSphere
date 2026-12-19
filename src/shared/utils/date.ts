import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/** Formata uma data ISO ou Date para o padrão brasileiro legível. */
export function formatDatePtBr(input: string | Date): string {
  const date = typeof input === 'string' ? parseISO(input) : input;
  if (!isValid(date)) return String(input);
  return format(date, "dd 'de' MMM 'de' yyyy", { locale: ptBR });
}

/** Formata tempo relativo em pt-BR (ex.: "há cerca de 2 horas"). */
export function formatRelativePtBr(input: string | Date | number): string {
  const date =
    typeof input === 'number'
      ? new Date(input)
      : typeof input === 'string'
        ? parseISO(input)
        : input;
  if (!isValid(date)) return typeof input === 'string' ? input : 'Agora mesmo';
  return formatDistanceToNow(date, { addSuffix: true, locale: ptBR });
}
