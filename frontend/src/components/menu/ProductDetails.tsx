import {useState} from 'react';
import {Modal} from '../ui/Modal';
import {Button} from '../ui/Button';
import type {Dish} from './MenuCard';
import {DishArt} from './DishArt';
import {useCart} from '../../lib/cart';
import {useI18n} from '../../lib/i18n';
import {fill} from '../../lib/strings';
import './ProductDetails.css';

/**
 * Dish detail sheet.
 *
 * This used to end in a disabled "Add to Cart unavailable" button and a note
 * explaining that no cart existed. The cart exists now, so the primary action
 * adds the dish, confirms it, then closes.
 */
export function ProductDetails({item,onClose}:{item:Dish;onClose:()=>void}){
 const {t}=useI18n();
 const [quantity,setQuantity]=useState(1);
 const [added,setAdded]=useState(false);
 const {add,count}=useCart();
 // priceCents 0 means "price at the counter", not free. Letting it into the cart
 // would create a zero-value order, so the action is replaced by an explanation.
 const priceKnown=item.price>0;

 const addToCart=()=>{
  add({id:item.id,name:item.name,priceCents:Math.round(item.price*100),category:item.category},quantity);
  setAdded(true);
  // A short confirmation beats a silent close: the header badge is behind the
  // sheet, so the customer would not otherwise see the cart change.
  window.setTimeout(onClose,650);
 };

 return <Modal title={item.name} onClose={onClose}>
  <div className={'detail-art '+(item.imageUrl?'has-photo':'')}><DishArt name={item.name} category={item.category} imageUrl={item.imageUrl} size={120}/></div>
  <span className="badge">{item.category}</span>
  <p>{item.description||t('seeBranchForDetails')}</p>
  <div className="detail-price">{priceKnown?`$${item.price.toFixed(2)}`:t('priceAtCounter')} <small>{priceKnown?t('perItem'):t('askTheBranchToday')}</small></div>
  <p className="helper">{t('allergensNote')}</p>
  {priceKnown?<>
   <div className="detail-quantity">
    <span>{t('quantity')}</span>
    <div className="quantity-control">
     <Button variant="ghost" aria-label={t('decreaseQuantity')} onClick={()=>setQuantity(Math.max(1,quantity-1))}>−</Button>
     <output aria-live="polite">{quantity}</output>
     <Button variant="ghost" aria-label={t('increaseQuantity')} onClick={()=>setQuantity(quantity+1)}>+</Button>
    </div>
    <strong>${(item.price*quantity).toFixed(2)}</strong>
   </div>
   <Button fullWidth onClick={addToCart} disabled={added} aria-live="polite">
    {added?t('addedToCart'):fill(t('addToCart'),{count:count+quantity})}
   </Button>
  </>:<Button fullWidth disabled>
   {t('notOrderable')}
  </Button>}
 </Modal>;
}
