import { useEffect, useRef, useState } from 'react';

type DecisionDialogProps={open:boolean;title:string;body:string;confirmLabel:string;cancelLabel?:string;danger?:boolean;inputLabel?:string;inputPlaceholder?:string;onCancel:()=>void;onConfirm:(value?:string)=>void};

export function DecisionDialog({open,title,body,confirmLabel,cancelLabel='Cancel',danger,inputLabel,inputPlaceholder,onCancel,onConfirm}:DecisionDialogProps){
  const ref=useRef<HTMLDialogElement>(null);const [value,setValue]=useState('');
  useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!d.open){setValue('');d.showModal();}else if(!open&&d.open)d.close();},[open]);
  return <dialog ref={ref} className="decision-dialog" aria-labelledby="decision-dialog-title" onCancel={event=>{event.preventDefault();onCancel();}} onClose={onCancel}>
    <h2 id="decision-dialog-title">{title}</h2><p>{body}</p>
    {inputLabel?<label>{inputLabel}<textarea value={value} onChange={event=>setValue(event.target.value)} placeholder={inputPlaceholder} rows={4} autoFocus /></label>:null}
    <div className="button-row"><button type="button" className="button ghost" onClick={onCancel}>{cancelLabel}</button><button type="button" className={`button ${danger?'danger':'primary'}`} disabled={Boolean(inputLabel&&!value.trim())} onClick={()=>onConfirm(inputLabel?value.trim():undefined)}>{confirmLabel}</button></div>
  </dialog>;
}
