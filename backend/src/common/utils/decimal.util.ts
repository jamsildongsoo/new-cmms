import { BadRequestException } from '@nestjs/common';
import {
  AMOUNT_INTEGER_DIGITS,
  QUANTITY_DECIMALS,
  QUANTITY_INTEGER_DIGITS,
  UNIT_PRICE_DECIMALS,
  UNIT_PRICE_INTEGER_DIGITS,
} from '../constants/numeric';

// 수량 소수 2자리·단가 정수·원화 금액 정수. 계산 중에는 Number를 사용하지 않는다.
export function scaled(
  value: unknown,
  digits: number,
  signed = false,
  maxIntegerDigits = UNIT_PRICE_INTEGER_DIGITS,
): bigint {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!(signed ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/).test(text))
    throw new BadRequestException('수량·단가는 숫자 문자열이어야 합니다.');
  const negative = text.startsWith('-');
  const [integer, fraction = ''] = text.replace('-', '').split('.');
  if (
    (fraction.length > digits && fraction.slice(digits).replace(/0/g, '') !== '') ||
    integer.length > maxIntegerDigits
  )
    throw new BadRequestException('숫자의 허용 자릿수를 초과했습니다.');
  const normalizedFraction = fraction.slice(0, digits);
  const result =
    BigInt(integer) * 10n ** BigInt(digits) +
    BigInt(normalizedFraction.padEnd(digits, '0') || '0');
  return negative ? -result : result;
}
export function decimal(value: bigint, digits = QUANTITY_DECIMALS): string {
  const sign = value < 0n ? '-' : '',
    absolute = value < 0n ? -value : value;
  if (!digits) return `${value}`;
  const scale = 10n ** BigInt(digits);
  const fraction = (absolute % scale)
    .toString()
    .padStart(digits, '0')
    .replace(/0+$/, '');
  return `${sign}${absolute / scale}${fraction ? '.' + fraction : ''}`;
}
export function rounded(n: bigint, d: bigint): bigint {
  if (d === 0n) throw new BadRequestException('0으로 나눌 수 없습니다.');
  return n < 0n ? -rounded(-n, d) : (n + d / 2n) / d;
}
export const qty = (value: unknown, signed = false) =>
  scaled(value, QUANTITY_DECIMALS, signed, QUANTITY_INTEGER_DIGITS);
export const price = (value: unknown) =>
  scaled(value, UNIT_PRICE_DECIMALS, false, UNIT_PRICE_INTEGER_DIGITS);
export function money(value: bigint): string {
  const digits = (value < 0n ? -value : value).toString().length;
  if (digits > AMOUNT_INTEGER_DIGITS)
    throw new BadRequestException('금액이 허용 범위를 초과했습니다.');
  return value.toString();
}
/** 신규·변경 입력에만 적용한다. 기존 고정밀 수량을 그대로 저장할 때는 보존한다. */
function assertInputDecimals(value: unknown, digits: number, field: string) {
  const text = typeof value === 'string' ? value.trim() : '';
  const fraction = (text.split('.')[1] ?? '').replace(/0+$/, '');
  if (fraction.length > digits)
    throw new BadRequestException(
      `${field}: 소수점 ${digits}자리까지 입력할 수 있습니다.`,
    );
}
export function inputQuantity(
  value: unknown,
  signed = false,
  previous?: string,
) {
  const result = qty(value, signed);
  if (previous === undefined || result !== qty(previous, signed))
    assertInputDecimals(value, QUANTITY_DECIMALS, '수량');
  return result;
}
export function inputPrice(value: unknown) {
  const result = price(value);
  assertInputDecimals(value, UNIT_PRICE_DECIMALS, '단가');
  return result;
}
