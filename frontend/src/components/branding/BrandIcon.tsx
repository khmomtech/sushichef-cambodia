import type {CSSProperties} from 'react';
import {atlasSize,iconBounds,type BrandIconName} from './iconAtlas';
export function BrandIcon({name,size=28}:{name:BrandIconName;size?:number}){
 const [x,y,w,h]=iconBounds[name];const scale=(size-2)/Math.max(w,h);
 const style:CSSProperties={width:size,height:size,backgroundSize:`${atlasSize[0]*scale}px ${atlasSize[1]*scale}px`,backgroundPosition:`${(size-w*scale)/2-x*scale}px ${(size-h*scale)/2-y*scale}px`};
 return <span aria-hidden="true" className="brand-icon" style={style}/>;
}
