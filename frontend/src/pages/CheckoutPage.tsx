import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {getStores,createOrder,ApiError,type ApiStore,type ApiOrder} from '../lib/api';
import {useCart} from '../lib/cart';
import {useAuth} from '../lib/auth';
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
    return <div className="checkout-page"><div className="container"><p className="checkout__muted">One moment…</p></div></div>;
  }

  if(!items.length&&!placed){
    return <div className="checkout-page"><div className="container">
      <div className="page-heading"><span className="eyebrow">ONE LAST LOOK</span><h1>Checkout.</h1><p>Your cart is empty.</p></div>
      <div className="empty-state"><h2>Nothing to check out</h2><p>Add a dish from the menu first.</p>
        <button className="btn btn--primary btn--md" onClick={()=>navigate('/menu')}>Explore menu</button></div>
    </div></div>;
  }

  if(placed){
    return <div className="checkout-page"><div className="container">
      <div className="page-heading"><span className="eyebrow">CONFIRMED</span><h1>Order {placed.code}.</h1>
        <p>The kitchen has it. Follow the status under Orders.</p></div>
      <div className="checkout__grid">
        <div className="checkout__form">
          <section className="checkout-panel">
            <h2>What happens next</h2>
            <p>{mode==='DELIVERY'
              ? 'We prepare your order, then a rider brings it to the address you gave.'
              : `Collect from ${placed.store.name} — show the code ${placed.code} at the counter.`}</p>
            <p>Pay in cash on {mode==='DELIVERY'?'delivery':'collection'}. Nothing was charged online.</p>
            <div className="checkout__actions">
              <Button variant="primary" size="lg" onClick={()=>navigate('/orders')}>Track this order</Button>
              <Button variant="outline" size="lg" onClick={()=>navigate('/menu')}>Keep browsing</Button>
            </div>
          </section>
        </div>
        <aside className="checkout__summary">
          <div className="checkout-panel">
            <h3>Order summary</h3>
            <div className="summary-row"><span>Subtotal</span><span>${(placed.subtotalCents/100).toFixed(2)}</span></div>
            <div className="summary-row"><span>{placed.mode==='DELIVERY'?'Delivery fee':'Pickup'}</span><span>${(placed.deliveryFeeCents/100).toFixed(2)}</span></div>
            <div className="summary-row"><span>Tax</span><span>${(placed.taxCents/100).toFixed(2)}</span></div>
            <div className="summary-divider"></div>
            <div className="summary-total"><span>Total</span><span>${(placed.totalCents/100).toFixed(2)}</span></div>
            <p className="checkout__muted">Charged by {placed.store.name} · {placed.mode.toLowerCase()}</p>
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
      setError(e instanceof ApiError?explain(e.code):'The order could not be placed.');
    }finally{setBusy(false);}
  };

  const canSubmit=Boolean(storeId&&name.trim()&&phone.trim()&&(mode==='PICKUP'||address.trim())&&!busy);

  return <div className="checkout-page"><div className="container">
    <div className="page-heading"><span className="eyebrow">ONE LAST LOOK</span><h1>Checkout.</h1>
      <p>{items.length} item{items.length===1?'':'s'} · pay in cash on {mode==='DELIVERY'?'delivery':'collection'}.</p></div>

    {!token?<div className="checkout__signin">
      <p><strong>Sign in to place the order.</strong> We text a one-time code to your phone; no password to remember.</p>
      <button className="btn btn--primary btn--md" onClick={()=>navigate('/account?next=/checkout')}>Sign in</button>
    </div>:null}

    {error?<p className="checkout__error" role="alert">{error}</p>:null}

    <div className="checkout__grid">
      <div className="checkout__form">
        <section className="checkout-panel">
          <h2>How you want it</h2>
          <div className="checkout__modes">
            {(['DELIVERY','PICKUP'] as const).map(option=>(
              <label key={option} className={'checkout__mode '+(mode===option?'is-active':'')}>
                <input type="radio" name="mode" checked={mode===option} onChange={()=>setMode(option)}/>
                <span>{option==='DELIVERY'?'Delivery':'Pickup'}</span>
                <small>{option==='DELIVERY'?'To your address in Phnom Penh':'Collect at the branch'}</small>
              </label>
            ))}
          </div>
          <label className="checkout__field">Branch
            <select value={storeId} onChange={e=>setStoreId(e.target.value)}>
              {stores.map(store=><option key={store.id} value={store.id}>{store.name} · {store.city}{store.isOpen?'':' · closed now'}</option>)}
            </select>
          </label>
        </section>

        <section className="checkout-panel">
          <h2>Your details</h2>
          <div className="checkout__fields">
            <Input label="Full name" value={name} onChange={e=>setName(e.target.value)} autoComplete="name"/>
            <Input label="Phone" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" placeholder="012 345 678"/>
          </div>
          {mode==='DELIVERY'?<div className="checkout__fields">
            <Input label="Delivery address" value={address} onChange={e=>setAddress(e.target.value)} autoComplete="street-address"/>
          </div>:null}
          <label className="checkout__field">Note for the kitchen (optional)
            <textarea value={note} onChange={e=>setNote(e.target.value)} rows={2} maxLength={300}/>
          </label>
        </section>
      </div>

      <aside className="checkout__summary">
        <div className="checkout-panel">
          <h3>Order summary</h3>
          <ul className="checkout__lines">
            {items.map(line=><li key={line.id}><span>{line.quantity} × {line.name}</span><span>${((line.priceCents*line.quantity)/100).toFixed(2)}</span></li>)}
          </ul>
          <div className="summary-row"><span>Subtotal</span><span>${totals.subtotal.toFixed(2)}</span></div>
          <div className="summary-row"><span>{mode==='DELIVERY'?'Delivery fee':'Pickup'}</span><span>${totals.deliveryFee.toFixed(2)}</span></div>
          <div className="summary-row"><span>Tax (8%)</span><span>${totals.tax.toFixed(2)}</span></div>
          <div className="summary-divider"></div>
          <div className="summary-total"><span>Total</span><span>${totals.total.toFixed(2)}</span></div>
          <p className="checkout__muted">Estimate — the kitchen confirms the final total with the order.</p>
          <Button variant="primary" size="lg" fullWidth onClick={submit} disabled={!canSubmit}>
            {busy?'Placing…':token?'Place order':'Sign in to order'}
          </Button>
        </div>
      </aside>
    </div>
  </div></div>;
}

function explain(code:string){
  switch(code){
    case 'store_closed':return 'That branch is closed right now. Choose another branch or try later.';
    case 'invalid_request':return 'Some details are missing or too long — check the form.';
    case 'unknown_store':return 'That branch is no longer available. Reload the page.';
    case 'insufficient_balance':return 'The wallet balance is too low for this order.';
    case 'network_error':return 'Cannot reach the kitchen. Check your connection and try again.';
    default:return code.replace(/_/g,' ');
  }
}
