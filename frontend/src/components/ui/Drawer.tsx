import {useEffect,useId,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent,type ReactNode} from 'react';
import {Button} from './Button';

/** Narrowest the sheet may get — below this the form fields cramp. */
const MIN_WIDTH=360;
/** Pixels of page kept uncovered on the left, so the list behind stays readable. */
const EDGE_KEEP=80;
/** Width the sheet opens at when nothing has been chosen yet (matches the CSS). */
const DEFAULT_WIDTH=520;
/** One arrow-key nudge on the resize handle. */
const STEP=24;
const WIDTH_KEY='admin.drawerWidth';

const clampWidth=(width:number)=>Math.max(MIN_WIDTH,Math.min(width,window.innerWidth-EDGE_KEEP));

/** Remembered width, so every panel opens at the size the person last chose. */
function storedWidth():number|null{
  try{
    const raw=Number(window.localStorage.getItem(WIDTH_KEY));
    return Number.isFinite(raw)&&raw>0?clampWidth(raw):null;
  }catch{return null;}
}

function rememberWidth(width:number|null){
  try{
    if(width===null)window.localStorage.removeItem(WIDTH_KEY);
    else window.localStorage.setItem(WIDTH_KEY,String(Math.round(width)));
  }catch{/* private mode — resizing still works for this session */}
}

/**
 * Right-side sheet for a form.
 *
 * The admin panels used to put the add/edit form in a card above the list, so
 * editing one row pushed the whole table down and the reference list scrolled
 * away. A native `<dialog>` gives the backdrop, Escape and focus containment for
 * free; the CSS pins it to the right edge and makes it full height.
 *
 * The list stays where it is behind the sheet, which is the point: a person
 * editing a price can still see the row they are editing.
 *
 * The left edge is a drag handle: a long description or a wide photo wants more
 * room than the default 520px, and that choice is remembered across panels.
 */
export function Drawer({title,children,footer,onClose}:{title:string;children:ReactNode;footer?:ReactNode;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const id=useId();
  const [width,setWidth]=useState<number|null>(storedWidth);
  // Mirror of `width` for the handlers that fire outside a render (pointerup,
  // key repeat): reading the state there would be one step stale.
  const widthRef=useRef<number|null>(width);
  const drag=useRef<{startX:number;startW:number}|null>(null);

  const apply=(value:number|null)=>{widthRef.current=value;setWidth(value);};

  useEffect(()=>{
    const dialog=ref.current;
    const previous=document.activeElement;
    dialog?.showModal();
    return ()=>{
      dialog?.close();
      if(previous instanceof HTMLElement)previous.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  // A stored width can end up wider than the window (laptop → big monitor →
  // laptop); pull it back in rather than covering the whole page.
  useEffect(()=>{
    const onResize=()=>{
      const current=widthRef.current;
      if(current===null)return;
      const next=clampWidth(current);
      if(next!==current)apply(next);
    };
    window.addEventListener('resize',onResize);
    return ()=>window.removeEventListener('resize',onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const currentWidth=()=>widthRef.current??ref.current?.getBoundingClientRect().width??DEFAULT_WIDTH;

  const startDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
    if(event.button!==0)return;
    drag.current={startX:event.clientX,startW:currentWidth()};
    // Pointer capture keeps the drag alive when the cursor outruns the handle,
    // which it does as soon as someone flings the edge across the screen.
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.classList.add('is-resizing-drawer');
  };

  const moveDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
    const state=drag.current;
    if(!state)return;
    // Grabbing the left edge: moving the cursor left makes the sheet wider.
    apply(clampWidth(state.startW+(state.startX-event.clientX)));
  };

  const endDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
    if(!drag.current)return;
    drag.current=null;
    document.body.classList.remove('is-resizing-drawer');
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
    rememberWidth(widthRef.current);
  };

  const nudge=(delta:number)=>{
    const next=clampWidth(currentWidth()+delta);
    apply(next);
    rememberWidth(next);
  };

  const resetWidth=()=>{apply(null);rememberWidth(null);};

  // Escape is handled by React's `onCancel` (the element's `cancel` event). Do
  // NOT listen for the element's `close` event to sync state: `close()` queues
  // that event on a later task, so the teardown call below fires it *after* the
  // next mount has re-registered its listener — the sheet would open and then
  // instantly close itself. `onCancel` is synchronous and covers Escape, the
  // only close path the browser owns here; everything else is our own buttons.
  return <dialog
    ref={ref}
    className="brand-drawer"
    aria-labelledby={id}
    // Lets the CSS switch the form to two columns once the sheet is genuinely
    // wide, instead of guessing from the viewport.
    data-wide={(width??DEFAULT_WIDTH)>=680?true:undefined}
    style={width===null?undefined:({'--brand-drawer-w':`${width}px`} as CSSProperties)}
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget)onClose();}}
    // Belt and braces: a browser gives Escape to a modal <dialog> through its
    // close watcher, which is withheld when the page has no recent user
    // activation (automation, some embedded webviews). Handling the key here
    // means Escape always closes, and `onCancel` above prevents the native close
    // from racing this one.
    onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose();}}}
  >
    <div className="brand-drawer__head">
      <h2 id={id}>{title}</h2>
      <Button variant="ghost" onClick={onClose} aria-label="Close">Close</Button>
    </div>
    <div className="brand-drawer__body">{children}</div>
    {footer?<div className="brand-drawer__foot">{footer}</div>:null}
    {/* Last in the DOM so it is not the element the dialog autofocuses; being
        absolutely positioned, it still sits on the left edge. */}
    <div
      className="brand-drawer__grip"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panel"
      aria-valuenow={Math.round(width??DEFAULT_WIDTH)}
      aria-valuemin={MIN_WIDTH}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={resetWidth}
      onKeyDown={event=>{
        if(event.key==='ArrowLeft'){event.preventDefault();nudge(STEP);}
        else if(event.key==='ArrowRight'){event.preventDefault();nudge(-STEP);}
        else if(event.key==='Home'){event.preventDefault();resetWidth();}
        else if(event.key==='End'){event.preventDefault();nudge(window.innerWidth);}
      }}
    />
  </dialog>;
}
