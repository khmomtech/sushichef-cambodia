import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {Modal} from '../components/ui/Modal';
import {Drawer} from '../components/ui/Drawer';
import {Dropzone} from '../components/ui/Dropzone';
import {ImageCropper} from '../components/ui/ImageCropper';
import {BrandLogo} from '../components/branding/BrandLogo';
import {
  adminSession,adminSummary,adminCategories,adminCreateCategory,adminUpdateCategory,adminDeleteCategory,
  adminItems,adminCreateItem,adminUpdateItem,adminDeleteItem,
  adminStores,adminCreateStore,adminUpdateStore,adminDeleteStore,
  adminOrders,adminSetOrderStatus,
  adminPageArt,adminCreateArt,adminUpdateArt,adminDeleteArt,
  adminLogin,adminMe,adminStaffList,adminCreateStaff,adminUpdateStaff,
  adminResetLink,getPasswordReset,submitPasswordReset,
  adminChangePassword,
  adminCustomers,adminCustomer,
  adminHeroSlides,adminCreateHeroSlide,adminUpdateHeroSlide,adminDeleteHeroSlide,adminReorderHeroSlides,
  adminAudit,
  mediaUrl,
  ApiError,
  API_BASE,
  adminUpload,fileToBase64,
  type AdminCategory,type AdminItem,type AdminOrder,type AdminArt,type StoreRow,
  type AdminStaff,type AdminRole,type StaffInput,type AdminCustomer,type AdminCustomerDetail,
  type ApiHeroSlide,type HeroSlideInput,type AuditEntry,
} from '../lib/api';
import {PageArtMotif} from '../components/branding/Motifs';
import {prepareImage} from '../lib/image';
import './AdminPage.css';

/**
 * Admin panel.
 *
 * Every number and every row here is read from the API, and every button calls a
 * real endpoint — there is no local sample state, because a management screen
 * that edits nothing is worse than no screen.
 *
 * The credential is held in sessionStorage: it survives a refresh of this tab,
 * and is gone when the tab closes, so it is not sitting in localStorage
 * indefinitely. Two kinds reach the API: a staff JWT (phone + password) and the
 * shared ADMIN_TOKEN, which stays as the break-glass OWNER credential used to
 * create the first account.
 */

const TOKEN_KEY='sushichef.admin.token';
const STAFF_KEY='sushichef.admin.staff';

/**
 * Back-office chrome.
 *
 * The panel used to render inside the customer page — identical header, cart,
 * footer and seasonal art. A staff tool is a different product, so it now owns
 * its bar: the same brand mark (so nobody wonders which site they are on), a way
 * back to the storefront, and Lock. The storefront link is on the sign-in screen
 * too — with the customer header gone, that would otherwise be a dead end.
 */
function AdminTopBar({onLock,me,onPassword}:{onLock?:()=>void;me?:AdminStaff|null;onPassword?:()=>void}){
  return <header className="admin__top">
    <div className="container admin__top-inner">
      <Link to="/" className="admin__brand" aria-label="Sushi Chef Cambodia storefront">
        <BrandLogo/>
        <span className="admin__badge">Back office</span>
      </Link>
      <div className="admin__top-actions">
        {me?<span className="admin__who">
          <strong>{me.name}</strong>
          <span className="admin__muted">{me.role.toLowerCase()}{me.stores.length?` · ${(me.storeNames?.length?me.storeNames:me.stores).join(', ')}`:''}</span>
        </span>:null}
        <Link to="/" className="admin__top-link">View storefront ↗</Link>
        {me&&!me.viaToken&&onPassword?<button className="admin__top-link admin__top-button" onClick={onPassword}>Password</button>:null}
        {onLock?<button className="btn btn--outline btn--sm" onClick={onLock}>Lock</button>:null}
      </div>
    </div>
  </header>;
}

const money=(cents:number)=>'$'+(cents/100).toFixed(2);

/**
 * Pick a photo, store it on the API, put the returned path in the form.
 *
 * The bytes are checked server-side (PNG/JPEG/WebP by signature, 4 MB cap), so
 * this only has to hand over the file and report what came back.
 */
function ImageUpload({token,label,aspect,frameLabel,onUploaded,onError}:{token:string;label:string;aspect:number;frameLabel:string;onUploaded:(url:string)=>void;onError:(m:string|null)=>void}){
  const [busy,setBusy]=useState(false);
  // The picked file waits here while the cropper shows what will be stored.
  const [pending,setPending]=useState<File|null>(null);
  const upload=async(file:File)=>{
    setBusy(true);onError(null);
    try{
      // The crop already produced a small WebP; prepareImage keeps the caps in
      // one place and passes an already-small file through untouched.
      const image=await prepareImage(file);
      const base64=await fileToBase64(image.blob);
      const result=await adminUpload(token,{name:image.name,type:image.type,base64});
      onUploaded(result.url);
      setPending(null);
    }catch(error){onError(error instanceof Error?error.message:errorText(error));}
    finally{setBusy(false);}
  };
  if(pending)return <ImageCropper
    className="admin__wide"
    file={pending}
    aspect={aspect}
    frameLabel={frameLabel}
    busy={busy}
    onCancel={()=>setPending(null)}
    onCropped={file=>{void upload(file);}}
    onError={message=>onError(message)}
  />;
  return <Dropzone
    className="admin__wide"
    label={label}
    busy={busy}
    busyLabel="Resizing and uploading…"
    hint="PNG, JPEG or WebP — you can frame it before it uploads"
    onFile={setPending}
    onError={onError}
  />;
}

function errorText(e:unknown):string{
  if(e instanceof ApiError){
    switch(e.code){
      case 'admin_disabled': return 'The admin API is disabled. Set ADMIN_TOKEN (16+ characters) in backend/.env and restart the server.';
      case 'unauthorized': return 'That sign-in was rejected.';
      case 'invalid_credentials': return 'Wrong phone number or password.';
      case 'too_many_attempts': return 'Too many attempts. Wait 15 minutes, or ask an owner to reset the password.';
      case 'forbidden': return 'Your role does not allow that action.';
      case 'forbidden_store': return 'That record belongs to another branch.';
      case 'secondary_link_incomplete': return 'Give both the secondary button text and its link, or neither.';
      case 'last_slide': return 'The last slide cannot be deleted — switch it off instead.';
      case 'phone_taken': return 'That phone number already has an account.';
      case 'stores_required': return 'Pick at least one branch for a staff account.';
      case 'owner_all_branches': return 'An owner sees every branch — remove the branch selection.';
      case 'unknown_store': return 'One of those branches no longer exists.';
      case 'password_required': return 'A password is required for a new account.';
      case 'cannot_disable_self': return 'You cannot disable your own account.';
      case 'cannot_demote_self': return 'You cannot demote your own account.';
      case 'not_found': return 'That record no longer exists.';
      case 'password_unchanged': return 'That is the current password — pick a different one.';
      case 'not_a_person': return 'The shared admin token has no password to change.';
      case 'invalid_reset': return 'That reset link is invalid, already used, or expired. Ask for a new one.';
      case 'reset_used': return 'That reset link has already been used. Ask for a new one.';
      case 'account_disabled': return 'That account is disabled — re-enable it before resetting the password.';
      case 'slug_taken': return 'Another category already uses that slug.';
      case 'category_not_empty': return 'That category still has dishes. Move or delete them first.';
      case 'item_in_orders': return 'This dish appears on past orders, so it is hidden rather than deleted — use the Available toggle.';
      case 'store_has_orders': return 'That branch has orders against it and cannot be deleted.';
      case 'code_taken': return 'Another branch already prints that order code. Pick a different one.';
      case 'telegram_chat_not_found':
        return 'Telegram cannot find that chat id. Send /whoami in the branch group and copy the number exactly.';
      case 'telegram_bot_missing':
        return 'The bot is not in that group, so orders would never arrive. Add @sushichef_ops_bot to the group first.';
      case 'too_late_to_cancel': return 'This order is already in the kitchen and can no longer be cancelled.';
      case 'invalid_status_for_mode': return 'That status does not belong to this order type (pickup vs delivery).';
      case 'network_error': return e.message;
      default: return e.code.replace(/_/g,' ');
    }
  }
  return 'Something went wrong.';
}

type Tab='orders'|'customers'|'items'|'categories'|'branches'|'art'|'slider'|'staff'|'activity';

/** Which sections a role may open. The server enforces the same split. */
const TABS:[Tab,string,AdminRole][]=[
  ['orders','Orders','STAFF'],
  ['customers','Customers','STAFF'],
  ['items','Items','MANAGER'],
  ['categories','Categories','MANAGER'],
  ['branches','Branches','MANAGER'],
  ['art','Art','MANAGER'],
  ['slider','Slider','MANAGER'],
  ['activity','Activity','MANAGER'],
  ['staff','Staff','OWNER'],
];
const RANK:Record<AdminRole,number>={STAFF:1,MANAGER:2,OWNER:3};
/** Tabs whose changes apply to every branch — `requireGlobalManager` on the API. */
const SITE_WIDE=new Set<Tab>(['items','categories','branches','art','slider']);
const storedStaff=():AdminStaff|null=>{
  try{const raw=sessionStorage.getItem(STAFF_KEY);return raw?JSON.parse(raw) as AdminStaff:null;}catch{return null;}
};
const remember=(token:string,staff:AdminStaff)=>{
  sessionStorage.setItem(TOKEN_KEY,token);
  sessionStorage.setItem(STAFF_KEY,JSON.stringify(staff));
};

export function AdminPage(){
  const [token,setToken]=useState(()=>sessionStorage.getItem(TOKEN_KEY)??'');
  const [me,setMe]=useState<AdminStaff|null>(storedStaff);
  const [draftToken,setDraftToken]=useState('');
  const [phone,setPhone]=useState('');
  const [password,setPassword]=useState('');
  const [useToken,setUseToken]=useState(false);
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [authed,setAuthed]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [tab,setTab]=useState<Tab>('orders');
  // Bumped by Retry. Every panel loads in a useEffect keyed on its props, so
  // changing this key remounts the active panel and re-runs that load — which is
  // what a refused connection during an API restart (`tsx watch` rebinds the port)
  // needs. Cheaper and less invasive than threading a refetch through five panels.
  const [reloadKey,setReloadKey]=useState(0);
  // The gate asks the API whether the token is good. If that question cannot be
  // asked (refused connection, i.e. `tsx watch` rebinding the port) the answer is
  // "unknown", not "signed out" — see the gate warning below.
  const [probeKey,setProbeKey]=useState(0);
  const [unreachable,setUnreachable]=useState(false);
  // Change-your-own-password. Owner resets live in the Staff tab; this is for
  // the person themselves, and requires the current password so a stolen token
  // cannot lock the real owner out.
  const [passwordOpen,setPasswordOpen]=useState(false);
  const [pwDraft,setPwDraft]=useState({current:'',next:'',confirm:''});
  const [pwBusy,setPwBusy]=useState(false);
  // A reset link arrives as /admin?reset=<token>. The token is the credential, so
  // this screen replaces sign-in until the password is set.
  const resetToken=new URLSearchParams(window.location.search).get('reset');
  const [resetInfo,setResetInfo]=useState<{name:string}|null>(null);
  const [resetError,setResetError]=useState<string|null>(null);
  const [resetDraft,setResetDraft]=useState({next:'',confirm:''});
  const [resetBusy,setResetBusy]=useState(false);
  const [resetDone,setResetDone]=useState(false);

  // The stored credential says whether the surface is on. When it is valid, the
  // identity behind it is refreshed too — a role or branch change takes effect on
  // the next page load, and a disabled account stops working immediately because
  // every request re-checks it server-side.
  useEffect(()=>{
    let alive=true;
    adminSession(token||undefined)
      .then(s=>{
        if(!alive)return;
        setEnabled(s.enabled);setUnreachable(false);setAuthed(s.authenticated);
        if(!s.authenticated&&token)setNotice('That sign-in is no longer valid.');
      })
      .catch(e=>{
        if(!alive)return;
        // A stored token must not be thrown away because the server blinked: the
        // gate would look like "you are signed out" and stays that way until a
        // full page reload, since this effect only re-runs on token change.
        setEnabled(null);
        setUnreachable(e instanceof ApiError&&e.status===0);
      });
    return ()=>{alive=false;};
  },[token,probeKey]);

  useEffect(()=>{
    if(!resetToken)return;
    let alive=true;
    getPasswordReset(resetToken)
      .then(info=>{if(alive)setResetInfo(info);})
      .catch(e=>{if(alive)setResetError(errorText(e));});
    return ()=>{alive=false;};
  },[resetToken]);

  const saveReset=async()=>{
    if(!resetToken)return;
    setResetError(null);
    if(resetDraft.next!==resetDraft.confirm){setResetError('The two passwords do not match.');return;}
    setResetBusy(true);
    try{
      await submitPasswordReset(resetToken,resetDraft.next);
      // Drop the token from the URL: it is spent, and it should not sit in the
      // address bar or the history entry.
      window.history.replaceState({},'','/admin');
      setResetDone(true);
      setNotice('Password set. Sign in with the new one.');
    }catch(e){setResetError(errorText(e));}
    finally{setResetBusy(false);}
  };

  useEffect(()=>{
    if(!authed||!token)return;
    let alive=true;
    adminMe(token)
      .then(r=>{if(alive){setMe(r.staff);sessionStorage.setItem(STAFF_KEY,JSON.stringify(r.staff));}})
      .catch(()=>{});
    return ()=>{alive=false;};
  },[authed,token]);

  const signIn=async()=>{
    setNotice(null);
    if(!phone.trim()||!password)return;
    try{
      const result=await adminLogin(phone.trim(),password);
      remember(result.token,result.staff);
      setMe(result.staff);setToken(result.token);setPassword('');
    }catch(e){setNotice(errorText(e));}
  };

  const unlock=()=>{
    const value=draftToken.trim();
    if(!value)return;
    // The shared token is an OWNER credential; the real identity is filled in by
    // the /admin/me refresh once the session validates.
    remember(value,{id:'env-token',name:'ADMIN_TOKEN',phone:'',role:'OWNER',stores:[],active:true,lastLoginAt:null,createdAt:'',viaToken:true});
    setNotice(null);
    setToken(value);
    setDraftToken('');
  };

  const lock=()=>{
    sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(STAFF_KEY);
    setToken('');setMe(null);setAuthed(false);setPassword('');
  };

  const savePassword=async()=>{
    setNotice(null);
    if(pwDraft.next!==pwDraft.confirm){setNotice('The two new passwords do not match.');return;}
    setPwBusy(true);
    try{
      const result=await adminChangePassword(token,pwDraft.current,pwDraft.next);
      // The server killed every older token, including the one in this tab.
      sessionStorage.setItem(TOKEN_KEY,result.token);
      setToken(result.token);
      setPasswordOpen(false);setPwDraft({current:'',next:'',confirm:''});
      setNotice('Password changed. Other devices are signed out.');
    }catch(e){setNotice(errorText(e));}
    finally{setPwBusy(false);}
  };

  // A back-office tab should not sit in the same history label as the shop.
  useEffect(()=>{
    const previous=document.title;
    document.title='Admin — Sushi Chef Cambodia';
    return ()=>{document.title=previous;};
  },[]);

  if(!authed&&resetToken&&!resetDone){
    return <div className="admin admin--gate-page">
      <AdminTopBar me={me}/>
      <div className="container admin__gate">
        <span className="eyebrow">Password reset</span>
        <h1>Set a new password</h1>
        {resetError?<p className="admin__warn" role="alert">{resetError}</p>:null}
        {!resetError&&!resetInfo?<p className="admin__muted">Checking the link…</p>:null}
        {resetInfo?<>
          <p>For <strong>{resetInfo.name}</strong>. The link works once, then stops working.</p>
          <form onSubmit={e=>{e.preventDefault();void saveReset();}} className="admin__gate-form">
            <label htmlFor="reset-next">New password</label>
            <input id="reset-next" type="password" autoComplete="new-password" value={resetDraft.next} onChange={e=>setResetDraft({...resetDraft,next:e.target.value})}/>
            <label htmlFor="reset-confirm">Repeat new password</label>
            <input id="reset-confirm" type="password" autoComplete="new-password" value={resetDraft.confirm} onChange={e=>setResetDraft({...resetDraft,confirm:e.target.value})}/>
            <button className="btn btn--primary btn--md" type="submit" disabled={resetBusy||resetDraft.next.length<8||!resetDraft.confirm}>
              {resetBusy?'Saving…':'Set password'}
            </button>
          </form>
          <p className="admin__muted">At least 8 characters.</p>
        </>:null}
      </div>
    </div>;
  }

  if(!authed){
    return <div className="admin admin--gate-page">
      <AdminTopBar me={me}/>
      <div className="container admin__gate">
      <span className="eyebrow">Staff only</span>
      <h1>Admin</h1>
      <p>Sign in with the phone number your manager set up. Branch staff see their own branch's orders.</p>
      {unreachable?<p className="admin__warn" role="alert">
        Cannot reach the API at <code>{API_BASE}</code> — it may be restarting. Your saved sign-in has not been discarded.{' '}
        <button type="button" className="btn btn--outline btn--sm" onClick={()=>{setNotice(null);setProbeKey(k=>k+1);}}>Retry</button>
      </p>:null}
      {enabled===false?<p className="admin__warn">No back-office sign-in is configured on the server. Set <code>ADMIN_TOKEN</code> (16+ characters) in <code>backend/.env</code> and restart it, then create staff accounts here.</p>:null}
      {useToken?
        <form onSubmit={e=>{e.preventDefault();unlock();}} className="admin__gate-form">
          <label htmlFor="admin-token">Shared admin token</label>
          <input id="admin-token" type="password" autoComplete="off" value={draftToken} onChange={e=>setDraftToken(e.target.value)} placeholder="x-admin-token value"/>
          <button className="btn btn--primary btn--md" type="submit">Unlock</button>
          <button type="button" className="admin__link" onClick={()=>{setUseToken(false);setNotice(null);}}>Sign in with phone and password</button>
        </form>
      :
        <form onSubmit={e=>{e.preventDefault();void signIn();}} className="admin__gate-form">
          <label htmlFor="admin-phone">Phone number</label>
          <input id="admin-phone" type="tel" inputMode="tel" autoComplete="username" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="012 345 678"/>
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/>
          <button className="btn btn--primary btn--md" type="submit" disabled={!phone.trim()||!password}>Sign in</button>
          <button type="button" className="admin__link" onClick={()=>{setUseToken(true);setNotice(null);}}>Use the shared admin token instead</button>
        </form>}
      {notice?<p className="admin__warn" role="alert">{notice}</p>:null}
      </div>
    </div>;
  }

  // A manager with branches is a branch manager: the server refuses the
  // site-wide sections, so the sidebar must not offer them.
  const branchScoped=(me?.stores.length??0)>0;
  const visibleTabs=TABS.filter(([key,,min])=>{
    if(RANK[me?.role??'STAFF']<RANK[min])return false;
    if(branchScoped&&SITE_WIDE.has(key))return false;
    return true;
  });
  const activeTab=visibleTabs.some(([key])=>key===tab)?tab:visibleTabs[0][0];

  return <div className="admin">
    <AdminTopBar onLock={lock} me={me} onPassword={()=>{setNotice(null);setPasswordOpen(true);}}/>
    <div className="container admin__shell">
      <nav className="admin__tabs" aria-label="Admin sections">
        {visibleTabs.map(([key,label])=>
          <button key={key} className={'admin__tab '+(activeTab===key?'is-active':'')} aria-current={activeTab===key} onClick={()=>setTab(key)}>
            {label}
          </button>)}
      </nav>
      <div className="admin__content">
        {/* The top bar already says "Back office" and the panel has its own
            heading, so a third "Admin" title was just a band of empty space.
            Keep an h1 for screen readers and outline order. */}
        <h1 className="sr-only">Admin — {visibleTabs.find(([key])=>key===activeTab)?.[1]}</h1>
        {notice?<p className="admin__warn" role="alert">
          {notice}{' '}
          <button type="button" className="btn btn--outline btn--sm" onClick={()=>{setNotice(null);setReloadKey(k=>k+1);}}>Retry</button>
        </p>:null}
        {activeTab==='orders'?<OrdersPanel key={`orders-${reloadKey}`} token={token} onError={setNotice} staffStores={me?.stores.length?me.stores:[]} canCancel={(me?.role??'STAFF')!=='STAFF'}/>:null}
        {activeTab==='customers'?<CustomersPanel key={`customers-${reloadKey}`} token={token} onError={setNotice} scoped={me?.role==='STAFF'}/>:null}
        {activeTab==='items'?<ItemsPanel key={`items-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {activeTab==='categories'?<CategoriesPanel key={`categories-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {activeTab==='branches'?<BranchesPanel key={`branches-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {activeTab==='art'?<ArtPanel key={`art-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {activeTab==='slider'?<SliderPanel key={`slider-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {activeTab==='activity'?<ActivityPanel key={`activity-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {activeTab==='staff'?<StaffPanel key={`staff-${reloadKey}`} token={token} onError={setNotice} me={me}/>:null}
      </div>
    </div>
    {passwordOpen?<Modal title="Change password" onClose={()=>setPasswordOpen(false)}>
      <form className="admin__gate-form" onSubmit={e=>{e.preventDefault();void savePassword();}}>
        <label htmlFor="pw-current">Current password</label>
        <input id="pw-current" type="password" autoComplete="current-password" value={pwDraft.current} onChange={e=>setPwDraft({...pwDraft,current:e.target.value})}/>
        <label htmlFor="pw-next">New password</label>
        <input id="pw-next" type="password" autoComplete="new-password" value={pwDraft.next} onChange={e=>setPwDraft({...pwDraft,next:e.target.value})}/>
        <label htmlFor="pw-confirm">Repeat new password</label>
        <input id="pw-confirm" type="password" autoComplete="new-password" value={pwDraft.confirm} onChange={e=>setPwDraft({...pwDraft,confirm:e.target.value})}/>
        <button className="btn btn--primary btn--md" type="submit" disabled={pwBusy||!pwDraft.current||pwDraft.next.length<8||!pwDraft.confirm}>
          {pwBusy?'Saving…':'Change password'}
        </button>
      </form>
      <p className="admin__muted">At least 8 characters. Changing it signs out every other device.</p>
    </Modal>:null}
  </div>;
}

// ---------- Items ----------

const EMPTY_ITEM={name:'',description:'',nameKm:'',descriptionKm:'',price:'',categoryId:'',pieces:'',available:true,imageUrl:''};

function ItemsPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [items,setItems]=useState<AdminItem[]>([]);
  const [categories,setCategories]=useState<AdminCategory[]>([]);
  const [summary,setSummary]=useState<{items:number;available:number}|null>(null);
  const [query,setQuery]=useState('');
  const [page,setPage]=useState(0);
  const [form,setForm]=useState({...EMPTY_ITEM});
  const [editing,setEditing]=useState<AdminItem|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [busy,setBusy]=useState(false);

  const load=async()=>{
    try{
      const [list,cats,sum]=await Promise.all([adminItems(token),adminCategories(token),adminSummary(token)]);
      setItems(list.items);setCategories(cats.categories);setSummary({items:sum.items,available:sum.available});
    }catch(e){onError(errorText(e));}
  };
  useEffect(()=>{void load();},[token]);

  const visible=useMemo(()=>{
    const term=query.trim().toLowerCase();
    if(!term)return items;
    return items.filter(i=>i.name.toLowerCase().includes(term));
  },[items,query]);

  // 129 dishes in one scroll was a page 8,900px tall. A page of 25 keeps the
  // header, the filter and the pager on screen at the same time.
  const PAGE_SIZE=25;
  const pageCount=Math.max(1,Math.ceil(visible.length/PAGE_SIZE));
  const currentPage=Math.min(page,pageCount-1);
  const pageItems=visible.slice(currentPage*PAGE_SIZE,(currentPage+1)*PAGE_SIZE);
  const firstRow=visible.length?currentPage*PAGE_SIZE+1:0;
  const lastRow=Math.min(visible.length,(currentPage+1)*PAGE_SIZE);

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      const payload={
        name:form.name.trim(),
        description:form.description.trim(),
        // Blank Khmer means "not translated yet" and is stored as NULL, so the
        // storefront has one thing to test before falling back to English.
        nameKm:form.nameKm.trim()||null,
        descriptionKm:form.descriptionKm.trim()||null,
        priceCents:Math.round(Number(form.price||'0')*100),
        categoryId:form.categoryId,
        pieces:form.pieces?Number(form.pieces):null,
        available:form.available,
        // Empty string means "no photo", which the API stores as null.
        imageUrl:form.imageUrl.trim()||null,
      };
      if(editing)await adminUpdateItem(token,editing.id,payload);
      else await adminCreateItem(token,payload);
      setForm({...EMPTY_ITEM});setEditing(null);setFormOpen(false);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const startEdit=(item:AdminItem)=>{
    setEditing(item);
    setFormOpen(true);
    setForm({name:item.name,description:item.description,nameKm:item.nameKm??'',descriptionKm:item.descriptionKm??'',price:(item.priceCents/100).toFixed(2),categoryId:item.categoryId,pieces:item.pieces?String(item.pieces):'',available:item.available,imageUrl:item.imageUrl??''});
  };

  const remove=async(item:AdminItem)=>{
    if(!confirm('Delete "'+item.name+'"? Dishes on past orders cannot be deleted.'))return;
    setBusy(true);onError(null);
    try{await adminDeleteItem(token,item.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const toggleAvailable=async(item:AdminItem)=>{
    setBusy(true);onError(null);
    try{await adminUpdateItem(token,item.id,{available:!item.available});await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  return <section className="admin__panel">
    <div className="admin__panel-head">
      <h2>Menu items</h2>
      <p>{summary?`${summary.items} dishes · ${summary.available} visible on the site`:'…'}</p>
      <p className="admin__muted">{items.length?`${items.filter(i=>i.imageUrl).length} of ${items.length} dishes have a photo — the rest show the category illustration.`:'…'}</p>
      <p className="admin__muted">{(()=>{const done=items.filter(i=>i.nameKm?.trim()).length;return `${done} of ${items.length} dishes have a Khmer name${done<items.length?' — the rest show English when the site is switched to Khmer.':'.'}`;})()}</p>
      <button className="btn btn--primary btn--sm admin__add" onClick={()=>{setEditing(null);setForm({...EMPTY_ITEM});setFormOpen(true);}}>Add dish</button>
    </div>

    {formOpen?<Drawer
      title={editing?`Edit ${editing.name}`:'Add a dish'}
      onClose={()=>{setFormOpen(false);setEditing(null);setForm({...EMPTY_ITEM});}}
      footer={<>
        <button className="btn btn--primary btn--sm" disabled={busy||!form.name||!form.categoryId||form.price===''} onClick={save}>{editing?'Save changes':'Add dish'}</button>
        <button className="btn btn--outline btn--sm" onClick={()=>{setFormOpen(false);setEditing(null);setForm({...EMPTY_ITEM});}}>Cancel</button>
      </>}
    >
      <div className="admin__form">
        <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>Description<input value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        {/* Khmer sits with the English it translates, not behind a tab: the
            kitchen types both in one pass or neither. */}
        <label>Name in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.nameKm} onChange={e=>setForm({...form,nameKm:e.target.value})} placeholder="ឧ. សាល់ម៉ុននីហ្គីរី"/>
        </label>
        <label>Description in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.descriptionKm} onChange={e=>setForm({...form,descriptionKm:e.target.value})} placeholder="ឧ. ត្រីសាល់ម៉ុនលើបាយ"/>
        </label>
        <label>Price (USD)<input type="number" step="0.01" min="0" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label>
        <label>Category
          <select value={form.categoryId} onChange={e=>setForm({...form,categoryId:e.target.value})}>
            <option value="">Choose…</option>
            {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Pieces<input type="number" min="0" value={form.pieces} onChange={e=>setForm({...form,pieces:e.target.value})}/></label>
        <label>Photo URL
          <input value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})} placeholder="/menu/sn9.png or https://…"/>
        </label>
        <ImageUpload token={token} label="Upload a photo" aspect={4/3} frameLabel="Menu card" onError={onError} onUploaded={url=>setForm(current=>({...current,imageUrl:url}))}/>
        <p className="admin__muted admin__hint">Leave empty and the card shows the category illustration. A mirrored photo lives at <code>/menu/&lt;code&gt;.png</code>; any absolute <code>https://</code> image also works.</p>
        {form.imageUrl.trim()?<img className="admin__thumb is-large" src={mediaUrl(form.imageUrl.trim())??''} alt="Photo preview" onError={e=>{e.currentTarget.style.opacity='0.25';}}/>:null}
        <label className="admin__check"><input type="checkbox" checked={form.available} onChange={e=>setForm({...form,available:e.target.checked})}/> Visible on the site</label>
      </div>
    </Drawer>:null}

    <div className="admin__toolbar">
      <label className="admin__search">
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="9" cy="9" r="6"/><path d="M13.5 13.5 18 18" strokeLinecap="round"/>
        </svg>
        <input
          placeholder="Search dishes…"
          aria-label="Search dishes"
          value={query}
          onChange={e=>{setQuery(e.target.value);setPage(0);}}
        />
      </label>
      <span className="admin__count">{visible.length} of {items.length}</span>
      <div className="admin__pager">
        <span>{firstRow}–{lastRow} of {visible.length}</span>
        <button onClick={()=>setPage(Math.max(0,currentPage-1))} disabled={currentPage===0} aria-label="Previous page">‹</button>
        <button onClick={()=>setPage(Math.min(pageCount-1,currentPage+1))} disabled={currentPage>=pageCount-1} aria-label="Next page">›</button>
      </div>
    </div>

    <div className="admin__table-wrap">
    <table className="admin__table">
      <thead><tr><th>Photo</th><th>Dish</th><th>Category</th><th className="admin__num">Price</th><th>Visible</th><th/></tr></thead>
      <tbody>
        {pageItems.map(item=>(
          <tr key={item.id} className={item.available?'':'is-hidden'}>
            <td>{item.imageUrl
              ? <img className="admin__thumb" src={mediaUrl(item.imageUrl)??''} alt={item.name} loading="lazy"/>
              : <span className="admin__thumb admin__thumb--empty" aria-label="No photo">–</span>}</td>
            <td><strong>{item.name}</strong>{item.nameKm?.trim()?<span className="admin__km-tag" title={item.nameKm}>KM</span>:<span className="admin__km-tag is-missing" title="No Khmer name yet">KM</span>}<br/><span className="admin__muted">{item.description}</span></td>
            <td className="is-nowrap">{categories.find(c=>c.id===item.categoryId)?.name??item.categoryId}</td>
            <td className="admin__num">{money(item.priceCents)}</td>
            <td><button className={'admin__pill '+(item.available?'is-on':'is-off')} onClick={()=>toggleAvailable(item)} disabled={busy}>{item.available?'Live':'Hidden'}</button></td>
            <td className="admin__row-actions">
              <button onClick={()=>startEdit(item)}>Edit</button>
              <button onClick={()=>remove(item)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
    {!visible.length?<p className="admin__empty">No dishes match “{query.trim()}”. Clear the search to see all {items.length}.</p>:null}
  </section>;
}

// ---------- Categories ----------

function CategoriesPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [categories,setCategories]=useState<AdminCategory[]>([]);
  const [name,setName]=useState('');
  const [nameKm,setNameKm]=useState('');
  const [editing,setEditing]=useState<AdminCategory|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [busy,setBusy]=useState(false);

  const load=async()=>{try{setCategories((await adminCategories(token)).categories);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token]);

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      // Empty Khmer is sent as null so "not translated yet" has one meaning.
      const khmer={nameKm:nameKm.trim()||null};
      if(editing)await adminUpdateCategory(token,editing.id,{name:name.trim(),...khmer});
      else await adminCreateCategory(token,{name:name.trim(),...khmer});
      setName('');setNameKm('');setEditing(null);setFormOpen(false);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const remove=async(category:AdminCategory)=>{
    if(!confirm('Delete "'+category.name+'"? A category with dishes cannot be deleted.'))return;
    setBusy(true);onError(null);
    try{await adminDeleteCategory(token,category.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  return <section className="admin__panel">
    <div className="admin__panel-head"><h2>Categories</h2><p>{categories.length} categories — these drive the menu filters and the homepage rail.</p><button className="btn btn--primary btn--sm admin__add" onClick={()=>{setEditing(null);setName('');setFormOpen(true);}}>Add category</button></div>
    {formOpen?<Drawer
      title={editing?`Rename ${editing.name}`:'Add a category'}
      onClose={()=>{setFormOpen(false);setEditing(null);setName('');setNameKm('');}}
      footer={<>
        <button className="btn btn--primary btn--sm" disabled={busy||!name.trim()} onClick={save}>{editing?'Save':'Add category'}</button>
        <button className="btn btn--outline btn--sm" onClick={()=>{setFormOpen(false);setEditing(null);setName('');setNameKm('');}}>Cancel</button>
      </>}
    >
      <div className="admin__form">
        <label>Name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Sashimi"/></label>
        <label>Name in Khmer <span className="admin__optional">optional</span>
          <input lang="km" value={nameKm} onChange={e=>setNameKm(e.target.value)} placeholder="ឧ. សាស៊ីមិ" className="admin__km"/>
        </label>
        <p className="admin__muted admin__hint">Shown when the site is switched to Khmer. Empty falls back to the English name.</p>
      </div>
    </Drawer>:null}
    <table className="admin__table">
      <thead><tr><th>Category</th><th>Khmer</th><th>Slug</th><th className="admin__num">Dishes</th><th/></tr></thead>
      <tbody>
        {categories.map(c=>(
          <tr key={c.id}>
            <td><strong>{c.name}</strong></td>
            <td lang="km" className="admin__km">{c.nameKm?.trim()?c.nameKm:<span className="admin__muted">not translated</span>}</td>
            <td><code>{c.slug}</code></td>
            <td className="admin__num">{c.itemCount}</td>
            <td className="admin__row-actions">
              <button onClick={()=>{setEditing(c);setName(c.name);setNameKm(c.nameKm??'');setFormOpen(true);}}>Edit</button>
              <button onClick={()=>remove(c)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>;
}

// ---------- Branches ----------

const emptyStore={name:'',code:'',telegramChatId:'',nameKm:'',city:'Phnom Penh',address:'',addressKm:'',phone:'',hours:'11:00–22:00',openMinutes:660,closeMinutes:1320,lastOrderMinutes:1290,isDefault:false,latText:'',lngText:''};
/** What a branch code may be: short enough to say over the phone. */
const BRANCH_CODE=/^[A-Za-z0-9]{2,6}$/;
/** A Telegram chat id is a signed integer; supergroups start with -100. */
const TELEGRAM_CHAT=/^-?\d{1,20}$/;
/** `YYMMDD` in Phnom Penh, for showing a branch what its numbers will look like. */
const todayCode=()=>{
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Phnom_Penh',year:'2-digit',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const at=(t:string)=>parts.find(part=>part.type===t)?.value??'';
  return at('year')+at('month')+at('day');
};

function BranchesPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [stores,setStores]=useState<StoreRow[]>([]);
  const [form,setForm]=useState({...emptyStore});
  const [editing,setEditing]=useState<StoreRow|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [busy,setBusy]=useState(false);

  const load=async()=>{try{setStores((await adminStores(token)).stores);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token]);

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      const {latText,lngText,...rest}=form;
      const lat=latText.trim()===''?null:Number(latText);
      const lng=lngText.trim()===''?null:Number(lngText);
      if((lat!==null&&!Number.isFinite(lat))||(lng!==null&&!Number.isFinite(lng))){
        onError('Coordinates must be numbers — or leave both empty for no pin.');
        return;
      }
      if((lat===null)!==(lng===null)){
        onError('Give both latitude and longitude, or neither.');
        return;
      }
      const payload={...rest,code:rest.code.trim().toUpperCase()||null,telegramChatId:rest.telegramChatId.trim()||null,nameKm:rest.nameKm.trim()||null,addressKm:rest.addressKm.trim()||null,phone:rest.phone||null,hours:rest.hours||null,lat,lng};
      if(editing)await adminUpdateStore(token,editing.id,payload);
      else await adminCreateStore(token,payload);
      setForm({...emptyStore});setEditing(null);setFormOpen(false);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const remove=async(store:StoreRow)=>{
    if(!confirm('Delete branch "'+store.name+'"?'))return;
    setBusy(true);onError(null);
    try{await adminDeleteStore(token,store.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  return <section className="admin__panel">
    <div className="admin__panel-head"><h2>Branches</h2><p>{stores.length} branches. Opening hours decide when the app accepts orders.</p><button className="btn btn--primary btn--sm admin__add" onClick={()=>{setEditing(null);setForm({...emptyStore});setFormOpen(true);}}>Add branch</button></div>
    {formOpen?<Drawer
      title={editing?`Edit ${editing.name}`:'Add a branch'}
      onClose={()=>{setFormOpen(false);setEditing(null);setForm({...emptyStore});}}
      footer={<>
        <button className="btn btn--primary btn--sm" disabled={busy||!form.name.trim()||!form.address.trim()||(form.code.trim()!==''&&!BRANCH_CODE.test(form.code.trim()))||(form.telegramChatId.trim()!==''&&!TELEGRAM_CHAT.test(form.telegramChatId.trim()))} onClick={save}>{editing?'Save changes':'Add branch'}</button>
        <button className="btn btn--outline btn--sm" onClick={()=>{setFormOpen(false);setEditing(null);setForm({...emptyStore});}}>Cancel</button>
      </>}
    >
      <div className="admin__form">
        <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>Order code <span className="admin__optional">2–6 letters or digits</span>
          <input maxLength={6} spellCheck={false} placeholder="BKK1" value={form.code}
            onChange={e=>setForm({...form,code:e.target.value.toUpperCase()})}/>
        </label>
        <p className="admin__muted admin__hint">
          {form.code.trim()&&BRANCH_CODE.test(form.code.trim())
            ? `This branch's orders will read ${form.code.trim()}-${todayCode()}-001, -002, and so on — its own count, not a shared one.`
            : 'Starts every order number from this branch, e.g. BKK1-261206-007. Leave empty and the branch numbers under SC.'}
        </p>
        <label>Telegram group <span className="admin__optional">optional</span>
          <input inputMode="numeric" spellCheck={false} placeholder="-1001234567890" value={form.telegramChatId}
            onChange={e=>setForm({...form,telegramChatId:e.target.value.trim()})}/>
        </label>
        <p className="admin__muted admin__hint">
          {form.telegramChatId.trim()
            ? 'Orders from this branch are announced in this group, and its staff can only move this branch\'s orders.'
            : 'Add the bot to this branch\'s group, send /whoami there, and paste the id here. Leave empty and this branch\'s orders go to the owners\' group.'}
        </p>
        <label>Name in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.nameKm} onChange={e=>setForm({...form,nameKm:e.target.value})} placeholder="ឧ. សាខា បឹងកេងកង"/>
        </label>
        <label>City<input value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
        <label>Address<input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
        <label>Address in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.addressKm} onChange={e=>setForm({...form,addressKm:e.target.value})} placeholder="ឧ. ផ្លូវលេខ ២៧១"/>
        </label>
        <label>Latitude<input inputMode="decimal" placeholder="11.5494" value={form.latText} onChange={e=>setForm({...form,latText:e.target.value})}/></label>
        <label>Longitude<input inputMode="decimal" placeholder="104.9251" value={form.lngText} onChange={e=>setForm({...form,lngText:e.target.value})}/></label>
        <p className="admin__muted admin__hint">Map pin. Right-click the shop in Google Maps and copy the two numbers. Leave both empty and the branch shows no pin — better than a pin in the wrong place.</p>
        <label>Phone<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>Hours (shown)<input value={form.hours} onChange={e=>setForm({...form,hours:e.target.value})}/></label>
        <label>Opens (minutes)<input type="number" min="0" max="1440" value={form.openMinutes} onChange={e=>setForm({...form,openMinutes:Number(e.target.value)})}/></label>
        <label>Closes (minutes)<input type="number" min="0" max="1440" value={form.closeMinutes} onChange={e=>setForm({...form,closeMinutes:Number(e.target.value)})}/></label>
        <label>Last order (minutes)<input type="number" min="0" max="1440" value={form.lastOrderMinutes} onChange={e=>setForm({...form,lastOrderMinutes:Number(e.target.value)})}/></label>
        <label className="admin__check"><input type="checkbox" checked={form.isDefault} onChange={e=>setForm({...form,isDefault:e.target.checked})}/> Default branch</label>
      </div>
    </Drawer>:null}
    <table className="admin__table">
      <thead><tr><th>Branch</th><th>Code</th><th>Address</th><th>Pin</th><th>Telegram</th><th>Hours</th><th>Default</th><th/></tr></thead>
      <tbody>
        {stores.map(s=>(
          <tr key={s.id}>
            <td><strong>{s.name}</strong><br/><span className="admin__muted">{s.city}</span></td>
            <td>{s.code?<code className="admin__code">{s.code}</code>:<span className="admin__muted">SC</span>}</td>
            <td>{s.address}</td>
            <td>{s.lat!==null&&s.lng!==null?<span className="admin__coords">{s.lat.toFixed(5)}, {s.lng.toFixed(5)}</span>:<span className="admin__muted">no pin</span>}</td>
            <td>{s.telegramChatId
              ?<><span className={'admin__telegram '+(s.telegram?.botIsMember?'is-on':'is-warn')}>{s.telegram?.title??s.telegramChatId}</span>
                  {s.telegram?.title?<span className="admin__telegram-id">{s.telegramChatId}</span>:null}
                  {s.telegram&&!s.telegram.botIsMember?<span className="admin__telegram-warn">bot missing</span>:null}</>
              :<span className="admin__muted">owners</span>}</td>
            <td>{s.hours??'—'}</td>
            <td>{s.isDefault?'Yes':'—'}</td>
            <td className="admin__row-actions">
              <button onClick={()=>{setEditing(s);setForm({name:s.name,code:s.code??'',telegramChatId:s.telegramChatId??'',nameKm:s.nameKm??'',city:s.city,address:s.address,addressKm:s.addressKm??'',phone:s.phone??'',hours:s.hours??'',openMinutes:s.openMinutes,closeMinutes:s.closeMinutes,lastOrderMinutes:s.lastOrderMinutes,isDefault:s.isDefault,latText:s.lat===null?'':String(s.lat),lngText:s.lng===null?'':String(s.lng)});setFormOpen(true);}}>Edit</button>
              <button onClick={()=>remove(s)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>;
}

// ---------- Orders ----------

const STATUS_FILTERS=['','CONFIRMED','PREPARING','READY','DELIVERING','COMPLETED','CANCELLED'];
/** Orders per page: enough to see a lunch rush, few enough to stay scannable. */
const ORDERS_PAGE=60;
/** `Dec 6 · 13:06` — one line, so sixty rows never wrap and the actions column
 *  stays on screen. The full timestamp is in the order's own sheet. */
const placed=(iso:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Phnom_Penh',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
  .format(new Date(iso)).replace(', ',' · ');
/** `07/12/2026 · 10:07` in Phnom Penh time. Cambodian staff read 12/7/2026 as
 *  12 July, so audit stamps stay day-first and never borrow the browser locale. */
const stamp=(iso:string)=>{
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '—';
  const f=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Phnom_Penh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d);
  const at=(t:string)=>f.find(p=>p.type===t)?.value??'';
  return `${at('day')}/${at('month')}/${at('year')} · ${at('hour')}:${at('minute')}`;
};
const NEXT:Record<string,string[]>={CONFIRMED:['PREPARING','CANCELLED'],PREPARING:['READY'],READY:['DELIVERING','COMPLETED'],DELIVERING:['COMPLETED'],COMPLETED:[],CANCELLED:[]};

function OrdersPanel({token,onError,staffStores=[],canCancel=true}:{token:string;onError:(m:string|null)=>void;staffStores?:string[];canCancel?:boolean}){
  const [orders,setOrders]=useState<AdminOrder[]>([]);
  const [branches,setBranches]=useState<StoreRow[]>([]);
  const [openByStore,setOpenByStore]=useState<Record<string,number>>({});
  const [today,setToday]=useState<{day:string;orders:number;cancelled:number;revenueCents:number}|null>(null);
  const [page,setPage]=useState(0);
  const [total,setTotal]=useState(0);
  const [status,setStatus]=useState('');
  // '' = every branch the caller may see. The server clamps a staff account to
  // its own stores whatever this holds, so the picker is a convenience — not the
  // security boundary.
  const [storeId,setStoreId]=useState('');
  const [busy,setBusy]=useState(false);
  const [open,setOpen]=useState<AdminOrder|null>(null);
  // Non-empty = this login is tied to these branches (a staff account, or a
  // branch manager). The server clamps either way; the picker just should not
  // offer a branch the caller will get a 403 for.
  const locked=staffStores.length>0;

  const load=async()=>{
    try{
      const result=await adminOrders(token,{status:status||undefined,storeId:storeId||undefined,limit:ORDERS_PAGE,offset:page*ORDERS_PAGE});
      setOrders(result.orders);setOpenByStore(result.openByStore);setToday(result.today);setTotal(result.total);
    }catch(e){onError(errorText(e));}
  };
  useEffect(()=>{void load();},[token,status,storeId,page]);
  // The picker needs names for ids; a failure here must not blank the order
  // list, so it reports nothing and leaves the select on "All branches".
  useEffect(()=>{
    adminStores(token)
      .then(r=>setBranches(locked?r.stores.filter(s=>staffStores.includes(s.id)):r.stores))
      .catch(()=>{});
  },[token,locked,staffStores.join(',')]);

  const set=(order:AdminOrder,next:string)=>{
    setBusy(true);onError(null);
    adminSetOrderStatus(token,order.id,next)
      .then(load)
      .catch(e=>onError(errorText(e)))
      .finally(()=>setBusy(false));
  };

  return <section className="admin__panel">
    <div className="admin__panel-head"><h2>Orders</h2><p>Newest first. Moving a status here pushes the same update the customer sees in the app.</p></div>
    {/* The kitchen's morning question, answered without adding up a list by
        hand: how many today, how much money, anything cancelled. */}
    {today?<dl className="admin__stats">
      <div><dt>Today</dt><dd>{today.day.slice(4)}/{today.day.slice(2,4)}/20{today.day.slice(0,2)}</dd></div>
      <div><dt>Orders</dt><dd>{today.orders}</dd></div>
      <div><dt>Revenue</dt><dd>{money(today.revenueCents)}</dd></div>
      <div><dt>Cancelled</dt><dd className={today.cancelled?'is-warn':''}>{today.cancelled}</dd></div>
    </dl>:null}
    <div className="admin__toolbar">
      {locked&&branches.length===1
        ? <span className="admin__pill">{branches[0].name}</span>
        : <label>Branch
            <select value={storeId} onChange={e=>{setStoreId(e.target.value);setPage(0);}}>
              <option value="">All branches ({Object.values(openByStore).reduce((a,b)=>a+b,0)} open)</option>
              {branches.map(b=><option key={b.id} value={b.id}>{b.name}{openByStore[b.id]?` — ${openByStore[b.id]} open`:''}</option>)}
            </select>
          </label>}
      <label>Status
        <select value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}>
          {STATUS_FILTERS.map(s=><option key={s} value={s}>{s||'All'}</option>)}
        </select>
      </label>
      <span className="admin__count">{total} orders</span>
      <div className="admin__pager">
        <span>{total?page*ORDERS_PAGE+1:0}–{Math.min(total,(page+1)*ORDERS_PAGE)} of {total}</span>
        <button onClick={()=>setPage(p=>Math.max(0,p-1))} disabled={page===0} aria-label="Previous page">‹</button>
        <button onClick={()=>setPage(p=>p+1)} disabled={(page+1)*ORDERS_PAGE>=total} aria-label="Next page">›</button>
      </div>
    </div>
    <div className="admin__table-wrap">
    <table className="admin__table">
      <thead><tr><th>Code</th><th>Placed</th><th>Branch</th><th>Customer</th><th>Mode</th><th className="admin__num">Total</th><th>Status</th><th/></tr></thead>
      <tbody>
        {orders.map(o=>(
          <tr key={o.id}>
            <td className="is-nowrap"><button className="admin__link admin__code-link" onClick={()=>setOpen(o)}>{o.code}</button></td>
            <td className="is-nowrap">{placed(o.createdAt)}</td>
            <td className="is-nowrap">{o.store.name}</td>
            <td>{o.contactName}<br/><span className="admin__muted">{o.contactPhone}</span></td>
            <td className="is-nowrap"><span className="admin__mode">{o.mode.toLowerCase()}</span></td>
            <td className="admin__num">{money(o.totalCents)}</td>
            <td className="is-nowrap"><span className={'admin__status is-'+o.status.toLowerCase()}>{o.status}</span></td>
            <td className="admin__row-actions">
              {(NEXT[o.status]??[])
                // Cancelling refunds wallet money and returns points, so it is a
                // manager action; the server enforces it either way.
                .filter(next=>canCancel||next!=='CANCELLED')
                .map(next=><button key={next} disabled={busy} onClick={()=>set(o,next)} className={next==='CANCELLED'?'is-danger':''}>{next}</button>)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
    {!orders.length?<p className="admin__empty">No orders match this branch and status. Try “All”.</p>:null}

    {open?<Modal title={open.code} onClose={()=>setOpen(null)}>
      <p><strong>{open.contactName}</strong> · {open.contactPhone}</p>
      {open.address?<p>{open.address}</p>:null}
      {open.note?<p>Note: {open.note}</p>:null}
      <ul className="admin__order-items">
        {open.items.map((i,index)=><li key={index}>{i.quantity} × {i.name} <span className="admin__muted">{money(i.unitPriceCents)}</span></li>)}
      </ul>
      <p>Total <strong>{money(open.totalCents)}</strong> · {open.mode} · {open.store.name}</p>
      <h3>History</h3>
      {open.history.length
        ?<ul className="admin__order-items">
            {open.history.map((entry,index)=><li key={index}>
              {entry.from} → <strong>{entry.to}</strong> · {entry.actorName}{' '}
              <span className="admin__muted">({entry.actorRole.toLowerCase()}) · {stamp(entry.createdAt)}</span>
            </li>)}
          </ul>
        :<p className="admin__muted">No panel changes yet. Status changes made here are recorded with the person who made them.</p>}
    </Modal>:null}
  </section>;
}

// ---------- Page art ----------

const MOTIF_OPTIONS=['sakura','lanterns','fireworks','confetti','gift','sparkle','boat','angkor','monument'];
const PAGE_OPTIONS=['all','home','menu','cart','checkout','about','contact','orders'];
const PLACEMENT_OPTIONS=['corners','top','bottom','edges','logo','footer'];
const INTENSITY_OPTIONS=['subtle','medium','bold'];

// One event, several placements: the same motif is drawn everywhere it is
// ticked, which is what makes the decoration read as one signature.
const emptyArt={title:'',motif:'sakura',page:'all',placements:['corners'] as string[],intensity:'subtle',startsAt:'',endsAt:'',enabled:true};

/** `2026-04-14` → the local end of that day, as an ISO string for the API. */
const endOfDayIso=(value:string)=>new Date(value+'T23:59:59').toISOString();
const startOfDayIso=(value:string)=>new Date(value+'T00:00:00').toISOString();

function ArtPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [art,setArt]=useState<AdminArt[]>([]);
  const [form,setForm]=useState({...emptyArt});
  const [editing,setEditing]=useState<AdminArt|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [busy,setBusy]=useState(false);

  const load=async()=>{try{setArt((await adminPageArt(token)).art);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token]);

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      const payload={
        title:form.title.trim(),
        motif:form.motif,
        page:form.page,
        placements:form.placements,
        intensity:form.intensity,
        startsAt:form.startsAt?startOfDayIso(form.startsAt):null,
        endsAt:form.endsAt?endOfDayIso(form.endsAt):null,
        enabled:form.enabled,
      };
      if(editing)await adminUpdateArt(token,editing.id,payload);
      else await adminCreateArt(token,payload);
      setForm({...emptyArt});setEditing(null);setFormOpen(false);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const startEdit=(row:AdminArt)=>{
    setEditing(row);setFormOpen(true);
    setForm({
      title:row.title,motif:row.motif,page:row.page,placements:[...row.placements],intensity:row.intensity,
      startsAt:row.startsAt?row.startsAt.slice(0,10):'',
      endsAt:row.endsAt?row.endsAt.slice(0,10):'',
      enabled:row.enabled,
    });
  };

  const toggle=async(row:AdminArt)=>{
    setBusy(true);onError(null);
    try{await adminUpdateArt(token,row.id,{enabled:!row.enabled});await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const remove=async(row:AdminArt)=>{
    if(!confirm('Delete the decoration "'+row.title+'"?'))return;
    setBusy(true);onError(null);
    try{await adminDeleteArt(token,row.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const now=Date.now();
  const isLive=(row:AdminArt)=>row.enabled
    && (!row.startsAt||new Date(row.startsAt).getTime()<=now)
    && (!row.endsAt||new Date(row.endsAt).getTime()>=now);

  return <section className="admin__panel">
    <div className="admin__panel-head">
      <h2>Seasonal art</h2>
      <p>{art.length?`${art.filter(isLive).length} of ${art.length} decorations are showing on the site now.`:'No decorations yet.'}</p>
      <p className="admin__muted">Art is drawn from a fixed set of vector motifs, so it always matches the brand and cannot break a page. Customers can hide it from the footer.</p>
      <button className="btn btn--primary btn--sm admin__add" onClick={()=>{setEditing(null);setForm({...emptyArt});setFormOpen(true);}}>Add decoration</button>
    </div>

    {formOpen?<Drawer
      title={editing?`Edit ${editing.title}`:'Add a decoration'}
      onClose={()=>{setFormOpen(false);setEditing(null);setForm({...emptyArt});}}
      footer={<>
        <button className="btn btn--primary btn--sm" disabled={busy||!form.title.trim()||!form.placements.length} onClick={save}>{editing?'Save changes':'Add decoration'}</button>
        <button className="btn btn--outline btn--sm" onClick={()=>{setFormOpen(false);setEditing(null);setForm({...emptyArt});}}>Cancel</button>
      </>}
    >
      <div className="admin__form">
        <label>Name<input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. Khmer New Year"/></label>
        <label>Motif
          <select value={form.motif} onChange={e=>setForm({...form,motif:e.target.value})}>
            {MOTIF_OPTIONS.map(m=><option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label>Page
          <select value={form.page} onChange={e=>setForm({...form,page:e.target.value})}>
            {PAGE_OPTIONS.map(p=><option key={p} value={p}>{p==='all'?'Every page':p}</option>)}
          </select>
        </label>
        <fieldset className="admin__placements">
          <legend>Where it shows</legend>
          {PLACEMENT_OPTIONS.map(p=>(
            <label key={p} className="admin__check">
              <input type="checkbox" checked={form.placements.includes(p)} onChange={e=>setForm({...form,placements:e.target.checked?[...form.placements,p]:form.placements.filter(x=>x!==p)})}/>
              {p}
            </label>
          ))}
          <p className="admin__muted admin__hint">Tick every place this event should appear. All of them draw the same motif, so one festival never shows two different decorations.</p>
        </fieldset>
        <label>Intensity
          <select value={form.intensity} onChange={e=>setForm({...form,intensity:e.target.value})}>
            {INTENSITY_OPTIONS.map(i=><option key={i} value={i}>{i}</option>)}
          </select>
        </label>
        <label>Starts<input type="date" value={form.startsAt} onChange={e=>setForm({...form,startsAt:e.target.value})}/></label>
        <label>Ends<input type="date" value={form.endsAt} onChange={e=>setForm({...form,endsAt:e.target.value})}/></label>
        <p className="admin__muted admin__hint">Both dates are optional. An end date covers the whole of that day, so the decoration is still up on the last day of the festival.</p>
        <label className="admin__check"><input type="checkbox" checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/> Show on the site</label>
        <span className="admin__art-preview"><PageArtMotif motif={form.motif} size={56} tight/></span>
      </div>
    </Drawer>:null}

    <table className="admin__table">
      <thead><tr><th>Motif</th><th>Name</th><th>Where</th><th>Window</th><th>Showing</th><th/></tr></thead>
      <tbody>
        {art.map(row=>(
          <tr key={row.id} className={isLive(row)?'':'is-hidden'}>
            <td><span className="admin__art-preview"><PageArtMotif motif={row.motif} size={34} tight/></span></td>
            <td><strong>{row.title}</strong><br/><span className="admin__muted">{row.intensity} · {row.placements.join(', ')}</span></td>
            <td>{row.page==='all'?'Every page':row.page}</td>
            <td className="admin__muted">{row.startsAt||row.endsAt
              ? `${row.startsAt?new Date(row.startsAt).toLocaleDateString():'any time'} → ${row.endsAt?new Date(row.endsAt).toLocaleDateString():'none'}`
              : 'Always on'}</td>
            <td><button className={'admin__pill '+(isLive(row)?'is-on':'is-off')} onClick={()=>toggle(row)} disabled={busy}>{isLive(row)?'Live':'Off'}</button></td>
            <td className="admin__row-actions">
              <button onClick={()=>startEdit(row)}>Edit</button>
              <button onClick={()=>remove(row)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {!art.length?<p className="admin__muted">Nothing decorated yet — add one above.</p>:null}
  </section>;
}

// ---------- Customers ----------

/**
 * Read-only by design. Points and wallet balance are money-adjacent and there is
 * no reason field to attach to a manual adjustment, so this screen answers
 * questions ("who is this, what did they order, how do they sign in") without
 * being able to change an amount.
 *
 * A branch login only ever receives the customers it has served: the server
 * filters on "has an order at my branch", not the panel.
 */
function CustomersPanel({token,onError,scoped}:{token:string;onError:(m:string|null)=>void;scoped:boolean}){
  const [customers,setCustomers]=useState<AdminCustomer[]|null>(null);
  const [query,setQuery]=useState('');
  const [term,setTerm]=useState('');
  const [detail,setDetail]=useState<AdminCustomerDetail|null>(null);
  const [busy,setBusy]=useState(false);

  // One search box for phone, name, email and Telegram id — whoever is at the
  // counter has one of those, not a user id.
  useEffect(()=>{
    const id=setTimeout(()=>setTerm(query.trim()),300);
    return ()=>clearTimeout(id);
  },[query]);

  useEffect(()=>{
    let alive=true;setBusy(true);
    adminCustomers(token,{q:term||undefined,limit:100})
      .then(r=>{if(alive)setCustomers(r.customers);})
      .catch(e=>{if(alive){onError(errorText(e));setCustomers([]);}})
      .finally(()=>{if(alive)setBusy(false);});
    return ()=>{alive=false;};
  },[token,term]);

  const openCustomer=(customer:AdminCustomer)=>{
    onError(null);setDetail(null);
    adminCustomer(token,customer.id).then(setDetail).catch(e=>onError(errorText(e)));
  };

  return <section className="admin__panel">
    <div className="admin__panel-head">
      <h2>Customers</h2>
      <p>{scoped
        ? 'Customers who have ordered at your branch. Read-only.'
        : 'Everyone who has signed in to the app. Read-only — points and wallet only move through orders and rewards.'}</p>
    </div>
    <div className="admin__toolbar">
      <label>Search
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="phone, name, email or Telegram id"/>
      </label>
      <span>{busy?'searching…':`${customers?.length??0} shown`}</span>
    </div>
    <table className="admin__table">
      <thead><tr><th>Customer</th><th>Signed in with</th><th>Orders</th><th>Spend</th><th>Points</th><th>Wallet</th><th>Last order</th><th>Joined</th><th/></tr></thead>
      <tbody>
        {(customers??[]).map(c=>(
          <tr key={c.id} className={c.deletedAt?'is-hidden':''}>
            <td>
              <strong>{c.name??'Unnamed'}</strong>
              {c.deletedAt?<span className="admin__muted"> · account deleted</span>:null}
              <br/><span className="admin__muted">{c.phone??c.email??'no contact'}</span>
            </td>
            <td>{c.channels.length
              ? c.channels.map(provider=><span key={provider} className={'admin__chip'+(c.verifiedChannels.includes(provider)?' is-verified':'')}>{provider}</span>)
              : <span className="admin__muted">none</span>}</td>
            <td>{c.orders}</td>
            <td>{money(c.spendCents)}</td>
            <td>{c.points}</td>
            <td>{money(c.balanceCents)}</td>
            <td>{c.lastOrderAt?new Date(c.lastOrderAt).toLocaleDateString():'—'}</td>
            <td>{new Date(c.createdAt).toLocaleDateString()}</td>
            <td className="admin__row-actions"><button onClick={()=>openCustomer(c)}>View</button></td>
          </tr>
        ))}
      </tbody>
    </table>
    {customers&&!customers.length
      ?<p className="admin__muted">{term?'No customer matches that search.':'No customers yet.'}</p>
      :null}

    {detail?<Modal title={detail.customer.name??'Customer'} onClose={()=>setDetail(null)}>
      <p>{detail.customer.phone??detail.customer.email??'no contact'} · joined {new Date(detail.customer.createdAt).toLocaleDateString()}</p>
      <p className="admin__muted">
        {detail.customer.identities.length
          ? `Signed in with ${detail.customer.identities.map(i=>i.provider).join(', ')}`
          : 'No sign-in identity on file'}
        {detail.customer.deletedAt?' · account deleted':''}
      </p>
      <p>
        <strong>{detail.customer.paidOrders}</strong> paid orders · <strong>{money(detail.customer.spendCents)}</strong> lifetime ·
        {' '}<strong>{detail.customer.points}</strong> points · <strong>{money(detail.customer.balanceCents)}</strong> wallet
      </p>
      <h3>Recent orders</h3>
      {detail.orders.length
        ?<ul className="admin__order-items">
            {detail.orders.map(o=><li key={o.id}>
              {o.code} · {new Date(o.createdAt).toLocaleDateString()} · {o.store} · {money(o.totalCents)} · {o.status}
            </li>)}
          </ul>
        :<p className="admin__muted">No orders yet.</p>}
      <h3>Wallet</h3>
      {detail.wallet.length
        ?<ul className="admin__order-items">
            {detail.wallet.map(t=><li key={t.id}>
              {new Date(t.createdAt).toLocaleDateString()} · {t.kind} · {money(t.amountCents)} <span className="admin__muted">{t.note}</span>
            </li>)}
          </ul>
        :<p className="admin__muted">No wallet activity.</p>}
      <h3>Rewards redeemed</h3>
      {detail.redemptions.length
        ?<ul className="admin__order-items">
            {detail.redemptions.map(r=><li key={r.id}>
              {r.title} · {r.pointsCost} pts · {new Date(r.createdAt).toLocaleDateString()} <span className="admin__muted">{r.code}</span>
            </li>)}
          </ul>
        :<p className="admin__muted">None yet.</p>}
    </Modal>:null}
  </section>;
}

// ---------- Staff ----------

const emptyStaffForm={name:'',phone:'',role:'MANAGER' as AdminRole,stores:[] as string[],password:''};

function StaffPanel({token,onError,me}:{token:string;onError:(m:string|null)=>void;me:AdminStaff|null}){
  const [staff,setStaff]=useState<AdminStaff[]>([]);
  const [branches,setBranches]=useState<StoreRow[]>([]);
  const [form,setForm]=useState({...emptyStaffForm});
  const [editing,setEditing]=useState<AdminStaff|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [busy,setBusy]=useState(false);

  const load=async()=>{try{setStaff((await adminStaffList(token)).staff);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token]);
  useEffect(()=>{adminStores(token).then(r=>setBranches(r.stores)).catch(()=>{});},[token]);

  const reset=()=>{setEditing(null);setForm({...emptyStaffForm});setFormOpen(false);};
  const startEdit=(person:AdminStaff)=>{
    setEditing(person);setFormOpen(true);
    setForm({name:person.name,phone:person.phone,role:person.role,stores:[...person.stores],password:''});
  };

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      const body:StaffInput={name:form.name.trim(),phone:form.phone.trim(),role:form.role,stores:form.stores};
      // Blank means "keep the current password" when editing, and is refused by
      // the server when creating.
      if(form.password)body.password=form.password;
      if(editing)await adminUpdateStaff(token,editing.id,body);
      else await adminCreateStaff(token,body);
      reset();await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const toggle=async(person:AdminStaff)=>{
    setBusy(true);onError(null);
    try{await adminUpdateStaff(token,person.id,{active:!person.active});await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  // A reset link is shown exactly once — the server only keeps its hash, so
  // closing this modal means issuing another one.
  const [link,setLink]=useState<{name:string;url:string;expiresAt:string}|null>(null);
  const [linkBusy,setLinkBusy]=useState<string|null>(null);
  const issueLink=async(person:AdminStaff)=>{
    setLinkBusy(person.id);onError(null);
    try{
      const result=await adminResetLink(token,person.id);
      setLink({
        name:person.name,
        url:`${window.location.origin}/admin?reset=${result.token}`,
        expiresAt:result.expiresAt,
      });
    }catch(e){onError(errorText(e));}
    finally{setLinkBusy(null);}
  };

  const isSelf=editing&&me&&editing.id===me.id;
  /** ids are what the API stores; names are what a person reads. */
  const branchNames=(ids:string[])=>ids.map(id=>branches.find(b=>b.id===id)?.name??id).join(', ');

  return <section className="admin__panel">
    <div className="admin__panel-head">
      <h2>Staff</h2>
      <p>Who can open this panel, and what they may do. Staff run orders at their branch; a manager with branches runs that branch (including cancelling); site-wide settings stay with the owner.</p>
      <button className="btn btn--primary btn--sm admin__add" onClick={()=>{setEditing(null);setForm({...emptyStaffForm});setFormOpen(true);}}>Add person</button>
    </div>
    {formOpen?<Drawer
      title={editing?`Edit ${editing.name}`:'Add a person'}
      onClose={reset}
      footer={<>
        <button className="btn btn--primary btn--sm" disabled={busy||!form.name.trim()||!form.phone.trim()||(form.role==='STAFF'&&!form.stores.length)||(!editing&&form.password.length<8)} onClick={save}>
          {editing?'Save changes':'Add person'}
        </button>
        <button className="btn btn--outline btn--sm" onClick={reset}>Cancel</button>
      </>}
    >
      <div className="admin__form">
        <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>Phone<input inputMode="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="012 345 678"/></label>
        <label>Role
          <select value={form.role} onChange={e=>setForm({...form,role:e.target.value as AdminRole})}>
            <option value="STAFF">Staff — one branch, orders only</option>
            <option value="MANAGER">Manager — all branches, menu and cancellations</option>
            <option value="OWNER">Owner — everything, including staff</option>
          </select>
        </label>
        <label>{editing?'New password (blank keeps it)':'Password'}
          <input type="password" autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
        </label>
        {form.role!=='OWNER'?<fieldset className="admin__placements">
          <legend>{form.role==='MANAGER'?'Branches this manager runs':'Branches this person works'}</legend>
          {branches.map(b=><label key={b.id} className="admin__check">
            <input type="checkbox" checked={form.stores.includes(b.id)} onChange={e=>setForm({...form,stores:e.target.checked?[...form.stores,b.id]:form.stores.filter(id=>id!==b.id)})}/>
            {b.name}
          </label>)}
          <p className="admin__muted admin__hint">{form.role==='MANAGER'
            ?'Leave all unticked to manage every branch. Ticked branches limit the orders and customers this manager can see and act on.'
            :'At least one branch. A staff login only ever sees orders from these branches.'}</p>
        </fieldset>:null}
        {isSelf?<p className="admin__muted admin__hint">You cannot demote or disable yourself — that would leave nobody able to manage staff.</p>:null}
      </div>
    </Drawer>:null}
    <table className="admin__table">
      <thead><tr><th>Person</th><th>Role</th><th>Branches</th><th>Last sign-in</th><th>Status</th><th/></tr></thead>
      <tbody>
        {staff.map(person=>(
          <tr key={person.id}>
            <td><strong>{person.name}</strong><br/><span className="admin__muted">{person.phone}</span></td>
            <td>{person.role.toLowerCase()}</td>
            <td>{person.role==='OWNER'?'all':person.stores.length?branchNames(person.stores):'all'}</td>
            <td>{person.lastLoginAt?stamp(person.lastLoginAt):'never'}</td>
            <td><button className={'admin__pill '+(person.active?'is-on':'is-off')} disabled={busy} onClick={()=>toggle(person)}>{person.active?'Active':'Disabled'}</button></td>
            <td className="admin__row-actions">
              <button onClick={()=>issueLink(person)} disabled={busy||linkBusy===person.id||!person.active}>
                {linkBusy===person.id?'…':'Reset'}
              </button>
              <button onClick={()=>startEdit(person)}>Edit</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    <p className="admin__muted">Set <code>ADMIN_TOKEN</code> in <code>backend/.env</code> to keep a break-glass owner sign-in for the very first account.</p>

    {link?<Modal title={`Reset link for ${link.name}`} onClose={()=>setLink(null)}>
      <p>Send this to them. It works once, and expires {stamp(link.expiresAt)}.</p>
      <input readOnly value={link.url} aria-label="Reset link" onFocus={e=>e.currentTarget.select()}/>
      <div className="admin__actions">
        <button className="btn btn--primary btn--sm" onClick={()=>{void navigator.clipboard?.writeText(link.url);}}>Copy link</button>
        <button className="btn btn--outline btn--sm" onClick={()=>setLink(null)}>Done</button>
      </div>
      <p className="admin__muted">Only a hash is stored, so this link cannot be shown again — issue a new one if it is lost.</p>
    </Modal>:null}
  </section>;
}

// ---------- Hero slider ----------

const LAYOUT_HINTS:Record<ApiHeroSlide['layout'],string>={
  split:'Copy left, photo right.',
  cover:'Photo full-bleed behind the copy.',
  brand:'Plum field with live figures, photo on the right. The numbers come from the menu, not from here.',
};

const emptySlide={
  layout:'cover' as ApiHeroSlide['layout'],
  eyebrow:'',
  title:'',
  copy:'',
  // Khmer copy for the hero. Independent of the English: translating the
  // headline before the body is a normal half-step.
  eyebrowKm:'',
  titleKm:'',
  copyKm:'',
  primaryLabelKm:'',
  secondaryLabelKm:'',
  image:'',
  imageAlt:'',
  primaryLabel:'',
  primaryTo:'/menu',
  secondaryLabel:'',
  secondaryTo:'',
  active:true,
  sortOrder:0,
};

/**
 * Homepage hero. The copy used to be three objects in HomePage.tsx, so a
 * festival headline was a code change and a deploy. The storefront reads these
 * from /hero-slides and keeps its built-in slides only as a fallback.
 *
 * MANAGER-only: the hero is site-wide, and it is the first thing every customer
 * sees.
 */
function SliderPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [slides,setSlides]=useState<ApiHeroSlide[]>([]);
  const [form,setForm]=useState({...emptySlide});
  const [editing,setEditing]=useState<ApiHeroSlide|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [busy,setBusy]=useState(false);

  const load=async()=>{try{setSlides((await adminHeroSlides(token)).slides);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token]);

  // A new slide belongs at the end of the carousel. Without this the form's
  // default 0 ties with the first slide and, on equal sortOrder, the tie-break
  // put the newcomer in front of the hero everyone already approved.
  const nextOrder=slides.reduce((max,slide)=>Math.max(max,slide.sortOrder+1),0);
  useEffect(()=>{if(!editing)setForm(current=>({...current,sortOrder:nextOrder}));},[nextOrder,editing]);

  const reset=()=>{setEditing(null);setForm({...emptySlide});setFormOpen(false);};
  const startEdit=(slide:ApiHeroSlide)=>{
    setEditing(slide);setFormOpen(true);
    setForm({
      layout:slide.layout,eyebrow:slide.eyebrow,title:slide.title,copy:slide.copy,
      eyebrowKm:slide.eyebrowKm??'',titleKm:slide.titleKm??'',copyKm:slide.copyKm??'',
      primaryLabelKm:slide.primaryLabelKm??'',secondaryLabelKm:slide.secondaryLabelKm??'',
      image:slide.image??'',imageAlt:slide.imageAlt??'',
      primaryLabel:slide.primaryLabel,primaryTo:slide.primaryTo,
      secondaryLabel:slide.secondaryLabel??'',secondaryTo:slide.secondaryTo??'',
      active:slide.active,sortOrder:slide.sortOrder,
    });
  };

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      const body:HeroSlideInput={
        layout:form.layout,
        eyebrow:form.eyebrow.trim(),
        title:form.title.trim(),
        copy:form.copy.trim(),
        eyebrowKm:form.eyebrowKm.trim()||null,
        titleKm:form.titleKm.trim()||null,
        copyKm:form.copyKm.trim()||null,
        primaryLabelKm:form.primaryLabelKm.trim()||null,
        secondaryLabelKm:form.secondaryLabelKm.trim()||null,
        image:form.image.trim()||null,
        imageAlt:form.imageAlt.trim()||null,
        primaryLabel:form.primaryLabel.trim(),
        primaryTo:form.primaryTo.trim(),
        secondaryLabel:form.secondaryLabel.trim()||null,
        secondaryTo:form.secondaryTo.trim()||null,
        active:form.active,
        sortOrder:form.sortOrder,
      };
      if(editing)await adminUpdateHeroSlide(token,editing.id,body);
      else await adminCreateHeroSlide(token,body);
      reset();await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const toggle=async(slide:ApiHeroSlide)=>{
    setBusy(true);onError(null);
    try{await adminUpdateHeroSlide(token,slide.id,{active:!slide.active});await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const remove=async(slide:ApiHeroSlide)=>{
    if(!confirm('Delete the slide "'+(slide.eyebrow||slide.title)+'"?'))return;
    setBusy(true);onError(null);
    try{await adminDeleteHeroSlide(token,slide.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  // Reordering writes the whole order in one request. The row moves immediately
  // (a drag that only snaps back after a round trip feels broken), then the
  // server's answer replaces the local list so the two cannot disagree.
  const [dragIndex,setDragIndex]=useState<number|null>(null);
  const [overIndex,setOverIndex]=useState<number|null>(null);
  const persistOrder=async(next:ApiHeroSlide[])=>{
    setSlides(next);onError(null);
    try{setSlides((await adminReorderHeroSlides(token,next.map(slide=>slide.id))).slides);}
    catch(e){onError(errorText(e));await load();}
  };
  const move=async(from:number,to:number)=>{
    if(to<0||to>=slides.length||from===to)return;
    const next=[...slides];
    const [moved]=next.splice(from,1);
    next.splice(to,0,moved);
    await persistOrder(next);
  };

  return <section className="admin__panel">
    <div className="admin__panel-head">
      <h2>Homepage slider</h2>
      <p>{slides.length} slides · {slides.filter(s=>s.active).length} showing. The storefront shows them in this order and falls back to its built-in slides if none are active.</p>
      <button className="btn btn--primary btn--sm admin__add" onClick={()=>{setEditing(null);setForm({...emptySlide});setFormOpen(true);}}>Add slide</button>
    </div>
    {formOpen?<Drawer
      title={editing?'Edit slide':'Add a slide'}
      onClose={reset}
      footer={<>
        <button className="btn btn--primary btn--sm" disabled={busy||!form.eyebrow.trim()||!form.title.trim()||!form.copy.trim()||!form.primaryLabel.trim()||!form.primaryTo.trim()} onClick={save}>
          {editing?'Save slide':'Add slide'}
        </button>
        <button className="btn btn--outline btn--sm" onClick={reset}>Cancel</button>
      </>}
    >
      <div className="admin__form">
        <label>Layout
          <select value={form.layout} onChange={e=>setForm({...form,layout:e.target.value as ApiHeroSlide['layout']})}>
            {(['split','cover','brand'] as const).map(layout=><option key={layout} value={layout}>{layout}</option>)}
          </select>
        </label>
        <label>Order
          <input type="number" min={0} max={999} value={form.sortOrder} onChange={e=>setForm({...form,sortOrder:Number(e.target.value)})}/>
        </label>
        <p className="admin__muted admin__hint">{LAYOUT_HINTS[form.layout]}</p>
        <label>Eyebrow<input value={form.eyebrow} onChange={e=>setForm({...form,eyebrow:e.target.value})} placeholder="Delivery or pickup"/></label>
        <label className="admin__wide">Headline
          <textarea rows={2} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder={'However\nYou like it'}/>
        </label>
        <p className="admin__muted admin__hint">One line per headline line — the storefront animates them word by word.</p>
        <p className="admin__muted admin__hint">Khmer: the fields below are optional and fall back to the English line by line.</p>
        <label className="admin__wide">Copy
          <textarea rows={3} value={form.copy} onChange={e=>setForm({...form,copy:e.target.value})}/>
        </label>
        {/* Khmer copy sits next to the English it replaces, in the same order.
            Each box is optional and falls back on its own. */}
        <label className="admin__wide">Eyebrow in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.eyebrowKm} onChange={e=>setForm({...form,eyebrowKm:e.target.value})} placeholder="ឧ. ដឹកជញ្ជូន ឬមកយក"/>
        </label>
        <label className="admin__wide">Headline in Khmer <span className="admin__optional">optional</span>
          <textarea lang="km" className="admin__km" rows={2} value={form.titleKm} onChange={e=>setForm({...form,titleKm:e.target.value})} placeholder={'ឧ. តាមចិត្ត\nអ្នក'}/>
        </label>
        <label className="admin__wide">Copy in Khmer <span className="admin__optional">optional</span>
          <textarea lang="km" className="admin__km" rows={3} value={form.copyKm} onChange={e=>setForm({...form,copyKm:e.target.value})}/>
        </label>
        <label>Primary button in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.primaryLabelKm} onChange={e=>setForm({...form,primaryLabelKm:e.target.value})} placeholder="ឧ. កុម្ម៉ង់ឥឡូវ"/>
        </label>
        <label>Secondary button in Khmer <span className="admin__optional">optional</span>
          <input lang="km" className="admin__km" value={form.secondaryLabelKm} onChange={e=>setForm({...form,secondaryLabelKm:e.target.value})} placeholder="ឧ. តាមដានការកុម្ម៉ង់"/>
        </label>
        <label>Photo<input value={form.image} onChange={e=>setForm({...form,image:e.target.value})} placeholder="/branding/chefs-table.png or https://…"/></label>
        <ImageUpload token={token} label="Upload a photo" aspect={16/9} frameLabel="Homepage hero" onError={onError} onUploaded={url=>setForm(current=>({...current,image:url}))}/>
        <label>Photo description<input value={form.imageAlt} onChange={e=>setForm({...form,imageAlt:e.target.value})} placeholder="What the photo shows (screen readers)"/></label>
        <label>Primary button<input value={form.primaryLabel} onChange={e=>setForm({...form,primaryLabel:e.target.value})} placeholder="Order now"/></label>
        <label>Primary link<input value={form.primaryTo} onChange={e=>setForm({...form,primaryTo:e.target.value})} placeholder="/menu"/></label>
        <label>Secondary button<input value={form.secondaryLabel} onChange={e=>setForm({...form,secondaryLabel:e.target.value})} placeholder="Track an order (optional)"/></label>
        <label>Secondary link<input value={form.secondaryTo} onChange={e=>setForm({...form,secondaryTo:e.target.value})} placeholder="/orders (optional)"/></label>
        <label className="admin__check"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/> Show on the site</label>
        <p className="admin__muted admin__hint">Photos live in <code>frontend/public/branding/</code>, so <code>/branding/&lt;file&gt;.png</code> works without an upload; an absolute <code>https://</code> URL also works.</p>
      </div>
    </Drawer>:null}
    <p className="admin__muted admin__hint">Drag a row, or use the arrows, to change the order the slides appear in. The storefront follows this list.</p>
    <table className="admin__table admin__table--sortable">
      <thead><tr><th aria-label="Reorder"/><th>Photo</th><th>Slide</th><th>Layout</th><th>Order</th><th>Showing</th><th/></tr></thead>
      <tbody>
        {slides.map((slide,index)=>(
          <tr
            key={slide.id}
            className={(slide.active?'':'is-hidden')
              +(dragIndex===index?' is-dragging':'')
              +(overIndex===index&&dragIndex!==null&&dragIndex!==index?' is-drop-target':'')}
            draggable
            onDragStart={event=>{
              setDragIndex(index);
              // The index travels in the drag payload as well as in state: a drop
              // can arrive before React has re-rendered with the new dragIndex.
              event.dataTransfer.setData('text/plain',String(index));
              event.dataTransfer.effectAllowed='move';
            }}
            onDragOver={event=>{event.preventDefault();setOverIndex(index);}}
            onDragLeave={()=>setOverIndex(current=>current===index?null:current)}
            onDrop={event=>{
              event.preventDefault();
              const raw=event.dataTransfer.getData('text/plain');
              const from=raw!==''&&Number.isInteger(Number(raw))?Number(raw):dragIndex;
              if(from!==null)void move(from,index);
              setDragIndex(null);setOverIndex(null);
            }}
            onDragEnd={()=>{setDragIndex(null);setOverIndex(null);}}
          >
            <td className="admin__row-handle" aria-hidden="true">⋮⋮</td>
            <td>{slide.image
              ? <img className="admin__thumb" src={mediaUrl(slide.image)??''} alt=""/>
              : <span className="admin__muted">none</span>}</td>
            <td>
              <strong>{slide.eyebrow}</strong>
              <br/><span className="admin__muted">{slide.title.split('\n').join(' / ')}</span>
            </td>
            <td>{slide.layout}</td>
            <td>{slide.sortOrder}</td>
            <td><button className={'admin__pill '+(slide.active?'is-on':'is-off')} disabled={busy} onClick={()=>toggle(slide)}>{slide.active?'Live':'Off'}</button></td>
            <td className="admin__row-actions">
              {/* Drag is not reachable by keyboard, so the same move is also a
                  pair of buttons. */}
              <button onClick={()=>void move(index,index-1)} disabled={index===0} aria-label={`Move ${slide.eyebrow} up`}>↑</button>
              <button onClick={()=>void move(index,index+1)} disabled={index===slides.length-1} aria-label={`Move ${slide.eyebrow} down`}>↓</button>
              <button onClick={()=>startEdit(slide)}>Edit</button>
              <button onClick={()=>remove(slide)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {!slides.length?<p className="admin__muted">No slides yet — the homepage is using its built-in three.</p>:null}
  </section>;
}

// ---------- Activity ----------

const ENTITY_LABELS:Record<string,string>={item:'dish',category:'category',store:'branch',slide:'slide',staff:'person'};

/**
 * Who changed what, newest first.
 *
 * Order status changes are not here — they belong to the order and show in its
 * detail modal, next to the lines they moved. This is the shop's configuration:
 * prices, dish visibility, branches, the hero and staff accounts.
 */
function ActivityPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [entries,setEntries]=useState<AuditEntry[]|null>(null);
  const [entity,setEntity]=useState('');

  useEffect(()=>{
    let alive=true;
    adminAudit(token,200)
      .then(r=>{if(alive)setEntries(r.entries);})
      .catch(e=>{if(alive){onError(errorText(e));setEntries([]);}});
    return ()=>{alive=false;};
  },[token]);

  const shown=(entries??[]).filter(entry=>!entity||entry.entity===entity);

  return <section className="admin__panel">
    <div className="admin__panel-head">
      <h2>Activity</h2>
      <p>The last 200 changes to the shop's configuration, with who made them. Order status changes appear in the order's own History.</p>
    </div>
    <div className="admin__toolbar">
      <label>Show
        <select value={entity} onChange={e=>setEntity(e.target.value)}>
          <option value="">Everything</option>
          {Object.keys(ENTITY_LABELS).map(key=><option key={key} value={key}>{ENTITY_LABELS[key]}</option>)}
        </select>
      </label>
      <span>{entries===null?'loading…':`${shown.length} shown`}</span>
    </div>
    <table className="admin__table">
      <thead><tr><th>When</th><th>Who</th><th>What</th><th>Change</th></tr></thead>
      <tbody>
        {shown.map(entry=>(
          <tr key={entry.id}>
            <td className="admin__muted">{stamp(entry.createdAt)}</td>
            <td>{entry.actorName}<br/><span className="admin__muted">{entry.actorRole.toLowerCase()}</span></td>
            <td><span className={'admin__status is-'+(entry.action==='delete'?'cancelled':'confirmed')}>{entry.action}</span>{' '}
              {ENTITY_LABELS[entry.entity]??entry.entity}</td>
            <td>{entry.summary}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {entries&&!shown.length
      ?<p className="admin__muted">{entries.length?'Nothing of that kind yet.':'Nothing recorded yet. Edits made in this panel will appear here.'}</p>
      :null}
  </section>;
}
