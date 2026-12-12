import { qty } from '../../common/utils/decimal.util';

/** 창고 잔고금액/수량의 원 미만을 버린다. qty와 동일한 수량 배율을 사용한다. */
export function averagePrice(amount: bigint, quantity: bigint): string {
  return quantity === 0n ? '0' : ((amount * qty('1')) / quantity).toString();
}
