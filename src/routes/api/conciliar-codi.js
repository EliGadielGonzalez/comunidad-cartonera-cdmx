import {createFileRoute} from '@tanstack/react-router';
import {z} from 'zod';
import {requireUserRoute} from '@/lib/auth-middleware';
import {reconcile} from '@/lib/pey-reconcile.server';
import {find} from '@/lib/catalog.server';
import {peyAccess,pey} from '@/lib/pey.server';

export const Route=createFileRoute('/api/conciliar-codi')({server:{middleware:[requireUserRoute],handlers:{
 POST:async({context,request})=>{
  if(context.user.role!=='admin')return new Response(null,{status:403});
  const input=z.object({id:z.string().min(1).max(80),final:z.boolean().optional(),debug:z.boolean().optional(),scan:z.boolean().optional()}).safeParse(await request.json());
  if(!input.success)return new Response(null,{status:400});
  if(peyAccess()!=='ready')return Response.json({});
  const db=context.getBase44().asServiceRole.entities;
  const order=await find(db.PeyOrder,{id:input.data.id});
  if(!order)return Response.json({});
  const current=await reconcile(db,order,input.data.final).catch(()=>null);
  if(!current&&input.data.final&&Date.now()>order.expiresAt+3600000)throw Error('No se pudo verificar el cobro');
  let debug;
  if(input.data.debug&&order.qrId){
   const result=await pey(`/transaction/codi/qr/${encodeURIComponent(order.qrId)}`);
   debug={qrId:order.qrId,itemCount:Array.isArray(result.items)?result.items.length:0,nextToken:!!result.nextToken,items:(result.items||[]).slice(0,10).map(t=>({id:t.id||null,status:t.status||null,amount:t.amount??null,base:t.amountBreakdown?.base??null,currency:t.currency||null,paymentMethod:t.paymentMethod||null,payableType:t.payableType||null,reference:t.metadata?.externalMetadata?.reference||null,referenceMatches:t.metadata?.externalMetadata?.reference===order.reference,datePaid:t.datePaid||null}))};
  }
  let scan;
  if(input.data.scan){
   const result=await pey('/transaction/api-key');
   scan={itemCount:Array.isArray(result.items)?result.items.length:0,nextToken:!!result.nextToken,items:(result.items||[]).slice(0,20).map(t=>({id:t.id||null,status:t.status||null,amount:t.amount??null,base:t.amountBreakdown?.base??null,currency:t.currency||null,paymentMethod:t.paymentMethod||null,payableType:t.payableType||null,payableId:t.payableId||null,reference:t.metadata?.externalMetadata?.reference||null,trackingKey:t.metadata?.trackingKey||null,dateCreated:t.dateCreated||null,datePaid:t.datePaid||null}))};
  }
  return Response.json({pending:!current||['pending','preparing'].includes(current.state),...(debug&&{debug}),...(scan&&{scan})});
 }
}}});
