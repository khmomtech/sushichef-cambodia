import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {Modal} from '../components/ui/Modal';
import {BrandLogo} from '../components/branding/BrandLogo';
import {
  adminSession,adminSummary,adminCategories,adminCreateCategory,adminUpdateCategory,adminDeleteCategory,
  adminItems,adminCreateItem,adminUpdateItem,adminDeleteItem,
  adminStores,adminCreateStore,adminUpdateStore,adminDeleteStore,
  adminOrders,adminSetOrderStatus,
  adminPageArt,adminCreateArt,adminUpdateArt,adminDeleteArt,
  mediaUrl,
  ApiError,
  API_BASE,
  type AdminCategory,type AdminItem,type AdminOrder,type AdminArt,type StoreRow,
} from '../lib/api';
import {PageArtMotif} from '../components/branding/Motifs';
import './AdminPage.css';

/**
 * Admin panel.
 *
 * Every number and every row here is read from the API, and every button calls a
 * real endpoint — there is no local sample state, because a management screen
 * that edits nothing is worse than no screen.
 *
 * The token is held in sessionStorage: it survives a refresh of this tab, and is
 * gone when the tab closes, so it is not sitting in localStorage indefinitely.
 */

const TOKEN_KEY='sushichef.admin.token';

/**
 * Back-office chrome.
 *
 * The panel used to render inside the customer page — identical header, cart,
 * footer and seasonal art. A staff tool is a different product, so it now owns
 * its bar: the same brand mark (so nobody wonders which site they are on), a way
 * back to the storefront, and Lock. The storefront link is on the sign-in screen
 * too — with the customer header gone, that would otherwise be a dead end.
 */
function AdminTopBar({onLock}:{onLock?:()=>void}){
  return <header className="admin__top">
    <div className="container admin__top-inner">
      <Link to="/" className="admin__brand" aria-label="Sushi Chef Cambodia storefront">
        <BrandLogo/>
        <span className="admin__badge">Back office</span>
      </Link>
      <div className="admin__top-actions">
        <Link to="/" className="admin__top-link">View storefront ↗</Link>
        {onLock?<button className="btn btn--outline btn--sm" onClick={onLock}>Lock</button>:null}
      </div>
    </div>
  </header>;
}

const money=(cents:number)=>'$'+(cents/100).toFixed(2);

function errorText(e:unknown):string{
  if(e instanceof ApiError){
    switch(e.code){
      case 'admin_disabled': return 'The admin API is disabled. Set ADMIN_TOKEN (16+ characters) in backend/.env and restart the server.';
      case 'unauthorized': return 'That token was rejected.';
      case 'slug_taken': return 'Another category already uses that slug.';
      case 'category_not_empty': return 'That category still has dishes. Move or delete them first.';
      case 'item_in_orders': return 'This dish appears on past orders, so it is hidden rather than deleted — use the Available toggle.';
      case 'store_has_orders': return 'That branch has orders against it and cannot be deleted.';
      case 'too_late_to_cancel': return 'This order is already in the kitchen and can no longer be cancelled.';
      case 'invalid_status_for_mode': return 'That status does not belong to this order type (pickup vs delivery).';
      case 'network_error': return e.message;
      default: return e.code.replace(/_/g,' ');
    }
  }
  return 'Something went wrong.';
}

type Tab='items'|'categories'|'branches'|'orders'|'art';

export function AdminPage(){
  const [token,setToken]=useState(()=>sessionStorage.getItem(TOKEN_KEY)??'');
  const [draftToken,setDraftToken]=useState('');
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [authed,setAuthed]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [tab,setTab]=useState<Tab>('items');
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

  // Ask the API whether the surface is even switched on, so a wrong token is not
  // confused with a server that has no ADMIN_TOKEN.
  useEffect(()=>{
    let alive=true;
    adminSession(token||undefined)
      .then(s=>{
        if(!alive)return;
        setEnabled(s.enabled);setUnreachable(false);setAuthed(s.authenticated);
        if(!s.authenticated&&token)setNotice('That token was rejected.');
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

  const unlock=()=>{
    const value=draftToken.trim();
    if(!value)return;
    sessionStorage.setItem(TOKEN_KEY,value);
    setNotice(null);
    setToken(value);
    setDraftToken('');
  };

  const lock=()=>{sessionStorage.removeItem(TOKEN_KEY);setToken('');setAuthed(false);};

  // A back-office tab should not sit in the same history label as the shop.
  useEffect(()=>{
    const previous=document.title;
    document.title='Admin — Sushi Chef Cambodia';
    return ()=>{document.title=previous;};
  },[]);

  if(!authed){
    return <div className="admin admin--gate-page">
      <AdminTopBar/>
      <div className="container admin__gate">
      <span className="eyebrow">Staff only</span>
      <h1>Admin</h1>
      <p>Management for the menu, branches and orders. The panel writes to the same database the storefront reads.</p>
      {unreachable?<p className="admin__warn" role="alert">
        Cannot reach the API at <code>{API_BASE}</code> — it may be restarting. Your saved token has not been discarded.{' '}
        <button type="button" className="btn btn--outline btn--sm" onClick={()=>{setNotice(null);setProbeKey(k=>k+1);}}>Retry</button>
      </p>:null}
      {enabled===false?<p className="admin__warn">The admin API is disabled on the server. Set <code>ADMIN_TOKEN</code> (16+ characters) in <code>backend/.env</code> and restart it.</p>:null}
      <form onSubmit={e=>{e.preventDefault();unlock();}} className="admin__gate-form">
        <label htmlFor="admin-token">Admin token</label>
        <input id="admin-token" type="password" autoComplete="off" value={draftToken} onChange={e=>setDraftToken(e.target.value)} placeholder="x-admin-token value"/>
        <button className="btn btn--primary btn--md" type="submit">Unlock</button>
      </form>
      {notice?<p className="admin__warn" role="alert">{notice}</p>:null}
      </div>
    </div>;
  }

  return <div className="admin">
    <AdminTopBar onLock={lock}/>
    <div className="container admin__shell">
      <nav className="admin__tabs" aria-label="Admin sections">
        {(['items','categories','branches','orders','art'] as const).map(name=>
          <button key={name} className={'admin__tab '+(tab===name?'is-active':'')} aria-current={tab===name} onClick={()=>setTab(name)}>
            {name[0].toUpperCase()+name.slice(1)}
          </button>)}
      </nav>
      <div className="admin__content">
        {/* The top bar already says "Back office" and the panel has its own
            heading, so a third "Admin" title was just a band of empty space.
            Keep an h1 for screen readers and outline order. */}
        <h1 className="sr-only">Admin — {tab[0].toUpperCase()+tab.slice(1)}</h1>
        {notice?<p className="admin__warn" role="alert">
          {notice}{' '}
          <button type="button" className="btn btn--outline btn--sm" onClick={()=>{setNotice(null);setReloadKey(k=>k+1);}}>Retry</button>
        </p>:null}
        {tab==='items'?<ItemsPanel key={`items-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {tab==='categories'?<CategoriesPanel key={`categories-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {tab==='branches'?<BranchesPanel key={`branches-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {tab==='orders'?<OrdersPanel key={`orders-${reloadKey}`} token={token} onError={setNotice}/>:null}
        {tab==='art'?<ArtPanel key={`art-${reloadKey}`} token={token} onError={setNotice}/>:null}
      </div>
    </div>
  </div>;
}

// ---------- Items ----------

const EMPTY_ITEM={name:'',description:'',price:'',categoryId:'',pieces:'',available:true,imageUrl:''};

function ItemsPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [items,setItems]=useState<AdminItem[]>([]);
  const [categories,setCategories]=useState<AdminCategory[]>([]);
  const [summary,setSummary]=useState<{items:number;available:number}|null>(null);
  const [query,setQuery]=useState('');
  const [form,setForm]=useState({...EMPTY_ITEM});
  const [editing,setEditing]=useState<AdminItem|null>(null);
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

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      const payload={
        name:form.name.trim(),
        description:form.description.trim(),
        priceCents:Math.round(Number(form.price||'0')*100),
        categoryId:form.categoryId,
        pieces:form.pieces?Number(form.pieces):null,
        available:form.available,
        // Empty string means "no photo", which the API stores as null.
        imageUrl:form.imageUrl.trim()||null,
      };
      if(editing)await adminUpdateItem(token,editing.id,payload);
      else await adminCreateItem(token,payload);
      setForm({...EMPTY_ITEM});setEditing(null);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const startEdit=(item:AdminItem)=>{
    setEditing(item);
    setForm({name:item.name,description:item.description,price:(item.priceCents/100).toFixed(2),categoryId:item.categoryId,pieces:item.pieces?String(item.pieces):'',available:item.available,imageUrl:item.imageUrl??''});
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
    </div>

    <div className="admin__card">
      <h3>{editing?`Edit ${editing.name}`:'Add a dish'}</h3>
      <div className="admin__form">
        <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>Description<input value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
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
        <p className="admin__muted admin__hint">Leave empty and the card shows the category illustration. A mirrored photo lives at <code>/menu/&lt;code&gt;.png</code>; any absolute <code>https://</code> image also works.</p>
        {form.imageUrl.trim()?<img className="admin__thumb is-large" src={mediaUrl(form.imageUrl.trim())??''} alt="Photo preview" onError={e=>{e.currentTarget.style.opacity='0.25';}}/>:null}
        <label className="admin__check"><input type="checkbox" checked={form.available} onChange={e=>setForm({...form,available:e.target.checked})}/> Visible on the site</label>
      </div>
      <div className="admin__actions">
        <button className="btn btn--primary btn--sm" disabled={busy||!form.name||!form.categoryId||form.price===''} onClick={save}>{editing?'Save changes':'Add dish'}</button>
        {editing?<button className="btn btn--outline btn--sm" onClick={()=>{setEditing(null);setForm({...EMPTY_ITEM});}}>Cancel</button>:null}
      </div>
    </div>

    <div className="admin__toolbar">
      <input placeholder="Filter by name" value={query} onChange={e=>setQuery(e.target.value)}/>
      <span>{visible.length} shown</span>
    </div>

    <table className="admin__table">
      <thead><tr><th>Photo</th><th>Dish</th><th>Category</th><th>Price</th><th>Visible</th><th/></tr></thead>
      <tbody>
        {visible.map(item=>(
          <tr key={item.id} className={item.available?'':'is-hidden'}>
            <td>{item.imageUrl?<img className="admin__thumb" src={mediaUrl(item.imageUrl)??''} alt={item.name} loading="lazy"/>:<span className="admin__muted">none</span>}</td>
            <td><strong>{item.name}</strong><br/><span className="admin__muted">{item.description}</span></td>
            <td>{categories.find(c=>c.id===item.categoryId)?.name??item.categoryId}</td>
            <td>{money(item.priceCents)}</td>
            <td><button className="admin__pill" onClick={()=>toggleAvailable(item)} disabled={busy}>{item.available?'Live':'Hidden'}</button></td>
            <td className="admin__row-actions">
              <button onClick={()=>startEdit(item)}>Edit</button>
              <button onClick={()=>remove(item)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {!visible.length?<p className="admin__muted">No dishes match.</p>:null}
  </section>;
}

// ---------- Categories ----------

function CategoriesPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [categories,setCategories]=useState<AdminCategory[]>([]);
  const [name,setName]=useState('');
  const [editing,setEditing]=useState<AdminCategory|null>(null);
  const [busy,setBusy]=useState(false);

  const load=async()=>{try{setCategories((await adminCategories(token)).categories);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token]);

  const save=async()=>{
    setBusy(true);onError(null);
    try{
      if(editing)await adminUpdateCategory(token,editing.id,{name:name.trim()});
      else await adminCreateCategory(token,{name:name.trim()});
      setName('');setEditing(null);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const remove=async(category:AdminCategory)=>{
    if(!confirm('Delete "'+category.name+'"? A category with dishes cannot be deleted.'))return;
    setBusy(true);onError(null);
    try{await adminDeleteCategory(token,category.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  return <section className="admin__panel">
    <div className="admin__panel-head"><h2>Categories</h2><p>{categories.length} categories — these drive the menu filters and the homepage rail.</p></div>
    <div className="admin__card">
      <h3>{editing?`Rename ${editing.name}`:'Add a category'}</h3>
      <div className="admin__form">
        <label>Name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Sashimi"/></label>
      </div>
      <div className="admin__actions">
        <button className="btn btn--primary btn--sm" disabled={busy||!name.trim()} onClick={save}>{editing?'Save':'Add category'}</button>
        {editing?<button className="btn btn--outline btn--sm" onClick={()=>{setEditing(null);setName('');}}>Cancel</button>:null}
      </div>
    </div>
    <table className="admin__table">
      <thead><tr><th>Category</th><th>Slug</th><th>Dishes</th><th/></tr></thead>
      <tbody>
        {categories.map(c=>(
          <tr key={c.id}>
            <td><strong>{c.name}</strong></td>
            <td><code>{c.slug}</code></td>
            <td>{c.itemCount}</td>
            <td className="admin__row-actions">
              <button onClick={()=>{setEditing(c);setName(c.name);}}>Rename</button>
              <button onClick={()=>remove(c)} className="is-danger">Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>;
}

// ---------- Branches ----------

const emptyStore={name:'',city:'Phnom Penh',address:'',phone:'',hours:'11:00–22:00',openMinutes:660,closeMinutes:1320,lastOrderMinutes:1290,isDefault:false,latText:'',lngText:''};

function BranchesPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [stores,setStores]=useState<StoreRow[]>([]);
  const [form,setForm]=useState({...emptyStore});
  const [editing,setEditing]=useState<StoreRow|null>(null);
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
      const payload={...rest,phone:rest.phone||null,hours:rest.hours||null,lat,lng};
      if(editing)await adminUpdateStore(token,editing.id,payload);
      else await adminCreateStore(token,payload);
      setForm({...emptyStore});setEditing(null);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const remove=async(store:StoreRow)=>{
    if(!confirm('Delete branch "'+store.name+'"?'))return;
    setBusy(true);onError(null);
    try{await adminDeleteStore(token,store.id);await load();}
    catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  return <section className="admin__panel">
    <div className="admin__panel-head"><h2>Branches</h2><p>{stores.length} branches. Opening hours decide when the app accepts orders.</p></div>
    <div className="admin__card">
      <h3>{editing?`Edit ${editing.name}`:'Add a branch'}</h3>
      <div className="admin__form">
        <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>City<input value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
        <label>Address<input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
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
      <div className="admin__actions">
        <button className="btn btn--primary btn--sm" disabled={busy||!form.name.trim()||!form.address.trim()} onClick={save}>{editing?'Save changes':'Add branch'}</button>
        {editing?<button className="btn btn--outline btn--sm" onClick={()=>{setEditing(null);setForm({...emptyStore});}}>Cancel</button>:null}
      </div>
    </div>
    <table className="admin__table">
      <thead><tr><th>Branch</th><th>Address</th><th>Pin</th><th>Hours</th><th>Default</th><th/></tr></thead>
      <tbody>
        {stores.map(s=>(
          <tr key={s.id}>
            <td><strong>{s.name}</strong><br/><span className="admin__muted">{s.city}</span></td>
            <td>{s.address}</td>
            <td>{s.lat!==null&&s.lng!==null?<span className="admin__coords">{s.lat.toFixed(5)}, {s.lng.toFixed(5)}</span>:<span className="admin__muted">no pin</span>}</td>
            <td>{s.hours??'—'}</td>
            <td>{s.isDefault?'Yes':'—'}</td>
            <td className="admin__row-actions">
              <button onClick={()=>{setEditing(s);setForm({name:s.name,city:s.city,address:s.address,phone:s.phone??'',hours:s.hours??'',openMinutes:s.openMinutes,closeMinutes:s.closeMinutes,lastOrderMinutes:s.lastOrderMinutes,isDefault:s.isDefault,latText:s.lat===null?'':String(s.lat),lngText:s.lng===null?'':String(s.lng)});}}>Edit</button>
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
const NEXT:Record<string,string[]>={CONFIRMED:['PREPARING','CANCELLED'],PREPARING:['READY'],READY:['DELIVERING','COMPLETED'],DELIVERING:['COMPLETED'],COMPLETED:[],CANCELLED:[]};

function OrdersPanel({token,onError}:{token:string;onError:(m:string|null)=>void}){
  const [orders,setOrders]=useState<AdminOrder[]>([]);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [open,setOpen]=useState<AdminOrder|null>(null);

  const load=async()=>{try{setOrders((await adminOrders(token,{status:status||undefined,limit:60})).orders);}catch(e){onError(errorText(e));}};
  useEffect(()=>{void load();},[token,status]);

  const set=(order:AdminOrder,next:string)=>{
    setBusy(true);onError(null);
    adminSetOrderStatus(token,order.id,next)
      .then(load)
      .catch(e=>onError(errorText(e)))
      .finally(()=>setBusy(false));
  };

  return <section className="admin__panel">
    <div className="admin__panel-head"><h2>Orders</h2><p>Newest first. Moving a status here pushes the same update the customer sees in the app.</p></div>
    <div className="admin__toolbar">
      <label>Status
        <select value={status} onChange={e=>setStatus(e.target.value)}>
          {STATUS_FILTERS.map(s=><option key={s} value={s}>{s||'All'}</option>)}
        </select>
      </label>
      <span>{orders.length} shown</span>
    </div>
    <table className="admin__table">
      <thead><tr><th>Code</th><th>Placed</th><th>Customer</th><th>Mode</th><th>Total</th><th>Status</th><th/></tr></thead>
      <tbody>
        {orders.map(o=>(
          <tr key={o.id}>
            <td><button className="admin__link" onClick={()=>setOpen(o)}>{o.code}</button></td>
            <td>{new Date(o.createdAt).toLocaleString()}</td>
            <td>{o.contactName}<br/><span className="admin__muted">{o.contactPhone}</span></td>
            <td>{o.mode}</td>
            <td>{money(o.totalCents)}</td>
            <td><span className={'admin__status is-'+o.status.toLowerCase()}>{o.status}</span></td>
            <td className="admin__row-actions">
              {(NEXT[o.status]??[]).map(next=><button key={next} disabled={busy} onClick={()=>set(o,next)} className={next==='CANCELLED'?'is-danger':''}>{next}</button>)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {!orders.length?<p className="admin__muted">No orders for this filter.</p>:null}

    {open?<Modal title={open.code} onClose={()=>setOpen(null)}>
      <p><strong>{open.contactName}</strong> · {open.contactPhone}</p>
      {open.address?<p>{open.address}</p>:null}
      {open.note?<p>Note: {open.note}</p>:null}
      <ul className="admin__order-items">
        {open.items.map((i,index)=><li key={index}>{i.quantity} × {i.name} <span className="admin__muted">{money(i.unitPriceCents)}</span></li>)}
      </ul>
      <p>Total <strong>{money(open.totalCents)}</strong> · {open.mode} · {open.store.name}</p>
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
      setForm({...emptyArt});setEditing(null);await load();
    }catch(e){onError(errorText(e));}finally{setBusy(false);}
  };

  const startEdit=(row:AdminArt)=>{
    setEditing(row);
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
    </div>

    <div className="admin__card">
      <h3>{editing?`Edit ${editing.title}`:'Add a decoration'}</h3>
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
      <div className="admin__actions">
        <button className="btn btn--primary btn--sm" disabled={busy||!form.title.trim()||!form.placements.length} onClick={save}>{editing?'Save changes':'Add decoration'}</button>
        {editing?<button className="btn btn--outline btn--sm" onClick={()=>{setEditing(null);setForm({...emptyArt});}}>Cancel</button>:null}
      </div>
    </div>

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
            <td><button className="admin__pill" onClick={()=>toggle(row)} disabled={busy}>{isLive(row)?'Live':'Off'}</button></td>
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
