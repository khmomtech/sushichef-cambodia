/**
 * The two halves of the customer portal the website was missing: the wallet and
 * Sushi Club. Both endpoints already exist for the Flutter app — the site simply
 * never called them, so a customer on the web could see points but not spend
 * them, and had no balance or transaction history at all.
 */
import {useEffect,useState} from 'react';
import {ApiError,getRewards,getWallet,redeemReward,type ApiRedemption,type ApiReward,type WalletTxn} from '../../lib/api';
import {useI18n} from '../../lib/i18n';
import {fill,formatDateTime,type Lang} from '../../lib/strings';
import './PortalPanels.css';
import './WalletPanels.css';

const money=(cents:number)=>`${cents<0?'−':''}$${(Math.abs(cents)/100).toFixed(2)}`;

function when(iso:string,lang:Lang){
  return formatDateTime(iso,lang);
}

/** A failed fetch is shown as a sentence, never as the raw error. */
function failure(error:unknown,t:ReturnType<typeof useI18n>['t']){
  return error instanceof ApiError&&error.code==='network_error'
    ?t('errUnreachable')
    :t('errGenericLoad');
}

export function WalletPanel({token,onBalance}:{token:string;onBalance?:(cents:number)=>void}){
  const {t,lang}=useI18n();
  const [state,setState]=useState<{balanceCents:number;transactions:WalletTxn[]}|null>(null);
  const [error,setError]=useState<string|null>(null);

  useEffect(()=>{
    let alive=true;
    getWallet(token)
      .then(data=>{
        if(!alive)return;
        setState({balanceCents:data.balanceCents,transactions:data.transactions});
        onBalance?.(data.balanceCents);
      })
      .catch(err=>{if(alive)setError(failure(err,t));});
    return ()=>{alive=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[token]);

  return <section className="account__card" aria-labelledby="wallet-heading">
    <div className="account__card-head">
      <h2 className="account__h2" id="wallet-heading">{t('wallet')}</h2>
      {state?<strong className="account__wallet-total">{money(state.balanceCents)}</strong>:null}
    </div>

    {error?<p className="account__error" role="alert">{error}</p>:null}
    {!state&&!error?<p className="account__muted">{t('loadingWallet')}</p>:null}

    {state&&!state.transactions.length?<p className="account__muted">
      {t('walletEmpty')}
    </p>:null}

    {state&&state.transactions.length?<ul className="account__txns">
      {state.transactions.slice(0,12).map(txn=><li key={txn.id} className="account__txn">
        <div>
          <span className="account__txn-note">{txn.note}</span>
          <span className="account__txn-date">{when(txn.createdAt,lang)}</span>
        </div>
        <strong className={txn.amountCents<0?'is-out':'is-in'}>{money(txn.amountCents)}</strong>
      </li>)}
    </ul>:null}
  </section>;
}

export function RewardsPanel({token,points,onPoints}:{token:string;points:number;onPoints:(points:number)=>void}){
  const {t,lang}=useI18n();
  const [rewards,setRewards]=useState<ApiReward[]|null>(null);
  const [redemptions,setRedemptions]=useState<ApiRedemption[]>([]);
  const [busyId,setBusyId]=useState<string|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [notice,setNotice]=useState<string|null>(null);

  useEffect(()=>{
    let alive=true;
    getRewards(token)
      .then(data=>{
        if(!alive)return;
        setRewards(data.rewards);
        setRedemptions(data.redemptions);
        onPoints(data.points);
      })
      .catch(err=>{if(alive)setError(failure(err,t));});
    return ()=>{alive=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[token]);

  const redeem=async(reward:ApiReward)=>{
    setBusyId(reward.id);setError(null);setNotice(null);
    try{
      const result=await redeemReward(token,reward.id);
      onPoints(result.user.points);
      setRedemptions(current=>[result.redemption,...current]);
      setRewards(current=>current?.map(r=>({...r,affordable:result.user.points>=r.pointsCost}))??null);
      setNotice(fill(t('redeemedNotice'),{title:reward.title,code:result.redemption.code}));
    }catch(err){
      setError(err instanceof ApiError&&err.code==='insufficient_points'
        ?t('errNotEnoughPoints')
        :failure(err,t));
    }finally{setBusyId(null);}
  };

  return <section className="account__card" aria-labelledby="rewards-heading">
    <div className="account__card-head">
      <h2 className="account__h2" id="rewards-heading">{t('sushiClub')}</h2>
      <strong className="account__wallet-total">{fill(t('pointsShort'),{points})}</strong>
    </div>

    {error?<p className="account__error" role="alert">{error}</p>:null}
    {notice?<p className="account__sent" role="status">{notice}</p>:null}

    {!rewards&&!error?<p className="account__muted">{t('loadingRewards')}</p>:null}

    {rewards?<ul className="account__rewards">
      {rewards.map(reward=><li key={reward.id} className="account__reward">
        <div>
          <span className="account__reward-title">{reward.title}</span>
          {reward.description?<span className="account__reward-desc">{reward.description}</span>:null}
        </div>
        <span className="account__reward-cost">{fill(t('pointsShort'),{points:reward.pointsCost})}</span>
        <button
          className="btn btn--outline btn--sm"
          disabled={!reward.affordable||busyId!==null}
          onClick={()=>redeem(reward)}
        >{busyId===reward.id?t('redeeming'):t('redeem')}</button>
        {reward.affordable?null
          :<p className="account__reward-need">{fill(t('needMorePoints'),{points:reward.pointsCost-points})}</p>}
      </li>)}
    </ul>:null}

    {redemptions.length?<div className="account__codes">
      <h3 className="account__sub-head">{t('yourCodes')}</h3>
      <ul>
        {redemptions.slice(0,5).map(code=><li key={code.id}>
          <strong>{code.code}</strong>
          <span>{code.title} · {fill(t('pointsShort'),{points:code.pointsCost})} · {when(code.createdAt,lang)}</span>
        </li>)}
      </ul>
    </div>:null}
  </section>;
}
