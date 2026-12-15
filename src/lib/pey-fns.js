import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireUser} from '@/lib/auth-middleware';
import {find} from '@/lib/catalog.server';
import {code} from '@/lib/piece-input';
import {peyAccess} from '@/lib/pey.server';
import {checkout,quote,rates,workshopOffer} from '@/lib/pey-sales.server';
import {activePlan} from '@/lib/commerce';

const cents=z.number().int().min(0).max(9999999999);
export const setRates=createServerFn({method:'POST'}).middleware([requireUser]).validator(z.object({membership:cents,promotion:cents})).handler(async({data,context})=>{
 if(context.user.role!=='admin')throw new Response(null,{status:403});
 await context.getBase44().asServiceRole.entities.PeyRate.create({...data,author:context.user.id});
 return true;
});

export const startPayment=createServerFn({method:'POST'}).middleware([requireUser])
 .validator(z.object({kind:z.enum(['piece','promotion','membership','support']),code:code.optional(),recipient:z.string().min(1).max(100),expected:cents,amount:cents.optional(),hackathon:z.boolean().optional(),channel:z.enum(['qr','push']).optional(),phone:z.string().regex(/^\d{10}$/).optional()}).refine(d=>d.channel==='push'?!!d.phone:!d.phone).refine(d=>d.kind==='support'?d.amount>=1000&&d.amount<=500000&&!d.code&&!d.hackathon:d.kind==='membership'?!d.code:!!d.code&&!d.hackathon))
 .handler(({context,data})=>checkout(context.getBase44().asServiceRole.entities,context.user.id,data,context.user.role));

export const paymentDesk=createServerFn({method:'GET'}).middleware([requireUser])
 .validator(z.object({pieza:code.optional(),promover:code.optional()})).handler(async({context,data})=>{
 const buyer=context.user.id,db=context.getBase44().asServiceRole.entities;
 const selected=data.pieza||data.promover;
 const [artist,prices,plan,offer,ad,workshop]=await Promise.all([
  find(db.Artisan,{owner:buyer,blocked:false}),rates(db),activePlan(db,buyer),
  selected?quote(db,buyer,{kind:data.pieza?'piece':'promotion',code:selected}):null,
  data.promover?find(db.PeyOrder,{buyer,kind:'promotion',code:data.promover,state:'paid',until:{$gt:Date.now()}}):null,
  selected?null:workshopOffer(db,buyer,context.user.role),
 ]);
 const bank=artist?{status:artist.peyStatus,ending:artist.peyEnding,enabled:!!artist.salesEnabled,phone:!!artist.whatsapp}:null;
 return {prices,bank,access:peyAccess(),planUntil:plan?.until,adUntil:ad?.until,admin:context.user.role==='admin',
  workshop:workshop&&!plan?{priceCents:workshop.priceCents,label:workshop.label,reserved:!!artist?.serviceRef}:null,
  offer:offer?{kind:offer.kind,label:offer.label,recipient:offer.recipient,code:offer.code,priceCents:offer.priceCents,contact:offer.contact}:null};
});
