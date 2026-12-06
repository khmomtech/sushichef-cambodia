import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {BrandIcon} from '../components/branding/BrandIcon';
import type {BrandIconName} from '../components/branding/iconAtlas';
import {MenuCard,type Dish} from '../components/menu/MenuCard';
import {ProductDetails} from '../components/menu/ProductDetails';
import {HeroSlider,type HeroSlide} from '../components/home/HeroSlider';
import {Split} from '../components/home/SplitText';
import {getMenu,getStores,getHeroSlides,mediaUrl,ApiError,type ApiCategory,type ApiItem,type ApiHeroSlide} from '../lib/api';
import {useI18n} from '../lib/i18n';
import {localized,localizedName,localizedDescription,type Lang} from '../lib/strings';
import './HomePage.css';

/**
 * Everything this page quotes about the restaurant — dish count, category count,
 * branch count, the featured dishes and the category rail — is fetched from the
 * API, which reads the same tables the admin panel writes to.
 *
 * Nothing falls back to a hardcoded sample: if the API is down the page says so
 * and hides the sections that would otherwise be invented.
 */
const toDish = (item: ApiItem, lang: Lang): Dish => ({
  id: item.id,
  name: localizedName(item, lang),
  category: item.category.name,
  price: item.priceCents / 100,
  description: localizedDescription(item, lang),
  // Real product photo when the kitchen has one; the card falls back to the
  // category illustration on its own when this is null.
  imageUrl: item.imageUrl,
});

function useHomeData(){
  const [items,setItems]=useState<ApiItem[]|null>(null);
  const [categories,setCategories]=useState<ApiCategory[]>([]);
  const [branches,setBranches]=useState<number|null>(null);
  const [slides,setSlides]=useState<ApiHeroSlide[]|null>(null);
  const [error,setError]=useState<string|null>(null);

  useEffect(()=>{
    let alive=true;
    // Independent requests: the branches figure should not disappear just
    // because the menu failed, and a hero that cannot load must not blank the
    // homepage (the built-in slides stay in that case).
    Promise.allSettled([getMenu(),getStores(),getHeroSlides()]).then(([menu,stores,art])=>{
      if(!alive)return;
      if(menu.status==='fulfilled'){
        setItems(menu.value.items);
        setCategories(menu.value.categories);
      }else{
        const reason=menu.reason;
        setError(reason instanceof ApiError&&reason.status===0
          ?'The menu service is not reachable. Start the API with `npm run dev` in backend/.'
          :'The menu could not be loaded.');
      }
      if(stores.status==='fulfilled')setBranches(stores.value.stores.length);
      if(art.status==='fulfilled')setSlides(art.value.slides);
    });
    return ()=>{alive=false;};
  },[]);

  return {items,categories,branches,error,slides};
}

const marquee=['Maki','Sashimi','Sushi Cake','Bento','Yakitori','Tempura','Salmon','California Roll'];

/** Category slugs come from the database, but the icon atlas is a fixed set, so
 *  anything unmatched falls back to the generic menu glyph rather than
 *  rendering an empty tile. Typing the map as BrandIconName means a typo here
 *  is a compile error rather than a blank square. */
const ICON_BY_SLUG: Record<string,BrandIconName>={'sushi':'sushi','maki':'maki','rolls':'maki','sashimi':'sashimi','tempura':'tempura','yakitori':'yakitori','ramen':'ramen','bento':'bento','drinks':'drinks','dessert':'dessert'};
function iconFor(slug:string):BrandIconName{
  if(ICON_BY_SLUG[slug])return ICON_BY_SLUG[slug];
  const key=Object.keys(ICON_BY_SLUG).find(k=>slug.includes(k));
  return key?ICON_BY_SLUG[key]:'menu';
}

/**
 * The three slides the storefront shipped with. They are the fallback when the
 * hero endpoint is empty or unreachable — a marketing API outage should not
 * leave the homepage without a hero — and the same copy now lives in the
 * database, editable from the admin Slider tab.
 */
function fallbackSlides(stats:{value:string;label:string}[]):HeroSlide[]{
  return [
    {
      id:'welcome',
      layout:'split',
      eyebrow:'Sushi Chef · Phnom Penh',
      title:['A little Japan','In your city'],
      copy:'Fresh sushi, rolls and warm Japanese dishes across Phnom Penh. Order now and collect, or have it delivered.',
      image:'/branding/chefs-table.png',
      imageAlt:'Salmon nigiri and California rolls on a slate plate',
      imageNote:'Brand photo · not a photo of an order placed here',
      primary:{label:'Order now',to:'/menu'},
      secondary:{label:'Explore menu',to:'/menu'},
    },
    {
      id:'brand',
      layout:'brand',
      eyebrow:'Live from the kitchen',
      title:['Rolled','For you'],
      copy:'The menu you see is the menu the kitchen is working from — prices, categories and availability all come from the same database.',
      // The image fills the right column; without it the slide was a large
      // empty purple field with the copy stranded on the left.
      image:'/branding/chefs-table.png',
      imageAlt:'Salmon nigiri and California rolls on a slate plate',
      stats,
      primary:{label:'See the menu',to:'/menu'},
      secondary:{label:'Find a branch',to:'/contact'},
    },
    {
      id:'order',
      layout:'cover',
      eyebrow:'Delivery or pickup',
      title:['However you like it'],
      copy:'Delivery inside Phnom Penh, or order ahead and collect from the branch you choose. Pay in cash when it arrives.',
      image:'/branding/chefs-table.png',
      primary:{label:'Start an order',to:'/menu'},
      secondary:{label:'Track an order',to:'/orders'},
    },
  ];
}

/** A stored slide, with the `brand` layout's figures injected from live data. */
function toHeroSlide(slide:ApiHeroSlide,stats:{value:string;label:string}[],lang:Lang):HeroSlide{
  return {
    id:slide.id,
    layout:slide.layout,
    // Each Khmer field falls back on its own, so a slide translated headline-
    // first still renders in full.
    eyebrow:localized(lang,slide.eyebrow,slide.eyebrowKm),
    title:localized(lang,slide.title,slide.titleKm).split('\n').map(line=>line.trim()).filter(Boolean),
    copy:localized(lang,slide.copy,slide.copyKm),
    // Uploaded photos live on the API (/uploads/…); /branding/ stays on the
    // storefront origin, which is why mediaUrl leaves that prefix alone.
    image:mediaUrl(slide.image)??undefined,
    imageAlt:slide.imageAlt??undefined,
    // The `brand` layout's figures are live numbers, never editable copy.
    stats:slide.layout==='brand'?stats:undefined,
    primary:{label:localized(lang,slide.primaryLabel,slide.primaryLabelKm),to:slide.primaryTo},
    secondary:slide.secondaryLabel&&slide.secondaryTo
      ?{label:localized(lang,slide.secondaryLabel,slide.secondaryLabelKm),to:slide.secondaryTo}
      :undefined,
  };
}

export function HomePage(){
  const {lang}=useI18n();
  const [selected,setSelected]=useState<Dish|null>(null);
  const {items,categories,branches,error,slides:apiSlides}=useHomeData();
  const featured=(items??[]).slice(0,4);

  // Every figure on the `brand` slide comes from the API. A slide with no data
  // yet shows a dash rather than a number nobody verified.
  const liveStats=[
    {value:items?String(items.length):'—',label:'dishes'},
    {value:categories.length?String(categories.length):'—',label:'categories'},
    {value:branches!==null?String(branches):'—',label:'branches'},
  ];
  const slides:HeroSlide[]=apiSlides&&apiSlides.length
    ?apiSlides.map(slide=>toHeroSlide(slide,liveStats,lang))
    :fallbackSlides(liveStats);


  return <div className="ed">
    {/* Hero: full-width slider — three slide layouts, see HeroSlider. */}
    <section className="ed-hero">
      <HeroSlider slides={slides}/>
      {/* Ticker under the fold, as on sushi.fr. Duplicated once so the loop has
          no visible seam; hidden from assistive tech because it repeats the nav. */}
      <div className="ed-marquee" aria-hidden="true">
        <div className="ed-marquee__track">
          {[...marquee,...marquee].map((word,index)=><span key={index}>{word} ·</span>)}
        </div>
      </div>
    </section>

    {/* If the API is down the page says so instead of quietly showing invented
        dishes. */}
    {error?<div className="container"><p className="ed-alert" role="alert">{error}</p></div>:null}

    {/* Statement band — the "NOUVELLE CARTE" equivalent. */}
    <section className="ed-band">
      <div className="container ed-band__inner">
        <div>
          <p className="ed-band__kicker">The menu</p>
          <h2 className="ed-split"><Split>Thought down</Split><br/><Split>To the detail</Split></h2>
        </div>
        <div>
          <div className="ed-band__year">
            <span className="ed-band__num">{items?items.length:'—'}</span>
            <span className="ed-band__num-label">dishes on the menu</span>
          </div>
          <p>{items?`Dishes across ${categories.length} categories — from sashimi and California rolls to bento, yakitori and sushi cakes. The price on this page is the price the kitchen charges.`:'Loading the live menu…'}</p>
          <Link className="btn btn--primary btn--md" to="/menu">See the menu</Link>
        </div>
      </div>
    </section>

    {/* Category rail, built from the categories that exist in the database. */}
    <section className="section">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Find your favourite</span>
            <h2>What are you craving?</h2>
          </div>
          <Link className="text-link" to="/menu">Explore the full menu →</Link>
        </div>
        {categories.length?<nav className="ed-rail" aria-label="Menu categories">
          {categories.slice(0,3).map(category=>(
            <Link key={category.id} to={'/menu?category='+encodeURIComponent(category.slug)}>
              <BrandIcon name={iconFor(category.slug)} size={44}/>
              <span>{category.name}</span>
            </Link>
          ))}
          <Link to="/menu">
            <BrandIcon name="menu" size={44}/>
            <span>Full menu</span>
          </Link>
        </nav>:null}
      </div>
    </section>

    {/* Novelty grid. */}
    <section className="section section--soft">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">From the live menu</span>
            <h2>A few favourites to explore</h2>
          </div>
          <Link className="text-link" to="/menu">See all {items?items.length:''} dishes →</Link>
        </div>
        {featured.length?<div className="ed-grid">
          {featured.map(item=><MenuCard item={toDish(item,lang)} onDetails={setSelected} key={item.id}/>)}
        </div>:null}
      </div>
    </section>

    {/* Three service cards on the brand purple band — the light/brand
        alternation gives the page its rhythm. Facts only, no promises the app
        does not keep. */}
    <section className="ed-band ed-band--brand">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">However you like it</span>
            <h2 className="ed-split"><Split>Sushi Chef, your way</Split></h2>
          </div>
        </div>
        <div className="ed-services">
          <article className="ed-service">
            <BrandIcon name="delivery" size={40}/>
            <h3>Delivery</h3>
            <p>Within Phnom Penh. The delivery fee and the total are shown before you confirm — nothing is added afterwards.</p>
          </article>
          <article className="ed-service">
            <BrandIcon name="dine-in" size={40}/>
            <h3>Dine in</h3>
            <p>{branches??'Our'} {branches===1?'branch':'branches'}, open 11:00–22:00. Last order is 30 minutes before closing.</p>
          </article>
          <article className="ed-service">
            <BrandIcon name="pickup" size={40}/>
            <h3>Pickup</h3>
            <p>Order ahead in the app and collect from the branch you choose. Pickup is free.</p>
          </article>
        </div>
      </div>
    </section>

    {/* Story, carried over from the previous homepage — the only place the
        restaurant explains itself. */}
    <section className="section section--soft" id="about">
      <div className="container story-grid">
        <div>
          <span className="eyebrow">Our restaurant</span>
          <h2>Good food.<br/>A place to connect.</h2>
        </div>
        <div>
          <p>Sushi Chef serves Japanese cuisine in Phnom Penh. From sashimi and California rolls to bento and something warm on the side — made to order, at the branch nearest you.</p>
          <Link to="/contact" className="text-link">Find your next visit →</Link>
        </div>
      </div>
    </section>

    {/* Closing CTA. */}
    <section className="ed-close">
      <div className="container">
        <h2 className="ed-split"><Split>Hungry yet?</Split></h2>
        <Link className="btn btn--primary btn--lg" to="/menu">Order now <BrandIcon name="cart" size={22}/></Link>
      </div>
    </section>

    {selected&&<ProductDetails item={selected} onClose={()=>setSelected(null)}/>}
  </div>;
}
