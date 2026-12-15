import {createFileRoute,Link} from '@tanstack/react-router';
import {ArrowRight,HandHeart,Landmark,QrCode,ShieldCheck} from 'lucide-react';

export const Route=createFileRoute('/_site/pey')({
 head:()=>({meta:[
  {title:'CoDi y Pey | Comunidad Cartonera CDMX'},
  {name:'description',content:'Tres cobros CoDi con la API de Pey: la pieza al artesano, el servicio al taller y la aportación voluntaria a la comunidad.'},
 ]}),
 component:Page,
});
const paths=[
 {Icon:QrCode,title:'La pieza va al artesano',text:'El QR se crea con la cuenta CoDi activa de quien hizo la pieza. El dinero no pasa por la plataforma.'},
 {Icon:Landmark,title:'El servicio va al taller',text:'Un modelo 3D o una pieza destacada se cobra a la cuenta de la comunidad y activa el servicio solo después de confirmarlo.'},
 {Icon:HandHeart,title:'La aportación es voluntaria',text:'El artesano elige entre $10 y $5,000. No es una suscripción y no se repite sola.'},
];
function Page(){
 return <main className="wrap space-y-12 py-14 md:py-20">
  <header className="max-w-3xl space-y-4">
   <p className="eyebrow"><ShieldCheck size={18}/>CoDi + API de Pey</p>
   <h1 className="heading">Tres formas de pagar, una sola confirmación</h1>
   <p className="text-xl text-foreground/80">Cada cobro genera un QR CoDi real. La app consulta a Pey en el servidor y reacciona cuando el banco confirma el pago.</p>
   <div className="flex flex-wrap gap-3"><Link className="btn" to="/catalogo">Ver piezas <ArrowRight size={18}/></Link><Link className="btn outline-btn" to="/pagos" preload={false}>Abrir pagos</Link></div>
  </header>
  <section className="grid gap-5 md:grid-cols-3">{paths.map(({Icon,title,text})=><article key={title} className="rounded-2xl border bg-card p-6"><Icon className="text-primary" size={28}/><h2 className="mt-4 text-2xl">{title}</h2><p className="mt-2 text-muted-foreground">{text}</p></article>)}</section>
 </main>;
}
