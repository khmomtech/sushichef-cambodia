import {useNavigate,Link} from 'react-router-dom';
import {cartTotals} from '../lib/cartTotals';
import {useCart} from '../lib/cart';
import { Button } from '../components/ui/Button';
import { Card, CardBody, CardFooter } from '../components/ui/Card';
import './CartPage.css';

/**
 * The cart reads the shared cart (src/lib/cart.tsx), which is filled by the
 * "Add to cart" action on every dish. It used to be a hardcoded three-item array
 * in this file, identical on every visit.
 *
 * Money: lines carry cents, `cartTotals` takes dollars, so the conversion happens
 * once here and nowhere else.
 */
export const CartPage = () => {
  const navigate=useNavigate();
  const {items,setQuantity,remove,count}=useCart();
  // The cart has no mode yet — it is chosen on /checkout, which defaults to
  // delivery — so the estimate here uses that default and the check-in there
  // recalculates when Pickup is selected.
  const {subtotal,deliveryFee,tax,total}=cartTotals(items.map(line=>({price:line.priceCents/100,quantity:line.quantity})),'DELIVERY');

  if(!items.length){
    return (
      <div className="cart-page">
        <div className="container">
          <div className="page-heading"><span className="eyebrow">YOUR SELECTION</span><h1>Your cart.</h1><p>Nothing in the cart yet.</p></div>
          <div className="empty-cart">
            <h2>Your cart is empty</h2>
            <p>Browse the live menu and add a dish to see the totals here.</p>
            <Button onClick={()=>navigate('/menu')}>Explore menu</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="container">
        <div className="page-heading"><span className="eyebrow">YOUR SELECTION</span><h1>Your cart.</h1><p>{count} item{count===1?'':'s'} · totals update as you change quantities.</p></div>

        <div className="cart__grid">
          <div className="cart__items">
            <Card>
              <CardBody>
                {items.map((item) => (
                  <div className="cart-row" key={item.id}>
                    <h3>{item.name}<span className="cart-row__cat">{item.category}</span></h3>
                    <div className="quantity-control">
                      <button aria-label={`Decrease ${item.name} quantity`} disabled={item.quantity===1} onClick={()=>setQuantity(item.id,item.quantity-1)}>−</button>
                      <input aria-label={`${item.name} quantity`} type="number" value={item.quantity} readOnly />
                      <button aria-label={`Increase ${item.name} quantity`} onClick={()=>setQuantity(item.id,item.quantity+1)}>+</button>
                    </div>
                    <span className="cart-item__price">${((item.priceCents*item.quantity)/100).toFixed(2)}</span>
                    <button aria-label={`Remove ${item.name}`} className="btn-remove" onClick={()=>remove(item.id)}>✕</button>
                  </div>
                ))}
              </CardBody>
            </Card>
            <p className="cart__hint">Prices come from the kitchen's menu. Delivery and tax are calculated at checkout.</p>
          </div>

          <div className="cart__summary">
            <Card>
              <CardBody>
                <h3>Order summary</h3>
                <div className="summary__row"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
                <div className="summary__row"><span>Delivery fee</span><span>${deliveryFee.toFixed(2)}</span></div>
                <div className="summary__row"><span>Tax (8%)</span><span>${tax.toFixed(2)}</span></div>
                <div className="summary__divider"></div>
                <div className="summary__total"><span>Total</span><span>${total.toFixed(2)}</span></div>
              </CardBody>
              <CardFooter>
                <Button variant="primary" size="lg" fullWidth onClick={()=>navigate('/checkout')}>Proceed to checkout</Button>
                <Link to="/menu" className="cart__continue">Continue shopping</Link>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};
