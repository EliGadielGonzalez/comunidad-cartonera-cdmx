import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {Box,QrCode,Smartphone} from 'lucide-react';
import {money} from '@/lib/costs';
import {planCredits,products} from '@/lib/commerce';

export default function HackathonWorkshop({desk,pay}){
 const {workshop,access,bank}=desk;
 const [phone,setPhone]=useState('');
 const recipient='Comunidad Cartonera CDMX';
 const base={kind:'membership',hackathon:true,expected:workshop.priceCents,recipient};
 const generate=()=>pay.mutate(base);
 const generatePush=()=>pay.mutate({...base,channel:'push',phone});
 const validPhone=/^\d{10}$/.test(phone);
 return <article className="grid items-center gap-5 rounded-2xl border border-primary/30 bg-secondary p-5 sm:grid-cols-[1fr_auto] sm:p-6">
  <div className="space-y-2">
   <p className="eyebrow"><Box size={19}/>Precio único para administración</p>
   <h2 className="text-3xl">{workshop.label}</h2>
   <p className="text-base">{planCredits} modelos adicionales por {products.membership.days} días, sin renovación automática.</p>
   <p className="text-sm text-muted-foreground">Pago real a {recipient}. Una compra por cuenta.</p>
  </div>
  <div className="flex w-full flex-col items-start gap-3 sm:max-w-72 sm:items-end sm:text-right">
   <strong className="text-2xl">{money(workshop.priceCents)}</strong>
   {!bank?<Link className="btn" to="/perfil" search={{continuar:'pagos'}}>Completar mi perfil</Link>
   :workshop.reserved?<Link className="text-base font-semibold text-primary underline" to="/pagos" hash="movimientos">Hay un pedido en curso. Ver mis movimientos</Link>
   :<>
    <button type="button" className="btn" disabled={access!=='ready'||pay.isPending} onClick={generate}>
     <QrCode size={19}/>{pay.isPending&&pay.variables?.hackathon&&!pay.variables?.channel?'Generando…':'Generar QR CoDi'}
    </button>
    <div className="w-full rounded-xl border bg-card p-3 text-left">
     <label className="block text-sm font-semibold" htmlFor="codi-phone">Sin escanear: recibe la solicitud en tu banco</label>
     <input id="codi-phone" className="mt-2 w-full rounded-lg border px-3 py-2" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="10 dígitos" value={phone} onChange={e=>setPhone(e.target.value.replace(/\D/g,'').slice(0,10))}/>
     <button type="button" className="btn mt-2 w-full" disabled={access!=='ready'||!validPhone||pay.isPending} onClick={generatePush}>
      <Smartphone size={18}/>{pay.isPending&&pay.variables?.channel==='push'?'Enviando…':'Enviar push CoDi'}
     </button>
     <p className="mt-2 text-xs text-muted-foreground">El número se usa para esta solicitud de Banxico/Pey y no se guarda en el pedido.</p>
    </div>
   </>}
   {access==='test'&&<p className="text-sm text-muted-foreground">Cambia a Producción para generar el cobro real.</p>}
  </div>
 </article>;
}
