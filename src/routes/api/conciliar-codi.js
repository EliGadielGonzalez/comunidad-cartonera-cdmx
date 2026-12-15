import {createFileRoute} from '@tanstack/react-router';
import {z} from 'zod';
import {requireUserRoute} from '@/lib/auth-middleware';
import {reconcile} from '@/lib/pey-reconcile.server';
import {find} from '@/lib/catalog.server';
import {peyAccess} from '@/lib/pey.server';

export const Route=createFileRoute('/api/conciliar-codi')({server:{middleware:[requireUserRoute],handlers:{
 POST:async({context,request})=>{
  if(context.user.role!=='admin')return new Response(null,{status:403});
  const input=z.object({id:z.string().min(1).max(80),final:z.boolean().optional()}).safeParse(await request.json());
  if(!input.success)return new Response(null,{status:400});
  if(peyAccess()!=='ready')return Response.json({});
  const db=context.getBase44().asServiceRole.entities;
  const order=await find(db.PeyOrder,{id:input.data.id});
  if(!order)return Response.json({});
  const current=await reconcile(db,order,input.data.final).catch(()=>null);
  if(!current&&input.data.final&&Date.now()>order.expiresAt+3600000)throw Error('No se pudo verificar el cobro');
  return Response.json({pending:!current||['pending','preparing'].includes(current.state)});
 }
}}});
