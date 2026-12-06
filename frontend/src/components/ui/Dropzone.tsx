import {useEffect,useRef,useState,type DragEvent as ReactDragEvent,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import './Dropzone.css';

const DEFAULT_ACCEPT='image/png,image/jpeg,image/webp';
/**
 * Guard against a video or RAW file being dropped by mistake. This is not the
 * API's 4 MB cap: callers that shrink the file first (see lib/image.ts) accept
 * a large original and send a small one.
 */
const DEFAULT_MAX_BYTES=25*1024*1024;

/** "image/png,image/webp" → "PNG, WEBP", for the helper text and error messages. */
function typeLabel(accept:string){
  return accept.split(',').map(type=>type.trim().split('/').pop()?.toUpperCase()??type).join(', ');
}

function sizeLabel(bytes:number){
  return bytes>=1024*1024?`${(bytes/1024/1024).toFixed(1)} MB`:`${Math.round(bytes/1024)} KB`;
}

type DropzoneProps={
  /** What the upload is for — used as the button's accessible name. */
  label:string;
  hint?:string;
  accept?:string;
  maxBytes?:number;
  /** While true a drop is ignored, so a second file cannot race the first. */
  busy?:boolean;
  busyLabel?:string;
  onFile:(file:File)=>void;
  /** Client-side rejections (wrong type, too big) are reported through here. */
  onError:(message:string|null)=>void;
  className?:string;
};

/**
 * A file picker you can also drop onto.
 *
 * Dragging a photo from Finder onto a page is the reflex, and the old control
 * was a bare `<input type="file">` that only accepted a click. The zone keeps
 * the click path (and the keyboard one) and adds drag & drop, with the same
 * type and size rules the API enforces.
 */
export function Dropzone({
  label,
  hint,
  accept=DEFAULT_ACCEPT,
  maxBytes=DEFAULT_MAX_BYTES,
  busy=false,
  busyLabel='Uploading…',
  onFile,
  onError,
  className,
}:DropzoneProps){
  const input=useRef<HTMLInputElement>(null);
  const [dragging,setDragging]=useState(false);
  // dragenter/dragleave also fire for every child element, so a boolean flips
  // off as the cursor crosses the text inside. Counting the enters/leaves is
  // the only reliable way to know the pointer really left the zone.
  const depth=useRef(0);

  const accept_=accept;
  const check=(file:File):string|null=>{
    const allowed=accept_.split(',').map(type=>type.trim());
    if(allowed.length&&!allowed.includes(file.type))return `That file type is not supported — use ${typeLabel(accept_)}.`;
    if(file.size>maxBytes)return `${sizeLabel(file.size)} is too big — the limit is ${sizeLabel(maxBytes)}.`;
    return null;
  };

  const take=(file:File|undefined)=>{
    if(!file||busy)return;
    const problem=check(file);
    if(problem){onError(problem);return;}
    onError(null);
    onFile(file);
  };

  const openPicker=()=>{if(!busy)input.current?.click();};

  // A file dropped just outside the zone would otherwise navigate the browser
  // to it — and take an unsaved form with it.
  useEffect(()=>{
    const stop=(event:DragEvent)=>{event.preventDefault();};
    window.addEventListener('dragover',stop);
    window.addEventListener('drop',stop);
    return ()=>{window.removeEventListener('dragover',stop);window.removeEventListener('drop',stop);};
  },[]);

  const onDragEnter=(event:ReactDragEvent<HTMLDivElement>)=>{
    event.preventDefault();
    if(busy)return;
    depth.current+=1;
    setDragging(true);
  };

  const onDragOver=(event:ReactDragEvent<HTMLDivElement>)=>{
    event.preventDefault();
    if(event.dataTransfer)event.dataTransfer.dropEffect=busy?'none':'copy';
  };

  const onDragLeave=(event:ReactDragEvent<HTMLDivElement>)=>{
    event.preventDefault();
    depth.current=Math.max(0,depth.current-1);
    if(depth.current===0)setDragging(false);
  };

  const onDrop=(event:ReactDragEvent<HTMLDivElement>)=>{
    event.preventDefault();
    event.stopPropagation();
    depth.current=0;
    setDragging(false);
    take(event.dataTransfer?.files?.[0]);
  };

  const onKeyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();
      openPicker();
    }
  };

  return <div
    className={['dropzone',dragging?'is-dragging':'',busy?'is-busy':'',className??''].filter(Boolean).join(' ')}
    role="button"
    tabIndex={busy?-1:0}
    aria-label={label}
    aria-disabled={busy||undefined}
    onClick={openPicker}
    onKeyDown={onKeyDown}
    onDragEnter={onDragEnter}
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
  >
    <input
      ref={input}
      className="dropzone__input"
      type="file"
      accept={accept}
      disabled={busy}
      tabIndex={-1}
      onChange={event=>{
        take(event.target.files?.[0]);
        // Clear so picking the same file again still fires a change.
        event.target.value='';
      }}
    />
    <span className="dropzone__title">
      {busy?busyLabel:dragging?'Drop it here':label}
    </span>
    <span className="dropzone__hint">
      {busy?'One moment…':dragging?`${typeLabel(accept)} · up to ${sizeLabel(maxBytes)}`:`Drag a file here, or click to browse · ${hint??`${typeLabel(accept)} up to ${sizeLabel(maxBytes)}`}`}
    </span>
  </div>;
}
