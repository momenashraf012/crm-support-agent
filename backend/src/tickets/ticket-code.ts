import { randomInt } from 'node:crypto';

// من غير 0 و O و 1 و I و L، عشان العميل ما يتلخبطش وهو بيكتبه
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const LENGTH = 8;

/** حوالي 850 مليار احتمال، فالتخمين مش عملي. */
export function newTicketCode(): string {
  return Array.from(
    { length: LENGTH },
    () => LETTERS[randomInt(LETTERS.length)],
  ).join('');
}

/** بيقبل الكود بحروف صغيرة أو شرطة أو مسافات. */
export function cleanTicketCode(typed: string): string {
  return typed.replace(/[\s-]/g, '').toUpperCase();
}
