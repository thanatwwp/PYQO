import {useEffect,useRef,useState} from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
export function Scanner({onCode}:{onCode:(value:string)=>void}){
 const video=useRef<HTMLVideoElement>(null);
 const upload=useRef<HTMLInputElement>(null);
 const [notice,setNotice]=useState('');
 const [active,setActive]=useState(false);
 const callback=useRef(onCode);
 useEffect(()=>{callback.current=onCode;},[onCode]);
 useEffect(()=>{
   if(!active)return;
   let stopped=false;
   let stream:MediaStream|undefined;
   let frame=0;
   const canvas=document.createElement('canvas');
   const context=canvas.getContext('2d',{willReadFrequently:true});
   const scan=()=>{
     const element=video.current;
     if(context&&element?.videoWidth&&element.readyState>=2){
       canvas.width=Math.min(640,element.videoWidth);
       canvas.height=Math.round(canvas.width*element.videoHeight/element.videoWidth);
       context.drawImage(element,0,0,canvas.width,canvas.height);
       const result=jsQR(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
       if(result){callback.current(result.data);setActive(false);return;}
     }
     frame=requestAnimationFrame(scan);
   };
   async function start(){
     try{
       stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
       if(stopped){stream.getTracks().forEach(track=>track.stop());return;}
       if(video.current){video.current.srcObject=stream;await video.current.play();scan();}
     }catch{if(!stopped){setNotice('Camera unavailable. Upload a QR image or paste an address.');setActive(false);}}
   }
   void start();
   return()=>{stopped=true;cancelAnimationFrame(frame);stream?.getTracks().forEach(track=>track.stop());};
 },[active]);
 return <div className="stack">
   <div className="actions"><button type="button" className="secondary" onClick={()=>{setNotice('');setActive(!active);}}>{active?'Stop camera':'Use camera'}</button><button type="button" className="secondary" onClick={()=>upload.current?.click()}>Upload QR image</button></div>
   {active&&<video ref={video} muted playsInline/>}
   <input ref={upload} type="file" accept="image/*" hidden aria-label="QR image" onChange={async event=>{
     const file=event.target.files?.[0];event.target.value='';if(!file)return;
     try{
       if(file.size>10000000)throw Error();
       const bitmap=await createImageBitmap(file);
       const canvas=document.createElement('canvas');
       const ratio=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));
       canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);
       const context=canvas.getContext('2d');if(!context){bitmap.close();throw Error();}
       context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
       const result=jsQR(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
       if(!result)throw Error();
       setNotice('');callback.current(result.data);
     }catch{setNotice('No readable QR code found in that image.');}
   }}/>
   {notice&&<p role="status" className="muted">{notice}</p>}
 </div>;
}
export function ReceiveCode({value}:{value:string}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{if(canvas.current)void QRCode.toCanvas(canvas.current,value,{width:212,margin:3}).catch(()=>setFailed(true));},[value]);
 return <div className="qrCode">{failed?<p role="alert">QR generation failed. Copy the address below.</p>:<canvas ref={canvas} role="img" aria-label="QR code for receiving USDC"/>}</div>;
}

