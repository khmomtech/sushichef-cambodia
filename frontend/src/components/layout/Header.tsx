import {useEffect,useRef,useState} from 'react';
import {Link,NavLink} from 'react-router-dom';
import {BrandLogo} from '../branding/BrandLogo';
import {BrandIcon} from '../branding/BrandIcon';
import {PageArtMotif} from '../branding/Motifs';
import {Modal} from '../ui/Modal';
import {useCart} from '../../lib/cart';
import {artFor,usePageArt} from '../../lib/pageArt';
import {useArtHidden} from '../../lib/artPref';

export function Header(){
 const [open,setOpen]=useState(false);const [language,setLanguage]=useState(false);
 // The badge is the only feedback a customer gets that "Add to cart" worked
 // after the sheet closes, so it reads the shared cart rather than local state.
 const {count}=useCart();
 const headerRef=useRef<HTMLElement|null>(null);
 // A decoration with placement `logo` sits beside the wordmark, where there is
 // room for it and where it reads as part of the brand rather than as clutter
 // over the content.
 // Both hooks run unconditionally: calling usePageArt() only when the switch is
 // on is a Rules-of-Hooks violation and React aborts the whole Header.
 const art=usePageArt();
 const artOff=useArtHidden();
 const logoArt=artOff?null:artFor(art,'logo');

 // The hero sizes itself to the fold and has to subtract the header, which is
 // 91px on desktop and 77px on a phone. Rather than hardcode either, publish the
 // measured height as --site-header-h and keep it current on resize.
 useEffect(()=>{
  const element=headerRef.current;
  if(!element)return;
  const apply=()=>document.documentElement.style.setProperty('--site-header-h',`${Math.round(element.getBoundingClientRect().height)}px`);
  apply();
  const observer=new ResizeObserver(apply);
  observer.observe(element);
  return ()=>observer.disconnect();
 },[]);

 return <><a className="skip-link" href="#main-content">Skip to content</a><header className="header" ref={headerRef}><div className="container header__inner"><Link to="/" className="header__logo" onClick={()=>setOpen(false)} aria-label="Sushi Chef Cambodia home"><BrandLogo/>{logoArt?<span className={'header__art header__art--'+logoArt.intensity}><PageArtMotif motif={logoArt.motif} size={30} tight/></span>:null}</Link><nav id="main-nav" aria-label="Main navigation" className={'header__nav '+(open?'header__nav--open':'')}>{[['/','Home'],['/menu','Menu'],['/about','Our story'],['/contact','Contact'],['/account','My account']].map(([path,label])=><NavLink key={path} to={path} end={path==='/'} className="header__link" onClick={()=>setOpen(false)}>{label}</NavLink>)}</nav><div className="header__actions"><button className="language-button" onClick={()=>setLanguage(true)} aria-label="Language options"><BrandIcon name="language" size={20}/>EN</button><Link to="/cart" className="header-cart" aria-label={count?`Cart, ${count} item${count===1?'':'s'}`:'Cart, empty'}><BrandIcon name="cart" size={22}/><span>Cart</span>{count?<em className="header-cart__count" aria-hidden="true">{count}</em>:null}</Link><button className="header__menu-btn" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="main-nav" onClick={()=>setOpen(!open)}><span aria-hidden="true">{open?'×':'☰'}</span></button></div></div></header>{language&&<Modal title="Language" onClose={()=>setLanguage(false)}><p>English is available. Khmer typography is included; full Khmer translations are awaiting review.</p><p lang="km" className="khmer-sample">សួស្តី</p><button className="btn btn--primary btn--md" onClick={()=>setLanguage(false)}>Continue in English</button></Modal>}</>;
}
