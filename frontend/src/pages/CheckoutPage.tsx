import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {getStores,createOrder,ApiError,type ApiStore,type ApiOrder} from '../lib/api';
import {useCart} from '../lib/cart';
import {useAuth} from '../lib/auth';
import {useI18n} from '../lib/i18n';
import {fill} from '../lib/strings';
import {cartTotals} from '../lib/cartTotals';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import './CheckoutPage.css';

/**
 * Checkout, against the real ordering API.
 *
 * This page used to be an explicit preview: a fixed sample order, a "do not
 * enter card information" warning, and a button that sent nothing. It now posts
 * to POST /api/orders with the signed-in customer's token, so the order reaches
 * the kitchen and the customer's history.
 *
 * Three deliberate choices:
 * - The order is priced by the server. The client shows an estimate, then the
 *   server's real totals on confirmation, so a stale menu price cannot make the
 *   two disagree silently.
 * - One idempotency key per attempt, regenerated only after a success. A retried
 *   submit returns the original order instead of charging twice.
 * - Payment is cash on collection/delivery. Card details are collected nowhere,
 *   so the form does not offer them.
 */

type Mode='PICKUP'|'DELIVERY';

export function CheckoutPage(){
  const navigate=useNavigate();
  const {t}=useI18n();
  const {items,clear}=useCart();
  const {token,user,ready}=useAuth();
  const [stores,setStores]=useState<ApiStore[]>([]);
  const [mode,setMode]=useState<Mode>('DELIVERY');
  const [storeId,setStoreId]=useState('');
  const [name,setName]=useState('');
  const [phone,setPhone]=useState('');
  const [address,setAddress]=useState('');
  const [note,setNote]=useState('');
  const [error,setError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [placed,setPlaced]=useState<ApiOrder|null>(null);
  // Kept across retries of the same attempt; regenerated only after a success.
  const [idempotencyKey,setIdempotencyKey]=useState(()=>crypto.randomUUID());

  useEffect(()=>{
    getStores()
      .then(({stores})=>{
        setStores(stores);
        const preferred=stores.find(s=>s.isDefault)??stores[0];
        if(preferred)setStoreId(preferred.id);
      })
      .catch(()=>setError('Branches could not be loaded. Is the API running?'));
  },[]);

  // Prefill from the signed-in account so the customer is not retyping their own
  // phone number.
  useEffect(()=>{
    if(user){
      setPhone(previous=>previous||user.phone||'');
      setName(previous=>previous||user.name||'');
    }
  },[user]);

  // The fee depends on how they want it, so the picker has to be read here.
  const totals=cartTotals(items.map(line=>({price:line.priceCents/100,quantity:line.quantity})),mode);

  if(!ready){
    return <div className="checkout-page"><div className="container"><p className="checkout__muted">{t('loadingMoment')}</p></div></div>;
  }

  if(!items.length&&!placed){
    return <div className="checkout-page"><div className="container">
      <div className="page-heading"><span className="eyebrow">{t('checkoutEyebrow')}</span><h1>{t('checkoutTitle')}</h1><p>{t('cartEmptyNote')}</p></div>
      <div className="empty-state"><h2>{t('nothingCheckout')}</h2><p>{t('addDishFirst')}</p>
        <button className="btn btn--primary btn--md" onClick={()=>navigate('/menu')}>{t('exploreMenu')}</button></div>
    </div></div>;
  }

  if(placed){
    return <div className="checkout-page"><div className="container">
      <div className="page-heading"><span className="eyebrow">{t('confirmed')}</span><h1>{fill(t('orderPlacedTitle'),{code:placed.code})}</h1>
        <p>{t('kitchenHasIt')}</p></div>
      <div className="checkout__grid">
        <div className="checkout__form">
          <section className="checkout-panel">
            <h2>{t('whatHappensNext')}</h2>
            <p>{mode==='DELIVERY'
              ? t('riderNote')
              : fill(t('collectNote'),{store:placed.store.name,code:placed.code})}</p>
            <p>{fill(t('payCashOn'),{how:t(mode==='DELIVERY'?'onDelivery':'onCollection')})}</p>
            <div className="checkout__actions">
              <Button variant="primary" size="lg" onClick={()=>navigate('/orders')}>{t('trackOrder')}</Button>
              <Button variant="outline" size="lg" onClick={()=>navigate('/menu')}>{t('keepBrowsing')}</Button>
            </div>
          </section>
        </div>
        <aside className="checkout__summary">
          <div className="checkout-panel">
            <h3>{t('orderSummary')}</h3>
            <div className="summary-row"><span>{t('subtotal')}</span><span>${(placed.subtotalCents/100).toFixed(2)}</span></div>
            <div className="summary-row"><span>{placed.mode==='DELIVERY'?t('deliveryFee'):t('pickup')}</span><span>${(placed.deliveryFeeCents/100).toFixed(2)}</span></div>
            <div className="summary-row"><span>{t('tax')}</span><span>${(placed.taxCents/100).toFixed(2)}</span></div>
            <div className="summary-divider"></div>
            <div className="summary-total"><span>{t('total')}</span><span>${(placed.totalCents/100).toFixed(2)}</span></div>
            <p className="checkout__muted">{fill(t('chargedBy'),{store:placed.store.name,mode:placed.mode.toLowerCase()})}</p>
          </div>
        </aside>
      </div>
    </div></div>;
  }

  const submit=async()=>{
    if(!token){navigate('/account?next=/checkout');return;}
    setBusy(true);setError(null);
    try{
      const {order}=await createOrder(token,{
        mode,
        storeId,
        contactName:name.trim(),
        contactPhone:phone.trim(),
        ...(mode==='DELIVERY'?{address:address.trim()}:{}),
        ...(note.trim()?{note:note.trim()}:{}),
        items:items.map(line=>({menuItemId:line.id,quantity:line.quantity})),
      },idempotencyKey);
      clear();
      setIdempotencyKey(crypto.randomUUID());
      setPlaced(order);
    }catch(e){
      if(e instanceof ApiError&&e.status===401){navigate('/account?next=/checkout');return;}
      setError(e instanceof ApiError?explain(e.code,t):t('orderFailed'));
    }finally{setBusy(false);}
  };

  const canSubmit=Boolean(storeId&&name.trim()&&phone.trim()&&(mode==='PICKUP'||address.trim())&&!busy);

  return <div className="checkout-page"><div className="container">
    <div className="page-heading"><span className="eyebrow">{t('checkoutEyebrow')}</span><h1>{t('checkoutTitle')}</h1>
      <p>{items.length===1?t('checkoutMetaOne'):fill(t(mode==='DELIVERY'?'checkoutMetaDelivery':'checkoutMetaPickup'),{count:items.length})}</p></div>

    {!token?<div className="checkout__signin">
      <p><strong>{t('signInToOrder')}</strong> {t('signInBody')}</p>
      <button className="btn btn--primary btn--md" onClick={()=>navigate('/account?next=/checkout')}>{t('signIn')}</button>
    </div>:null}

    {error?<p className="checkout__error" role="alert">{error}</p>:null}

    <div className="checkout__grid">
      <div className="checkout__form">
        <section className="checkout-panel">
          <h2>{t('howYouWantIt')}</h2>
          <div className="checkout__modes">
            {(['DELIVERY','PICKUP'] as const).map(option=>(
              <label key={option} className={'checkout__mode '+(mode===option?'is-active':'')}>
                <input type="radio" name="mode" checked={mode===option} onChange={()=>setMode(option)}/>
                <span>{option==='DELIVERY'?t('delivery'):t('pickup')}</span>
                <small>{option==='DELIVERY'?t('deliverySub'):t('pickupSub')}</small>
              </label>
            ))}
          </div>
          <label className="checkout__field">{t('branch')}
            <select value={storeId} onChange={e=>setStoreId(e.target.value)}>
              {stores.map(store=><option key={store.id} value={store.id}>{store.name} · {store.city}{store.isOpen?'':' · '+t('closedNow')}</option>)}
            </select>
          </label>
        </section>

        <section className="checkout-panel">
          <h2>{t('yourDetails')}</h2>
          <div className="checkout__fields">
            <Input label={t('fullName')} value={name} onChange={e=>setName(e.target.value)} autoComplete="name"/>
            <Input label={t('phone')} value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" placeholder="012 345 678"/>
          </div>
          {mode==='DELIVERY'?<div className="checkout__fields">
            <Input label={t('deliveryAddress')} value={address} onChange={e=>setAddress(e.target.value)} autoComplete="street-address"/>
          </div>:null}
          <label className="checkout__field">{t('noteForKitchen')}
            <textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} maxLength={300}/>
          </label>
        </section>
      </div>

      <aside className="checkout__summary">
        <div className="checkout-panel">
          <h3>{t('orderSummary')}</h3>
          <ul className="checkout__lines">
            {items.map(line=><li key={line.id}><span>{line.quantity} × {line.name}</span><span>${((line.priceCents*line.quantity)/100).toFixed(2)}</span></li>)}
          </ul>
          <div className="summary-row"><span>{t('subtotal')}</span><span>${totals.subtotal.toFixed(2)}</span></div>
          <div className="summary-row"><span>{mode==='DELIVERY'?t('deliveryFee'):t('pickup')}</span><span>${totals.deliveryFee.toFixed(2)}</span></div>
          <div className="summary-row"><span>{t('tax')}</span><span>${totals.tax.toFixed(2)}</span></div>
          <div className="summary-divider"></div>
          <div className="summary-total"><span>{t('total')}</span><span>${totals.total.toFixed(2)}</span></div>
          <p className="checkout__muted">{t('estimateNote')}</p>
          <Button variant="primary" size="lg" fullWidth onClick={submit} disabled={!canSubmit}>
            {busy?t('placing'):token?t('placeOrder'):t('signInToOrderButton')}
          </Button>
        </div>
      </aside>
    </div>
  </div></div>;
}

function explain(code:string,t:ReturnType<typeof useI18n>['t']){
  switch(code){
    case 'store_closed':return t('errorStoreClosed');
    case 'invalid_request':return t('errorInvalidRequest');
    case 'unknown_store':return t('errorUnknownStore');
    case 'insufficient_balance':return t('errorInsufficientBalance');
    case 'network_error':return t('errorNetwork');
    default:return code.replace(/_/g,' ');
  }
}
