import {createFileRoute,Link,useRouter} from '@tanstack/react-router';
import {useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {QrCode} from 'lucide-react';
import {paymentDesk,startPayment} from '@/lib/pey-fns';
import {statusText} from '@/lib/commerce';
import {code} from '@/lib/piece-input';
import useSave from '@/lib/useSave';
import BankPanel from '@/components/payments/BankPanel';
import RateEditor from '@/components/payments/RateEditor';
import Movements from '@/components/payments/Movements';
import QrPayment from '@/components/payments/QrPayment';
import PieceOffer from '@/components/payments/PieceOffer';
import ServiceOffers from '@/components/payments/ServiceOffers';

export const Route=createFileRoute('/_authed/pagos')({
 validateSearch:s=>code.safeParse(s.pieza).success?{pieza:s.pieza}:code.safeParse(s.promover).success?{promover:s.promover}:{},
 loaderDeps:({search})=>search,loader:({deps})=>paymentDesk({data:deps}),gcTime:0,preload:false,
 head:()=>({meta:[{title:'Pagos CoDi | Comunidad Cartonera CDMX'}]}),component:Payments,
});
function Payments(){
 const desk=Route.useLoaderData(),{user}=Route.useRouteContext(),{pieza,promover}=Route.useSearch();
 const ready=desk.access==='ready',router=useRouter(),cache=useQueryClient();
 const [notice,setNotice]=useState('');
 const pay=useSave(startPayment,'',result=>{
  setNotice('');window.scrollTo({top:0});
  if(result.image){
   const key=`codi:${result.reference}`;
   try{sessionStorage.setItem(key,result.image)}catch{return;}
   setTimeout(()=>sessionStorage.removeItem(key),Math.max(0,result.expiresAt-Date.now()));
  }
 });
 const qr=pay.data?.reference?pay.data:null;
 function checked(ref,state){
  if(['preparing','pending'].includes(state))return;
  if(qr?.reference===ref)pay.reset();
  setNotice(statusText[state]);
  cache.invalidateQueries({queryKey:['piezas']});router.invalidate();
 }
 return <main className="wrap max-w-4xl space-y-7 py-10">
  <header className="space-y-2"><p className="eyebrow"><QrCode size={18}/>Pey · MXN</p><h1 className="heading">{pieza?'Comprar con CoDi':'Pagos CoDi'}</h1>
   {!ready&&<p className="rounded-xl bg-secondary p-4 text-base" role="status">{desk.access==='test'?'Estás en Pruebas. Aquí no se generan cobros ni se registran cuentas bancarias.':'Los cobros aún no están habilitados.'}</p>}
  </header>
  {notice&&<p role="status" className="rounded-xl bg-secondary p-4 font-semibold">{notice}. Consulta el detalle en Mis movimientos.</p>}
  {qr?<QrPayment qr={qr} checked={checked}/>:pieza?<PieceOffer offer={desk.offer} ready={ready} pay={pay}/>:<ServiceOffers desk={desk} pay={pay} promote={promover}/>}
  {(pay.isError||pay.data?.error)&&<p role="alert" className="text-destructive">{pay.data?.error||'No pudimos confirmar la solicitud. Revisa tus movimientos antes de reintentar.'}</p>}
  {(pieza||promover)&&!qr&&<Link className="inline-block text-primary underline" to="/pagos" search={{}}>Ver todos mis pagos y servicios</Link>}
  {!pieza&&!qr&&desk.admin&&<RateEditor prices={desk.prices}/>}
  {!pieza&&!qr&&desk.bank&&<BankPanel bank={desk.bank} ready={ready}/>}
  <Movements admin={desk.admin} userId={user.id} ready={ready} checked={checked} openQr={qr?.reference}/>
 </main>;
}
