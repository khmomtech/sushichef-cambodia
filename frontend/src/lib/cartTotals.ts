export type PricedItem={price:number;quantity:number};
export type OrderMode='PICKUP'|'DELIVERY';
/**
 * Preserve the frontend's illustrative $2 fee and 8% tax exactly, with one
 * correction: pickup has no delivery fee, same as `backend/src/money.ts`.
 * The fee used to be applied unconditionally because checkout only offered
 * delivery; it now offers Pickup too, so the estimate was $2 too high and the
 * confirmation (server-priced) dropped it.
 */
export function cartTotals(items:PricedItem[],mode:OrderMode='DELIVERY'){const subtotal=items.reduce((acc,item)=>acc+item.price*item.quantity,0);const deliveryFee=mode==='DELIVERY'?2:0;const tax=subtotal*0.08;return {subtotal,deliveryFee,tax,total:subtotal+deliveryFee+tax};}
