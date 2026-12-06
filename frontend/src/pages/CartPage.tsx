import {useNavigate,Link} from 'react-router-dom';
import {cartTotals} from '../lib/cartTotals';
import {useCart} from '../lib/cart';
import {useI18n} from '../lib/i18n';
import {fill} from '../lib/strings';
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
  const {t}=useI18n();
  const {items,setQuantity,remove,count}=useCart();
  // The cart has no mode yet — it is chosen on /checkout, which defaults to
  // delivery — so the estimate here uses that default and the check-in there
  // recalculates when Pickup is selected.
  const {subtotal,deliveryFee,tax,total}=cartTotals(items.map(line=>({price:line.priceCents/100,quantity:line.quantity})),'DELIVERY');

  if(!items.length){
    return (
      <div className="cart-page">
        <div className="container">
          <div className="page-heading"><span className="eyebrow">{t('cartEyebrow')}</span><h1>{t('cartTitle')}</h1><p>{t('cartEmptyNote')}</p></div>
          <div className="empty-cart">
            <h2>{t('cartEmptyTitle')}</h2>
            <p>{t('cartEmptyBody')}</p>
            <Button onClick={()=>navigate('/menu')}>{t('exploreMenu')}</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="container">
        <div className="page-heading"><span className="eyebrow">{t('cartEyebrow')}</span><h1>{t('cartTitle')}</h1><p>{count===1?t('cartMetaOne'):fill(t('cartMeta'),{count})}</p></div>

        <div className="cart__grid">
          <div className="cart__items">
            <Card>
              <CardBody>
                {items.map((item) => (
                  <div className="cart-row" key={item.id}>
                    <h3>{item.name}<span className="cart-row__cat">{item.category}</span></h3>
                    <div className="quantity-control">
                      <button aria-label={fill(t('decreaseQty'),{name:item.name})} disabled={item.quantity===1} onClick={()=>setQuantity(item.id,item.quantity-1)}>−</button>
                      <input aria-label={fill(t('quantityOf'),{name:item.name})} type="number" value={item.quantity} readOnly />
                      <button aria-label={fill(t('increaseQty'),{name:item.name})} onClick={()=>setQuantity(item.id,item.quantity+1)}>+</button>
                    </div>
                    <span className="cart-item__price">${((item.priceCents*item.quantity)/100).toFixed(2)}</span>
                    <button aria-label={fill(t('removeItem'),{name:item.name})} className="btn-remove" onClick={()=>remove(item.id)}>✕</button>
                  </div>
                ))}
              </CardBody>
            </Card>
            <p className="cart__hint">{t('cartHint')}</p>
          </div>

          <div className="cart__summary">
            <Card>
              <CardBody>
                <h3>{t('orderSummary')}</h3>
                <div className="summary__row"><span>{t('subtotal')}</span><span>${subtotal.toFixed(2)}</span></div>
                <div className="summary__row"><span>{t('deliveryFee')}</span><span>${deliveryFee.toFixed(2)}</span></div>
                <div className="summary__row"><span>{t('tax')}</span><span>${tax.toFixed(2)}</span></div>
                <div className="summary__divider"></div>
                <div className="summary__total"><span>{t('total')}</span><span>${total.toFixed(2)}</span></div>
              </CardBody>
              <CardFooter>
                <Button variant="primary" size="lg" fullWidth onClick={()=>navigate('/checkout')}>{t('proceedCheckout')}</Button>
                <Link to="/menu" className="cart__continue">{t('continueShopping')}</Link>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};
