import {useEffect,useState,useRef} from 'react';
import {Image} from '@/components/ui/image';
import {money} from '@/lib/costs';
import {dateMX} from '@/lib/commerce';
import {verifyOrder} from '@/lib/pey-history';
import {useServerFn} from '@tanstack/react-start';
import {useMutation} from '@tanstack/react-query';

export default function QrPayment({qr,checked}){
 const [remaining,setRemaining]=useState(0);
 const call=useServerFn(verifyOrder);
 const verify=useMutation({mutationFn:data=>call({data}),onSuccess:result=>checked(qr.reference,result.state)});
 useEffect(()=>{
  const tick=()=>setRemaining(Math.max(0,Math.floor((qr.expiresAt-Date.now())/1000)));
  tick();const timer=setInterval(tick,1000);return ()=>clearInterval(timer);
 },[qr.expiresAt]);
 const latest=useRef(verify);
 useEffect(()=>{latest.current=verify},[verify]);
 useEffect(()=>{
  const id=setInterval(()=>{
   if(Date.now()>qr.expiresAt+150000)return clearInterval(id);
   if(!document.hidden&&!latest.current.isPending&&!latest.current.isError)latest.current.mutate({reference:qr.reference});
  },30000);
  return ()=>clearInterval(id);
 },[qr.reference,qr.expiresAt]);
 const url=`data:image/png;base64,${qr.image||''}`;
 const push=qr.channel==='push';
 return <section className="panel text-center session-record-block">
  <div><p className="eyebrow">CoDi · Pey</p><h2 className="mt-2 text-3xl">{qr.label}</h2><p className="my-1 text-2xl font-bold">{money(qr.priceCents)}</p><p>Recibe: {qr.recipient}</p></div>
  {remaining>0?<>
   {push?<p>Revisa la notificación CoDi en tu app bancaria, verifica el beneficiario y autoriza <strong>una sola vez</strong>. No cierres esta página.</p>:<>
    <Image className="mx-auto aspect-square w-full max-w-xs" fittingType="fit" src={url} alt="Código QR para pagar con CoDi"/>
    <p>Escanea desde tu app bancaria, revisa el beneficiario y autoriza <strong>una sola vez</strong>. No cierres esta página.</p>
   </>}
   <p className="text-sm">Vence a las {dateMX(qr.expiresAt)} (CDMX) · {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</p>
   {!push&&<a className="block text-primary underline" href={url} download="pago-codi.png">Guardar QR para abrirlo en mi banco</a>}
  </>:<p>{push?'Solicitud push vencida. Comprueba el estado antes de enviar otra. La reserva se libera tras verificar con Pey.':'QR vencido. Comprueba el estado antes de generar otro. La reserva se libera tras verificar con Pey.'}</p>}
  <button className="btn" disabled={verify.isPending} onClick={()=>verify.mutate({reference:qr.reference})}>{verify.isPending?'Consultando a Pey…':'Comprobar pago'}</button>
  {verify.isError&&<p role="alert">No se pudo verificar el pago. No repitas la transferencia.</p>}
  {verify.data?.state==='pending'&&<p role="status">Pey aún no confirma. Si ya pagaste, no vuelvas a pagar.</p>}
 </section>;
}
