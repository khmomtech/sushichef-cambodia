import {useState} from 'react';
import {Modal} from '../ui/Modal';
import {Button} from '../ui/Button';
import type {Dish} from './MenuCard';
import {DishArt} from './DishArt';
import {useCart} from '../../lib/cart';

/**
 * Dish detail sheet.
 *
 * This used to end in a disabled "Add to Cart unavailable" button and a note
 * explaining that no cart existed. The cart exists now, so the primary action
 * adds the dish, confirms it, then closes.
 */
export function ProductDetails({item,onClose}:{item:Dish;onClose:()=>void}){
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
  <p>{item.description||'See the branch for details on this dish.'}</p>
  <div className="detail-price">{priceKnown?`$${item.price.toFixed(2)}`:'Price at the counter'} <small>{priceKnown?'per item':'ask the branch today'}</small></div>
  <p className="helper">Allergens: ask the branch before ordering if you have a restriction.</p>
  {priceKnown?<>
   <div className="detail-quantity">
    <span>Quantity</span>
    <div className="quantity-control">
     <Button variant="ghost" aria-label="Decrease quantity" onClick={()=>setQuantity(Math.max(1,quantity-1))}>−</Button>
     <output aria-live="polite">{quantity}</output>
     <Button variant="ghost" aria-label="Increase quantity" onClick={()=>setQuantity(quantity+1)}>+</Button>
    </div>
    <strong>${(item.price*quantity).toFixed(2)}</strong>
   </div>
   <Button fullWidth onClick={addToCart} disabled={added} aria-live="polite">
    {added?'Added to cart ✓':`Add to cart · ${(count+quantity)} in cart`}
   </Button>
  </>:<Button fullWidth disabled>
   Not orderable online — ask at the branch
  </Button>}
 </Modal>;
}
