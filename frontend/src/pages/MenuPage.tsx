import {useEffect,useMemo,useRef,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {Input} from '../components/ui/Input';
import {MenuCard,type Dish} from '../components/menu/MenuCard';
import {ProductDetails} from '../components/menu/ProductDetails';
import {getMenu,ApiError,type ApiCategory,type ApiItem} from '../lib/api';
import {useI18n} from '../lib/i18n';
import {localizedName,localizedDescription,fill,type Lang} from '../lib/strings';
import './MenuPage.css';

/**
 * The menu, read from GET /api/menu.
 *
 * The list is *sectioned by category* and the category bar is sticky under the
 * site header. That replaces the old behaviour, where a category pill filtered
 * the grid: on a phone, filtering meant every tap wiped the list and moved the
 * scroll position, and there was no way to see where one category ended.
 *
 * Now:
 * - the bar sticks below the header (`--site-header-h`, measured by Header.tsx)
 * - tapping a pill scrolls to that section
 * - scrolling updates the active pill (scroll-spy), and the pill row slides so
 *   the active one stays visible
 * - `?category=<slug>` deep-links straight to a section; the homepage rail uses it
 * - search still filters, and sections with no matches disappear
 */
const toDish = (item: ApiItem, lang: Lang): Dish => ({
  id: item.id,
  name: localizedName(item, lang),
  // The eyebrow is the category, so it has to speak the same language as the
  // dish it labels.
  category: localizedName({name: item.category.name, nameKm: item.category.nameKm}, lang),
  price: item.priceCents / 100,
  description: localizedDescription(item, lang),
  imageUrl: item.imageUrl,
});

type Group = {category: ApiCategory; items: ApiItem[]};

export function MenuPage(){
 const {lang,t}=useI18n();
 const [params,setParams]=useSearchParams();
 const [items,setItems]=useState<ApiItem[]|null>(null);
 const [categories,setCategories]=useState<ApiCategory[]>([]);
 const [error,setError]=useState<string|null>(null);
 const [searchTerm,setSearchTerm]=useState('');
 const [selected,setSelected]=useState<Dish|null>(null);
 const [activeSlug,setActiveSlug]=useState<string|null>(params.get('category'));
 const barRef=useRef<HTMLDivElement|null>(null);

 useEffect(()=>{
  let alive=true;
  getMenu()
   .then(data=>{if(!alive)return;setItems(data.items);setCategories(data.categories);})
   .catch((e:unknown)=>{
    if(!alive)return;
    setError(e instanceof ApiError&&e.status===0
      ?'The menu service is not reachable. Start the API with `npm run dev` in backend/.'
      :'The menu could not be loaded.');
   });
  return ()=>{alive=false;};
 },[]);

 const groups=useMemo<Group[]>(()=>{
  const term=searchTerm.trim().toLowerCase();
  return categories
   .map(category=>({
    category,
    items:(items??[]).filter(item=>{
      if(item.category.slug!==category.slug)return false;
      if(!term)return true;
      // Search both languages: a customer typing ត្រី while the site is in English
      // still expects the dish to appear, and vice versa.
      const haystack=[item.name,item.description,item.nameKm,item.descriptionKm]
        .filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(term);
    }),
   }))
   .filter(group=>group.items.length>0);
 },[items,categories,searchTerm]);

 // Identifies the set of sections currently on the page, so the scroll listener
 // below is not torn down and rebuilt on every keystroke.
 const sectionKey=groups.map(group=>group.category.slug).join(',');

 /** Pixels the sticky header plus the sticky category bar occupy. */
 const stickyOffset=()=>{
  const header=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--site-header-h'),10)||72;
  const bar=barRef.current?.getBoundingClientRect().height??56;
  return header+bar;
 };

 const jumpTo=(slug:string|null)=>{
  setActiveSlug(slug);
  if(slug){params.set('category',slug);setParams(params,{replace:true});}
  else{params.delete('category');setParams(params,{replace:true});}
  const target=slug?document.getElementById('cat-'+slug):document.getElementById('menu-sections');
  // `scroll-margin-top` on the section already clears the sticky bars, so a
  // plain scrollIntoView lands in the right place.
  target?.scrollIntoView({behavior:'smooth',block:'start'});
 };

 // Scroll-spy: the active section is the last one whose heading has passed under
 // the sticky bars.
 useEffect(()=>{
  if(!groups.length)return;
  let frame=0;
  const measure=()=>{
    frame=0;
    const offset=stickyOffset()+8;
    let current=groups[0].category.slug;
    for(const group of groups){
      const element=document.getElementById('cat-'+group.category.slug);
      if(!element)continue;
      if(element.getBoundingClientRect().top-offset<=0)current=group.category.slug;
      else break;
    }
    // At the very bottom the last section may never reach the top; the loop
    // already picks the closest one, which is what we want.
    setActiveSlug(previous=>previous===current?previous:current);
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(measure);};
  measure();
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  return ()=>{
    window.removeEventListener('scroll',onScroll);
    window.removeEventListener('resize',onScroll);
    if(frame)window.cancelAnimationFrame(frame);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[sectionKey]);

 // Keep the active pill inside the visible part of the horizontal pill row.
 // Done by hand: scrollIntoView() on the pill would also scroll the page.
 useEffect(()=>{
  const row=barRef.current;
  if(!row||!activeSlug)return;
  const pill=row.querySelector<HTMLElement>(`[data-slug="${activeSlug}"]`);
  if(!pill)return;
  const target=pill.offsetLeft-row.clientWidth/2+pill.clientWidth/2;
  row.scrollTo({left:Math.max(0,target),behavior:'smooth'});
 },[activeSlug]);

 // Deep link: /menu?category=slug arrives before the sections exist, so scroll
 // once the data has rendered.
 useEffect(()=>{
  const slug=params.get('category');
  if(!slug||!groups.length)return;
  const element=document.getElementById('cat-'+slug);
  if(element){
   // Instant, not smooth: this is a landing position, not a navigation.
   window.scrollTo({top:element.getBoundingClientRect().top+window.scrollY-stickyOffset(),behavior:'auto'});
  }
  // Only on first render of the sections.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[sectionKey]);

 const totalShown=groups.reduce((sum,group)=>sum+group.items.length,0);

 // A category with no dishes renders a pill that jumps to a section that is not
 // on the page (`groups` drops empty sections), so it reads as an active filter
 // that does nothing. Build the pill row from categories that actually have
 // dishes — deliberately not from `groups`, so typing in the search box cannot
 // shrink the row out from under the user.
 const catsWithItems=useMemo(()=>{
  const withItems=new Set((items??[]).map(item=>item.category.slug));
  return categories.filter(category=>withItems.has(category.slug));
 },[items,categories]);

 return <div className="menu-page"><div className="container">
  <div className="page-heading">
   <span className="eyebrow">{t('menuEyebrow')}</span>
   <h1>{t('menuTitle')}</h1>
   <p>{items?fill(t('menuCount'),{dishes:items.length,categories:catsWithItems.length}):t('menuLoading')}</p>
  </div>

  <div className="menu__controls">
   <Input type="search" label={t('searchLabel')} placeholder={t('searchPlaceholder')} value={searchTerm} onChange={e=>setSearchTerm(e.target.value)}/>
  </div>

  {error?<div className="empty-state"><h2>Menu unavailable</h2><p>{error}</p><button className="btn btn--outline" onClick={()=>window.location.reload()}>Try again</button></div>:null}

  {!error&&items===null?<>
   <p className="sr-only" role="status">Loading the menu…</p>
   <div className="menu__grid" aria-hidden="true">
    {Array.from({length:8}).map((_,index)=><div className="dish-card is-skeleton" key={index}><div className="skeleton skeleton--art"/><div className="dish-content"><div className="skeleton skeleton--line"/><div className="skeleton skeleton--line is-short"/></div></div>)}
   </div>
  </>:null}

  {!error&&items!==null?<>
   {/* Sticky category bar. */}
   <div className="menu__categories" role="tablist" aria-label={t('menuCategoriesAria')} ref={barRef}>
    <button
     role="tab"
     aria-selected={activeSlug===null}
     className={'category-btn '+(activeSlug===null?'active':'')}
     data-slug="all"
     onClick={()=>jumpTo(null)}
    >{t('allItems')}</button>
    {catsWithItems.map(category=>(
     <button
      key={category.id}
      role="tab"
      aria-selected={activeSlug===category.slug}
      className={'category-btn '+(activeSlug===category.slug?'active':'')}
      data-slug={category.slug}
      onClick={()=>jumpTo(category.slug)}
     >{localizedName({name:category.name,nameKm:category.nameKm},lang)}</button>
    ))}
   </div>

   <p className="results-count" role="status">
    {fill(t('dishesShown'),{count:totalShown})
    }{searchTerm?` ${fill(t('matchingSearch'),{term:searchTerm})}`:''}
   </p>

   <div id="menu-sections">
    {groups.map(group=><section className="menu__section" id={'cat-'+group.category.slug} key={group.category.id}>
     <h2 className="menu__section-title">
      {localizedName({name:group.category.name,nameKm:group.category.nameKm},lang)}
      <span>{group.items.length}</span>
     </h2>
     <div className="menu__grid">
      {group.items.map(item=><MenuCard key={item.id} item={toDish(item,lang)} onDetails={setSelected}/>)}
     </div>
    </section>)}
   </div>

   {!groups.length?<div className="empty-state"><h2>{t('noDishesTitle')}</h2><p>{t('noDishesBody')}</p>
    <button className="btn btn--outline" onClick={()=>setSearchTerm('')}>{t('clearSearch')}</button></div>:null}
  </>:null}

  {selected?<ProductDetails item={selected} onClose={()=>setSelected(null)}/>:null}
 </div></div>;
}
