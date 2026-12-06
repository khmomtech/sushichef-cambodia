import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import {cropRect,cropToFile,loadImage,type LoadedImage} from '../../lib/image';
import {Button} from './Button';
import './ImageCropper.css';

type Props={
  file:File;
  /** Width ÷ height of the frame the photo will be shown in. */
  aspect:number;
  /** What to tell the person the frame is for, e.g. "Homepage hero". */
  frameLabel:string;
  busy?:boolean;
  onCancel:()=>void;
  onCropped:(file:File)=>void;
  onError:(message:string)=>void;
  /** Layout class from the caller — `admin__wide` spans the form grid. */
  className?:string;
};

/**
 * Frame a photo before it is uploaded.
 *
 * The hero is full-bleed `cover`, so a portrait phone photo loses its subject
 * unless someone picks the window deliberately. The stage shows exactly the
 * rectangle that will be stored (the crop is applied to the pixels, not stored
 * as an offset), so there is no second interpretation downstream.
 */
export function ImageCropper({file,aspect,frameLabel,busy,onCancel,onCropped,onError,className}:Props){
  const [image,setImage]=useState<LoadedImage|null>(null);
  const [zoom,setZoom]=useState(1);
  const [center,setCenter]=useState({x:0.5,y:0.5});
  const [dragging,setDragging]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  const drag=useRef<{x:number;y:number;cx:number;cy:number}|null>(null);
  const preview=useRef<string>('');

  useEffect(()=>{
    let cancelled=false;
    let loaded:LoadedImage|null=null;
    preview.current=URL.createObjectURL(file);
    loadImage(file)
      .then(result=>{
        if(cancelled){result.close();return;}
        loaded=result;
      setImage(result);
      })
      .catch((error:unknown)=>onError(error instanceof Error?error.message:'That file could not be read as an image.'));
    return ()=>{
      cancelled=true;
      loaded?.close();
      URL.revokeObjectURL(preview.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  if(!image){
    return <div className={['cropper',className??''].filter(Boolean).join(' ')} aria-busy="true">
      <p className="cropper__loading">Opening the photo…</p>
    </div>;
  }

  const rect=cropRect(image.width,image.height,aspect,zoom,center.x,center.y);

  // The stage is a window onto `rect`; positioning the image in percentages of
  // the rectangle makes the preview exact without a canvas in the render path.
  const imageStyle:CSSProperties={
    position:'absolute',
    width:`${(image.width/rect.width)*100}%`,
    left:`${(-rect.x/rect.width)*100}%`,
    top:`${(-rect.y/rect.height)*100}%`,
    // Height follows the width, so the box is scaled uniformly.
    height:'auto',
    maxWidth:'none',
    userSelect:'none',
    pointerEvents:'none',
  };

  const startDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
    if(event.button!==0)return;
    drag.current={x:event.clientX,y:event.clientY,cx:center.x,cy:center.y};
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const moveDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
    const state=drag.current;
    const box=stage.current;
    if(!state||!box)return;
    const bounds=box.getBoundingClientRect();
    // Screen pixels → source pixels → fraction of the picture.
    const dx=(event.clientX-state.x)*(rect.width/bounds.width)/image.width;
    const dy=(event.clientY-state.y)*(rect.height/bounds.height)/image.height;
    setCenter({x:state.cx-dx,y:state.cy-dy});
  };

  const endDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
    if(!drag.current)return;
    drag.current=null;
    setDragging(false);
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const confirm=async()=>{
    try{
      const cropped=await cropToFile(image,rect,{name:file.name});
      onCropped(new File([cropped.blob],cropped.name,{type:cropped.type}));
    }catch(error){
      onError(error instanceof Error?error.message:'The photo could not be cropped.');
    }
  };

  return <div className={['cropper',className??''].filter(Boolean).join(' ')}>
    <div className="cropper__bar">
      <span className="cropper__label">{frameLabel}<span className="cropper__size"> · {Math.round(rect.width)}×{Math.round(rect.height)} px</span></span>
      <button className="cropper__reset" onClick={()=>{setZoom(1);setCenter({x:0.5,y:0.5});}}>Reset</button>
    </div>
    <div
      ref={stage}
      className={'cropper__stage'+(dragging?' is-dragging':'')}
      style={{'--cropper-aspect':aspect} as CSSProperties}
      role="application"
      aria-label="Drag the photo to choose what stays in frame"
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <img src={preview.current} alt="Crop preview" style={imageStyle} draggable={false}/>
      <div className="cropper__grid" aria-hidden="true"/>
    </div>
    <label className="cropper__zoom">Zoom
      <input
        type="range"
        min="1"
        max="3"
        step="0.05"
        value={zoom}
        onChange={event=>setZoom(Number(event.target.value))}
      />
    </label>
    <div className="cropper__actions">
      <Button size="sm" onClick={confirm} disabled={busy}>{busy?'Uploading…':'Use this photo'}</Button>
      <Button size="sm" variant="outline" onClick={onCancel} disabled={busy}>Choose another</Button>
    </div>
    <p className="cropper__hint">Drag to move the frame · the shaded edge is cut away.</p>
  </div>;
}
