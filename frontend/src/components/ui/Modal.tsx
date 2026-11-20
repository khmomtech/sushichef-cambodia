import {useEffect,useId,useRef,type ReactNode} from 'react';
import {Button} from './Button';
export function Modal({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);const id=useId();
 useEffect(()=>{const dialog=ref.current;const previous=document.activeElement;dialog?.showModal();return()=>{dialog?.close();if(previous instanceof HTMLElement)previous.focus();};},[]);
 return <dialog ref={ref} className="brand-modal" aria-labelledby={id} onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div className="modal-heading"><h2 id={id}>{title}</h2><Button variant="ghost" onClick={onClose} aria-label="Close dialog">Close</Button></div>{children}</dialog>;
}
