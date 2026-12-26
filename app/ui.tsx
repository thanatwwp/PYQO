import {useEffect,useRef,type ReactNode} from 'react';
import {Icon} from './icons';
export function Badge({children,tone='purple'}:{children:ReactNode;tone?:string}){
 return <span className={'badge '+tone}>{children}</span>;
}
export function Card({children,className=''}:{children:ReactNode;className?:string}){
 return <section className={'card '+className}>{children}</section>;
}
export function Field({label,children}:{label:ReactNode;children:ReactNode}){
 return <label className="field"><span>{label}</span>{children}</label>;
}
export function Modal({title,children,onClose,busy}:{title:string;children:ReactNode;onClose:()=>void;busy:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
 return <dialog ref={ref} onCancel={event=>{event.preventDefault();if(!busy)onClose();}} aria-labelledby="dialog-title">
   <div className="sectionHead"><h2 id="dialog-title">{title}</h2><button className="iconButton" aria-label="Close" onClick={onClose} disabled={busy}><Icon name="close"/></button></div>
   {children}
 </dialog>;
}
export function Pair({label,children}:{label:ReactNode;children:ReactNode}){
 return <div className="pair"><span>{label}</span><strong>{children}</strong></div>;
}

