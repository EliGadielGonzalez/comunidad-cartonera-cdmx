import {pey} from '@/lib/pey.server';
import {products} from '@/lib/commerce';
import {find} from '@/lib/catalog.server';

export function reservation(db,order){
 const piece=order.kind==='piece', key=piece?'saleRef':'serviceRef';
 const table=piece?db.Piece:db.Artisan;
 const query={id:order.target,owner:piece?order.seller:order.buyer,[key]:order.reference};
 return {table,key,query,release:()=>table.updateMany(query,{$unset:{[key]:1}})};
}

// A paid order is itself the entitlement. Repeating reconciliation never extends its duration.
async function finish(db,order){
 const lock=reservation(db,order);
 if(order.state==='paid' && order.kind==='piece'){
  await lock.table.updateMany(lock.query,{$set:{available:false,soldRef:order.reference},$unset:{saleRef:1}});
 } else if(['expired','failed','paid'].includes(order.state))await lock.release();
 return order;
}

async function change(db,order,patch){
 const result=await db.PeyOrder.updateMany({id:order.id,state:order.state},{$set:patch});
 return finish(db,result.updated?{...order,...patch}:await db.PeyOrder.get(order.id));
}

export async function reconcile(db,order,final=false){
 const now=Date.now();
 if(order.state==='preparing')return now-Date.parse(order.created_date)>300000?change(db,order,{state:'failed'}):order;
 if(order.state==='failed')return finish(db,order);
 if(order.state==='paid'&&!final)return finish(db,order);
 if(order.lastCheck>now-5000&&!final)return order;
 if(order.channel==='push'){
  if(!order.pushId)throw Error('Sin cobro push');
  const tx=await pey(`/transaction/${encodeURIComponent(order.pushId)}`);
  if(!tx||tx.id!==order.pushId)throw Error('Consulta incompleta');
  if(tx.status!=='PAID'){
   if(tx.status!=='PENDING')return change(db,order,{state:'review',lastCheck:now});
   const expired=order.state!=='review'&&now>order.expiresAt+120000;
   return change(db,order,{lastCheck:now,...(expired&&{state:'expired'})});
  }
  const amount=order.priceCents/100;
  const valid=tx.paymentMethod==='CODI'&&tx.payableType==='API_CODI_PN'&&tx.currency==='MXN'&&tx.amount===amount&&tx.amountBreakdown?.base===amount&&tx.metadata?.externalMetadata?.reference===order.reference&&Number.isInteger(tx.datePaid);
  if(!valid||order.state==='expired')return change(db,order,{state:'review',transactionId:tx.id,lastCheck:now});
  const lock=reservation(db,order);
  const held=await find(lock.table,lock.query);
  if(!held)return change(db,order,{state:'review',transactionId:tx.id,lastCheck:now});
  const product=products[order.kind];
  return change(db,order,{state:'paid',transactionId:tx.id,paidAt:tx.datePaid*1000,additionalPayment:false,...(product?.days&&{until:now+product.days*86400000})});
 }
 if(!order.qrId)throw Error('Sin QR');
 const result=await pey(`/transaction/codi/qr/${encodeURIComponent(order.qrId)}`);
 if(!Array.isArray(result.items))throw Error('Consulta incompleta');
 const paid=result.items.filter(t=>t.status==='PAID');
 if(order.state==='paid')return change(db,order,{additionalPayment:!!(paid.length>1||result.nextToken||order.additionalPayment)});
 if(!paid.length){
  if(result.nextToken||result.items.some(t=>t.status!=='PENDING')||(result.items.length&&now>order.expiresAt+3600000))return change(db,order,{state:'review'});
  const expired=order.state!=='review'&&!result.nextToken&&!result.items.length&&now>order.expiresAt+120000;
  return change(db,order,{lastCheck:now,...(expired&&{state:'expired'})});
 }
 const amount=order.priceCents/100;
 const tx=paid.find(t=>t.id&&t.paymentMethod==='CODI'&&t.currency==='MXN'&&t.amount===amount&&t.amountBreakdown?.base===amount&&t.metadata?.externalMetadata?.reference===order.reference&&Number.isInteger(t.datePaid));
 if(!tx || order.state==='expired')return change(db,order,{state:'review',transactionId:paid[0].id,lastCheck:now});
 const lock=reservation(db,order);
 const held=await find(lock.table,lock.query);
 if(!held)return change(db,order,{state:'review',transactionId:tx.id,lastCheck:now});
 const product=products[order.kind];
 return change(db,order,{state:'paid',transactionId:tx.id,paidAt:tx.datePaid*1000,additionalPayment:!!(paid.length>1||result.nextToken),...(product?.days&&{until:now+product.days*86400000})});
}
