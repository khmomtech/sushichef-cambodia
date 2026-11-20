import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {BrandIcon} from '../branding/BrandIcon';
import {Split} from './SplitText';
import './HeroSlider.css';

/**
 * Full-width hero slider.
 *
 * Three slide *layouts*, so a slide can be written without touching CSS:
 * - `split`  — copy on the left, photograph on the right (the original hero)
 * - `cover`  — photograph full-bleed behind the copy, plum gradient for contrast
 * - `brand`  — no photograph: brand purple with live headline figures
 *
 * Behaviour:
 * - advances every 7s, and stops while hovered, focused, or when the tab is
 *   hidden, so a slide cannot change under someone who is reading it
 * - `prefers-reduced-motion` disables the automatic advance entirely
 * - arrows, dots, ←/→/Home/End and touch swipe all work
 * - inactive slides are `aria-hidden` and made `inert`, so their links are not
 *   reachable by Tab while invisible
 */

export type HeroSlide = {
  id:string;
  layout:'split'|'cover'|'brand';
  eyebrow:string;
  /** One entry per headline line. */
  title:string[];
  copy:string;
  image?:string;
  imageAlt?:string;
  imageNote?:string;
  primary:{label:string;to:string};
  secondary?:{label:string;to:string};
  stats?:{value:string;label:string}[];
};

const AUTOPLAY_MS=7000;

export function HeroSlider({slides}:{slides:HeroSlide[]}){
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [reduced,setReduced]=useState(false);
  const touchStart=useRef<number|null>(null);
  const count=slides.length;

  useEffect(()=>{
    const query=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setReduced(query.matches);
    sync();
    query.addEventListener('change',sync);
    return ()=>query.removeEventListener('change',sync);
  },[]);

  const go=useCallback((next:number)=>{
    setIndex(((next%count)+count)%count);
  },[count]);

  // Autoplay pauses on hover/focus and when the tab is in the background.
  useEffect(()=>{
    if(reduced||paused||count<2)return;
    const timer=window.setInterval(()=>{
      if(document.hidden)return;
      setIndex(current=>(current+1)%count);
    },AUTOPLAY_MS);
    return ()=>window.clearInterval(timer);
  },[reduced,paused,count]);

  return <section
    className="hero-slider"
    data-layout={slides[index]?.layout}
    aria-roledescription="carousel"
    aria-label="Sushi Chef highlights"
    onMouseEnter={()=>setPaused(true)}
    onMouseLeave={()=>setPaused(false)}
    onFocusCapture={()=>setPaused(true)}
    onBlurCapture={()=>setPaused(false)}
    onKeyDown={event=>{
      if(event.key==='ArrowRight'){event.preventDefault();go(index+1);}
      if(event.key==='ArrowLeft'){event.preventDefault();go(index-1);}
      if(event.key==='Home'){event.preventDefault();go(0);}
      if(event.key==='End'){event.preventDefault();go(count-1);}
    }}
    onTouchStart={event=>{touchStart.current=event.touches[0]?.clientX??null;}}
    onTouchEnd={event=>{
      const start=touchStart.current;
      const end=event.changedTouches[0]?.clientX??null;
      touchStart.current=null;
      if(start===null||end===null)return;
      const delta=end-start;
      // 40px is roughly a deliberate swipe rather than a tap that drifted.
      if(Math.abs(delta)>40)go(index+(delta<0?1:-1));
    }}
  >
    <div className="hero-slider__viewport">
      {slides.map((slide,position)=>(
        <Slide
          key={slide.id}
          slide={slide}
          active={position===index}
          position={position}
          total={count}
        />
      ))}
    </div>

    {count>1?<>
      <div className="hero-slider__controls">
        <button className="hero-slider__arrow" onClick={()=>go(index-1)} aria-label="Previous slide">
          <span aria-hidden="true">‹</span>
        </button>
        <button className="hero-slider__arrow" onClick={()=>go(index+1)} aria-label="Next slide">
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <div className="hero-slider__dots" role="tablist" aria-label="Choose a slide">
        {slides.map((slide,position)=>(
          <button
            key={slide.id}
            role="tab"
            aria-selected={position===index}
            aria-label={`Slide ${position+1}: ${slide.eyebrow}`}
            className={'hero-slider__dot '+(position===index?'is-active':'')}
            onClick={()=>go(position)}
          />
        ))}
      </div>

      {/* The dot row is the visual control; this announces changes to a screen
          reader without stealing focus. */}
      <p className="sr-only" aria-live="polite">{`Slide ${index+1} of ${count}: ${slides[index].eyebrow}`}</p>
    </> : null}
  </section>;
}

function Slide({slide,active,position,total}:{slide:HeroSlide;active:boolean;position:number;total:number}){
  const art=slide.image
    ? <figure className="hero-slide__art">
        <img src={slide.image} alt={slide.imageAlt??''} width="1254" height="1254" fetchPriority={position===0?'high':'auto'}/>
        {slide.imageNote?<figcaption>{slide.imageNote}</figcaption>:null}
      </figure>
    : null;

  const copy=<div className="hero-slide__copy">
    <span className="hero-slide__eyebrow">{slide.eyebrow}</span>
    <p className="ed-split hero-slide__title" role="heading" aria-level={1}>
      {slide.title.map((line,lineIndex)=><span key={lineIndex}><Split>{line}</Split>{lineIndex<slide.title.length-1?<br/>:null}</span>)}
    </p>
    <p className="hero-slide__body">{slide.copy}</p>
    {slide.stats?<dl className="hero-slide__stats">
      {slide.stats.map(stat=><div key={stat.label}>
        <dt>{stat.label}</dt>
        <dd>{stat.value}</dd>
      </div>)}
    </dl>:null}
    <div className="hero-slide__actions">
      <Link className="btn btn--primary btn--lg" to={slide.primary.to}>{slide.primary.label} <BrandIcon name="pickup" size={22}/></Link>
      {slide.secondary?<Link className="btn btn--outline btn--lg" to={slide.secondary.to}>{slide.secondary.label}</Link>:null}
    </div>
  </div>;

  return <div
    className={'hero-slide layout-'+slide.layout+(active?' is-active':'')}
    role="group"
    aria-roledescription="slide"
    aria-label={`${position+1} of ${total}`}
    aria-hidden={!active}
    ref={element=>{
      // `inert` keeps the links of hidden slides out of the tab order. React 18
      // does not type the attribute, so it is set on the node.
      if(element)(element as HTMLElement & {inert:boolean}).inert=!active;
    }}
  >
    {slide.layout==='cover'&&slide.image?<div className="hero-slide__backdrop" aria-hidden="true">
      <img src={slide.image} alt="" width="1254" height="1254"/>
    </div>:null}
    <div className="container hero-slide__inner">
      {slide.layout==='split'?<>{copy}{art}</>:null}
      {slide.layout==='cover'?<>{copy}</>:null}
      {slide.layout==='brand'?<>{copy}{art}</>:null}
    </div>
  </div>;
}
