import {useEffect,useState} from 'react';
import {useNavigate,useSearchParams} from 'react-router-dom';
import {getOrders,watchOrderEvents,updateMe,deleteMe,cancelOrder,ApiError,type ApiOrder} from '../lib/api';
import {useAuth} from '../lib/auth';
import {useCart} from '../lib/cart';
import {RewardsPanel,WalletPanel} from '../components/account/PortalPanels';
import {Input} from '../components/ui/Input';
import {useI18n} from '../lib/i18n';
import {fill,formatDateTime,type StringKey} from '../lib/strings';
import { Button } from '../components/ui/Button';
import './AccountPage.css';

/** Pickup and delivery have different steps, matching backend/src/flow.ts. */
const FLOWS:Record<string,string[]>={PICKUP:['CONFIRMED','PREPARING','READY','COMPLETED'],DELIVERY:['CONFIRMED','PREPARING','READY','DELIVERING','COMPLETED']};
/** The same five steps, as dictionary keys, so the labels translate. */
const STATUS_KEYS:Record<string,StringKey>={
  CONFIRMED:'statusConfirmed',PREPARING:'statusPreparing',READY:'statusReady',
  DELIVERING:'statusDelivering',COMPLETED:'statusCompleted',CANCELLED:'statusCancelled',
};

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
  const {t,lang}=useI18n();
  /** Order status and progress-step label, translated when a key exists. */
  const statusText=(status:string)=>STATUS_KEYS[status]?t(STATUS_KEYS[status]):status;
  const navigate=useNavigate();
  const [params]=useSearchParams();
  const next=params.get('next')||'/orders';
  const {token,user,ready,available,methodsReady,requestCode,signIn,signInWithTelegram,refreshUser,signOut}=useAuth();
  const cart=useCart();
  const navigateTo=useNavigate();

  const [phone,setPhone]=useState('');
  const [code,setCode]=useState('');
  const [step,setStep]=useState<number>(STEPS.phone);
  const [devCode,setDevCode]=useState<string|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  // The Telegram deep link, kept so a blocked pop-up still has a tap target.
  const [tgLink,setTgLink]=useState('');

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

  /**
   * Cancelling from the website. Only shown while the order is CONFIRMED — the
   * server refuses anything later with `too_late_to_cancel`, so the button is
   * never offered for an order the kitchen has picked up.
   */
  const cancel=(order:ApiOrder)=>{
    if(!token)return;
    if(!window.confirm(t('confirmCancelOrder')))return;
    setError(null);setNotice(null);
    cancelOrder(token,order.id)
      .then(({order:updated})=>{
        setOrders(current=>current?.map(o=>o.id===updated.id?updated:o)??current);
        setNotice(fill(t('cancelledNotice'),{code:updated.code}));
        // Points were taken back server-side; the cancel response carries no
        // balance, so re-read the account rather than guessing.
        refreshUser().catch(()=>{});
      })
      .catch(err=>{
        setError(err instanceof ApiError&&err.code==='too_late_to_cancel'
          ?t('cancelTooLate')
          :t('errUnreachable'));
      });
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
    setBusy(true);setError(null);setTgLink('');
    // Opened synchronously inside the click, otherwise the popup blocker eats it.
    const tab=window.open('','_blank');
    try{
      await signInWithTelegram(webLink=>{
        // iOS Safari blocks pop-ups by default and in-app browsers (Facebook,
        // Instagram, Telegram's own webview) block them outright, so the link is
        // kept on screen: tapping it signs in on the phone and the poll below
        // still lands the session in this browser.
        setTgLink(webLink);
        if(tab)tab.location.href=webLink;
        else window.open(webLink,'_blank');
      });
      if(tab&&!tab.closed)tab.close();
      navigate(next,{replace:true});
    }catch(err){
      setError(err instanceof ApiError&&err.code==='telegram_timeout'
        ?t('errTelegramTimeout')
        :t('errTelegramExpired'));
    }finally{setBusy(false);}
  };

  if(!token){
    return <div className="account"><div className="container account__gate">
      <span className="eyebrow">{t('accountEyebrow')}</span>
      <h1>{t('signInTitle')}</h1>
      <p>{available.phone&&!available.reviewOnly?t('signInIntro'):t('signInIntroTelegram')}</p>

      {/* The phone form is only rendered when the API can actually send a code to
          everybody. While the only working number is the Play reviewer's, the
          public site stays Telegram-only instead of offering a dead field. */}
      {!methodsReady
        ? <p className="account__muted">{t('loadingMoment')}</p>
        : <>
      {available.phone&&!available.reviewOnly?(step===STEPS.phone?<form className="account__form" onSubmit={async e=>{
        e.preventDefault();
        setBusy(true);setError(null);
        try{
          const dev=await requestCode(phone.trim());
          setDevCode(dev);
          setStep(STEPS.code);
        }catch(err){
          setError(err instanceof ApiError&&err.code==='too_many_requests'
            ?t('errTooManyCodes')
            :err instanceof ApiError&&err.code==='otp_unavailable'
            ?t('errOtpUnavailable')
            :t('errBadPhone'));
        }finally{setBusy(false);}
      }}>
        <Input label={t('phoneNumber')} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="012 345 678" autoComplete="tel"/>
        <Button variant="primary" size="lg" type="submit" disabled={busy||!phone.trim()}>{busy?t('sending'):t('sendCode')}</Button>
      </form>:<form className="account__form" onSubmit={async e=>{
        e.preventDefault();
        setBusy(true);setError(null);
        try{
          await signIn(phone.trim(),code.trim());
          // Straight back to whatever the customer was doing.
          navigate(next,{replace:true});
        }catch(err){
          setError(err instanceof ApiError&&err.code==='too_many_attempts'
            ?t('errTooManyAttempts')
            :t('errBadCode'));
        }finally{setBusy(false);}
      }}>
        <p className="account__sent">{fill(t('codeSentTo'),{phone})}</p>
        {devCode?<p className="account__dev">{fill(t('devCodeNote'),{code:devCode})}</p>:null}
        <Input label={t('sixDigitCode')} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456"/>
        <Button variant="primary" size="lg" type="submit" disabled={busy||code.length!==6}>{busy?t('checking'):t('signIn')}</Button>
        <button type="button" className="account__link" onClick={()=>{setStep(STEPS.phone);setCode('');setDevCode(null);setError(null);}}>{t('useDifferentNumber')}</button>
      </form>):null}

      {available.telegram?<>
        {available.phone&&!available.reviewOnly?<p className="account__muted account__or">{t('or')}</p>:null}
        <Button variant="outline" size="lg" type="button" fullWidth onClick={signInWithTg} disabled={busy}>
          {busy?t('waitingForTelegram'):t('continueWithTelegram')}
        </Button>
        {busy&&tgLink?<p className="account__muted">
          <a href={tgLink} target="_blank" rel="noreferrer" className="account__link">{t('openTelegramLink')}</a>
        </p>:null}
        <p className="account__muted">{t('telegramNoCode')}</p>
      </>:null}

      {!available.phone&&!available.telegram
        ? <p className="account__error" role="alert">{t('errOtpUnavailable')}</p>
        : null}
      {error?<p className="account__error" role="alert">{error}</p>:null}
      </>}
    </div></div>;
  }

  return <div className="account"><div className="container">
    <div className="account__bar">
      <div>
        <span className="eyebrow">{t('accountEyebrow')}</span>
        <h1>{user?.name||user?.phone||t('accountFallback')}</h1>
        <p className="account__sub">
          {user?.phone
            ?<>{user.phone}<span className="account__dot" aria-hidden="true">·</span></>
            :<span className="account__tag">{t('noPhoneYet')}</span>}
          <span>{fill(t('pointsCount'),{points})}</span>
        </p>
      </div>
      <button className="btn btn--ghost btn--sm" onClick={()=>{signOut();navigate('/');}}>{t('signOut')}</button>
    </div>

    <section className="account__card" aria-labelledby="details-heading">
      <div className="account__card-head">
        <h2 className="account__h2" id="details-heading">{t('yourDetails')}</h2>
        {editing?null:<button className="btn btn--outline btn--sm" onClick={()=>{setEditName(user?.name??'');setEditPhone(user?.phone??'');setEditing(true);setNotice(null);}}>{t('editDetails')}</button>}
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
          setNotice(t('saved'));
        }catch(err){
          setError(err instanceof ApiError&&err.code==='phone_taken'
            ?t('errPhoneTaken')
            :err instanceof ApiError&&err.code==='invalid_phone'
            ?t('errInvalidPhone')
            :err instanceof ApiError&&err.code==='invalid_name'
            ?t('errInvalidName')
            :t('errSaveDetails'));
        }finally{setBusy(false);}
      }}>
        <Input label={t('fullName')} value={editName} onChange={e=>setEditName(e.target.value)} autoComplete="name" placeholder="012 345 678"/>
        <Input label={t('phone')} value={editPhone} onChange={e=>setEditPhone(e.target.value)} autoComplete="tel" placeholder="012 345 678"/>
        <div className="account__form-actions">
          <Button variant="primary" size="md" type="submit" disabled={busy}>{busy?t('saving'):t('save')}</Button>
          <button type="button" className="account__link" onClick={()=>{setEditing(false);setError(null);}}>{t('cancel')}</button>
        </div>
      </form>:<dl className="account__rows">
        <div className="account__row">
          <dt>{t('name')}</dt>
          <dd>{user?.name?.trim()||t('notSet')}</dd>
        </div>
        <div className="account__row">
          <dt>{t('phone')}</dt>
          <dd>{user?.phone??t('notAdded')}</dd>
        </div>
        <div className="account__row">
          <dt>{t('sushiClub')}</dt>
          <dd>{fill(t('pointsCount'),{points})}</dd>
        </div>
      </dl>}
      {notice?<p className="account__sent" role="status">{notice}</p>:null}
    </section>

    {error?<p className="account__error" role="alert">{error}</p>:null}

    <h2 className="account__h2">{t('yourOrders')}{live?<span className="account__live">{t('live')}</span>:null}</h2>
    {orders===null?<p className="account__muted">{t('loadingOrders')}</p>:null}
    {orders&&!orders.length?<div className="empty-state">
      <h2>{t('noOrdersTitle')}</h2><p>{t('noOrdersBody')}</p>
      <button className="btn btn--primary btn--md" onClick={()=>navigate('/menu')}>{t('exploreMenu')}</button>
    </div>:null}
    {orders&&orders.length?<ul className="account__orders">
      {orders.map(order=><li key={order.id} className="account__order">
        <div className="account__order-head">
          <strong className="account__order-code">{order.code}</strong>
          <span className={'account__status is-'+order.status.toLowerCase()}>{statusText(order.status)}</span>
          <strong className="account__total">${(order.totalCents/100).toFixed(2)}</strong>
        </div>
        <p className="account__order-items">{order.items.map(item=>`${item.quantity} × ${item.name}`).join(' · ')}</p>
        <p className="account__order-meta">{order.mode==='DELIVERY'?t('delivery'):t('pickup')} · {order.store.name} · {formatDateTime(order.createdAt,lang)}</p>
        <div className="account__order-actions">
          <button className="btn btn--outline btn--sm" onClick={()=>reorder(order)}>{t('reorder')}</button>
          {order.status==='CONFIRMED'?<button className="btn btn--ghost btn--sm" onClick={()=>cancel(order)}>{t('cancelOrder')}</button>:null}
        </div>
        <ol className="account__steps" aria-label={fill(t('progressOf'),{code:order.code})}>
          {(FLOWS[order.mode]??FLOWS.PICKUP).map(step=>{
            const flow=FLOWS[order.mode]??FLOWS.PICKUP;
            const at=flow.indexOf(order.status);
            const index=flow.indexOf(step);
            const state=order.status==='CANCELLED'?'todo':index<at?'done':index===at?'now':'todo';
            return <li key={step} className={'account__step is-'+state}>
              <span aria-hidden="true"/>{statusText(step)}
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
      <h2 className="account__h2" id="danger-heading">{t('closeAccount')}</h2>
      <p className="account__muted">
        {t('closeAccountBody')}
      </p>
      <button className="btn btn--outline btn--sm account__danger-btn" onClick={async()=>{
        if(!token)return;
        if(!window.confirm(t('confirmDeleteAccount')))return;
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
