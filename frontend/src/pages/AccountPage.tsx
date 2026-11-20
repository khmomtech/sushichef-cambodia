import {useEffect,useState} from 'react';
import {useNavigate,useSearchParams} from 'react-router-dom';
import {getOrders,watchOrderEvents,updateMe,deleteMe,ApiError,type ApiOrder} from '../lib/api';
import {useAuth} from '../lib/auth';
import {useCart} from '../lib/cart';
import {RewardsPanel,WalletPanel} from '../components/account/PortalPanels';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import './AccountPage.css';

/** Pickup and delivery have different steps, matching backend/src/flow.ts. */
const FLOWS:Record<string,string[]>={PICKUP:['CONFIRMED','PREPARING','READY','COMPLETED'],DELIVERY:['CONFIRMED','PREPARING','READY','DELIVERING','COMPLETED']};
const STEP_LABEL:Record<string,string>={CONFIRMED:'Confirmed',PREPARING:'In the kitchen',READY:'Ready',DELIVERING:'On the way',COMPLETED:'Completed'};

/**
 * Account: sign-in and order history.
 *
 * Sign-in is phone + one-time code (POST /auth/request-otp → POST /auth/verify),
 * the same flow the app uses. When the API runs with OTP_DEV_MODE=1 it returns
 * the code in the response; the page shows it and says plainly that it is a
 * development shortcut, so nobody mistakes it for how production behaves.
 */

const STEPS={phone:0,code:1} as const;

export function AccountPage(){
  const navigate=useNavigate();
  const [params]=useSearchParams();
  const next=params.get('next')||'/orders';
  const {token,user,ready,available,requestCode,signIn,signInWithTelegram,refreshUser,signOut}=useAuth();
  const cart=useCart();
  const navigateTo=useNavigate();

  const [phone,setPhone]=useState('');
  const [code,setCode]=useState('');
  const [step,setStep]=useState<number>(STEPS.phone);
  const [devCode,setDevCode]=useState<string|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);

  const [orders,setOrders]=useState<ApiOrder[]|null>(null);
  const [live,setLive]=useState(false);

  /** Points move when a reward is redeemed, so the header and panel share it. */
  const [points,setPoints]=useState<number>(0);
  useEffect(()=>{if(user)setPoints(user.points);},[user]);

  /** Rebuild the cart from a past order and go straight to checkout. */
  const reorder=(order:ApiOrder)=>{
    order.items.forEach(item=>cart.add({id:item.menuItemId,name:item.name,priceCents:item.unitPriceCents,category:''},item.quantity));
    navigateTo('/cart');
  };

  // Details form. Same two fields the app edits in `profile_sheets.dart`.
  const [editing,setEditing]=useState(false);
  const [editName,setEditName]=useState('');
  const [editPhone,setEditPhone]=useState('');
  const [notice,setNotice]=useState<string|null>(null);

  useEffect(()=>{
    if(!token){setOrders(null);return;}
    let alive=true;
    getOrders(token)
      .then(({orders})=>{if(alive)setOrders(orders);})
      // A rejected token is not "you have no orders": the API layer has already
      // ended the session, so leave the list unknown and let the gate render.
      .catch((err)=>{if(alive&&!(err instanceof ApiError&&(err.status===401||err.status===403)))setOrders([]);});
    return ()=>{alive=false;};
  },[token]);

  // Status changes pushed by the kitchen or the admin panel land here without a
  // refresh. The payload may be a partial order, so only known fields are merged.
  useEffect(()=>{
    if(!token)return;
    const stop=watchOrderEvents(token,event=>{
      setLive(true);
      setOrders(current=>{
        if(!current)return current;
        const patch=event.order;
        return current.map(order=>order.id===patch.id?{
          ...order,
          ...(patch.status?{status:patch.status}:{}),
          ...(patch.code?{code:patch.code}:{}),
        }:order);
      });
    });
    return stop;
  },[token]);

  if(!ready)return <div className="account"><div className="container"><p className="account__muted">One moment…</p></div></div>;

  const signInWithTg=async()=>{
    setBusy(true);setError(null);
    // Opened synchronously inside the click, otherwise the popup blocker eats it.
    const tab=window.open('','_blank');
    try{
      await signInWithTelegram(webLink=>{
        if(tab)tab.location.href=webLink;
        else window.open(webLink,'_blank');
      });
      if(tab&&!tab.closed)tab.close();
      navigate(next,{replace:true});
    }catch(err){
      setError(err instanceof ApiError&&err.code==='telegram_timeout'
        ?'We did not hear from Telegram. Open the chat, press Start, then try again.'
        :'That sign-in link expired. Try “Continue with Telegram” again.');
    }finally{setBusy(false);}
  };

  if(!token){
    return <div className="account"><div className="container account__gate">
      <span className="eyebrow">YOUR ACCOUNT</span>
      <h1>Sign in.</h1>
      <p>Ordering needs a verified phone number. We send a six-digit code — there is no password to remember.</p>

      {step===STEPS.phone?<form className="account__form" onSubmit={async e=>{
        e.preventDefault();
        setBusy(true);setError(null);
        try{
          const dev=await requestCode(phone.trim());
          setDevCode(dev);
          setStep(STEPS.code);
        }catch(err){
          setError(err instanceof ApiError&&err.code==='too_many_requests'
            ?'Too many codes requested for this number. Try again in a few minutes.'
            :err instanceof ApiError&&err.code==='otp_unavailable'
            ?'Phone sign-in is unavailable right now. Use Telegram, or try later.'
            :'That phone number was not accepted. Use a Cambodian number, e.g. 012 345 678.');
        }finally{setBusy(false);}
      }}>
        <Input label="Phone number" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="012 345 678" autoComplete="tel"/>
        <Button variant="primary" size="lg" type="submit" disabled={busy||!phone.trim()}>{busy?'Sending…':'Send code'}</Button>
      </form>:<form className="account__form" onSubmit={async e=>{
        e.preventDefault();
        setBusy(true);setError(null);
        try{
          await signIn(phone.trim(),code.trim());
          // Straight back to whatever the customer was doing.
          navigate(next,{replace:true});
        }catch(err){
          setError(err instanceof ApiError&&err.code==='too_many_attempts'
            ?'Too many wrong guesses. Request a new code.'
            :'That code is not right. Check the message and try again.');
        }finally{setBusy(false);}
      }}>
        <p className="account__sent">Code sent to <strong>{phone}</strong>.</p>
        {devCode?<p className="account__dev">Development mode: the code is <strong>{devCode}</strong>. In production this arrives by SMS and is never shown here.</p>:null}
        <Input label="Six-digit code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456"/>
        <Button variant="primary" size="lg" type="submit" disabled={busy||code.length!==6}>{busy?'Checking…':'Sign in'}</Button>
        <button type="button" className="account__link" onClick={()=>{setStep(STEPS.phone);setCode('');setDevCode(null);setError(null);}}>Use a different number</button>
      </form>}

      {step===STEPS.phone&&available.telegram?<>
        <p className="account__muted account__or">or</p>
        <Button variant="outline" size="lg" type="button" fullWidth onClick={signInWithTg} disabled={busy}>
          {busy?'Waiting for Telegram…':'Continue with Telegram'}
        </Button>
        <p className="account__muted">No code to retype — Telegram confirms it is you.</p>
      </>:null}

      {error?<p className="account__error" role="alert">{error}</p>:null}
    </div></div>;
  }

  return <div className="account"><div className="container">
    <div className="account__bar">
      <div>
        <span className="eyebrow">YOUR ACCOUNT</span>
        <h1>{user?.name||user?.phone||'Account'}</h1>
        <p className="account__sub">
          {user?.phone
            ?<>{user.phone}<span className="account__dot" aria-hidden="true">·</span></>
            :<span className="account__tag">No phone number yet</span>}
          <span>{points} Sushi Club points</span>
        </p>
      </div>
      <button className="btn btn--ghost btn--sm" onClick={()=>{signOut();navigate('/');}}>Sign out</button>
    </div>

    <section className="account__card" aria-labelledby="details-heading">
      <div className="account__card-head">
        <h2 className="account__h2" id="details-heading">Your details</h2>
        {editing?null:<button className="btn btn--outline btn--sm" onClick={()=>{setEditName(user?.name??'');setEditPhone(user?.phone??'');setEditing(true);setNotice(null);}}>Edit details</button>}
      </div>
      {editing?<form className="account__form" onSubmit={async e=>{
        e.preventDefault();
        if(!token)return;
        setBusy(true);setError(null);setNotice(null);
        try{
          // Only send what was filled in: an untouched field must not be sent as "".
          await updateMe(token,{
            ...(editName.trim()?{name:editName.trim()}:{}),
            ...(editPhone.trim()?{phone:editPhone.trim()}:{}),
          });
          await refreshUser();
          setEditing(false);
          setNotice('Saved.');
        }catch(err){
          setError(err instanceof ApiError&&err.code==='phone_taken'
            ?'That number is already used by another account.'
            :err instanceof ApiError&&err.code==='invalid_phone'
            ?'That is not a Cambodian mobile number, e.g. 012 345 678.'
            :err instanceof ApiError&&err.code==='invalid_name'
            ?'Please enter a name.'
            :'Could not save those details. Try again.');
        }finally{setBusy(false);}
      }}>
        <Input label="Full name" value={editName} onChange={e=>setEditName(e.target.value)} autoComplete="name" placeholder="Your name"/>
        <Input label="Phone" value={editPhone} onChange={e=>setEditPhone(e.target.value)} autoComplete="tel" placeholder="012 345 678"/>
        <div className="account__form-actions">
          <Button variant="primary" size="md" type="submit" disabled={busy}>{busy?'Saving…':'Save'}</Button>
          <button type="button" className="account__link" onClick={()=>{setEditing(false);setError(null);}}>Cancel</button>
        </div>
      </form>:<dl className="account__rows">
        <div className="account__row">
          <dt>Name</dt>
          <dd>{user?.name?.trim()||'Not set'}</dd>
        </div>
        <div className="account__row">
          <dt>Phone</dt>
          <dd>{user?.phone??'Not added'}</dd>
        </div>
        <div className="account__row">
          <dt>Sushi Club</dt>
          <dd>{points} points</dd>
        </div>
      </dl>}
      {notice?<p className="account__sent" role="status">{notice}</p>:null}
    </section>

    {error?<p className="account__error" role="alert">{error}</p>:null}

    <h2 className="account__h2">Your orders{live?<span className="account__live">Live</span>:null}</h2>
    {orders===null?<p className="account__muted">Loading your orders…</p>:null}
    {orders&&!orders.length?<div className="empty-state">
      <h2>No orders yet</h2><p>Order something and it will appear here with its status.</p>
      <button className="btn btn--primary btn--md" onClick={()=>navigate('/menu')}>Explore menu</button>
    </div>:null}
    {orders&&orders.length?<ul className="account__orders">
      {orders.map(order=><li key={order.id} className="account__order">
        <div className="account__order-head">
          <strong>{order.code}</strong>
          <span className={'account__status is-'+order.status.toLowerCase()}>{order.status}</span>
          <strong className="account__total">${(order.totalCents/100).toFixed(2)}</strong>
        </div>
        <p className="account__order-items">{order.items.map(item=>`${item.quantity} × ${item.name}`).join(' · ')}</p>
        <p className="account__order-meta">{order.mode} · {order.store.name} · {new Date(order.createdAt).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</p>
        <div className="account__order-actions">
          <button className="btn btn--outline btn--sm" onClick={()=>reorder(order)}>Reorder</button>
        </div>
        <ol className="account__steps" aria-label={`Progress of ${order.code}`}>
          {(FLOWS[order.mode]??FLOWS.PICKUP).map(step=>{
            const flow=FLOWS[order.mode]??FLOWS.PICKUP;
            const at=flow.indexOf(order.status);
            const index=flow.indexOf(step);
            const state=order.status==='CANCELLED'?'todo':index<at?'done':index===at?'now':'todo';
            return <li key={step} className={'account__step is-'+state}>
              <span aria-hidden="true"/>{STEP_LABEL[step]??step}
            </li>;
          })}
        </ol>
      </li>)}
    </ul>:null}

    {token?<RewardsPanel token={token} points={points} onPoints={setPoints}/>:null}
    {token?<WalletPanel token={token}/>:null}

    {/* Kept apart from "Edit details": it was previously a red link sitting
        beside that button, which read as a layout bug and made a destructive
        action too easy to hit. */}
    <section className="account__danger" aria-labelledby="danger-heading">
      <h2 className="account__h2" id="danger-heading">Close your account</h2>
      <p className="account__muted">
        Deleting closes your points and balance and unlinks your phone and Telegram.
        Past orders stay on file for our records. This cannot be undone.
      </p>
      <button className="btn btn--outline btn--sm account__danger-btn" onClick={async()=>{
        if(!token)return;
        if(!window.confirm('Delete your account? Your points and balance are closed and your phone and Telegram are unlinked. Past orders stay on file. This cannot be undone.'))return;
        setBusy(true);setError(null);
        try{
          await deleteMe(token);
          signOut();
          navigate('/',{replace:true});
        }catch{
          setError('Could not delete the account. Try again, or contact us on Telegram.');
        }finally{setBusy(false);}
      }}>Delete my account</button>
    </section>
  </div></div>;
}
