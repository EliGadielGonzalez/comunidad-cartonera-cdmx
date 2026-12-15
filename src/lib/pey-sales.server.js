import {canSell,products,noRef,qrSeconds} from '@/lib/commerce';
import {find,publicPiece,visible} from '@/lib/catalog.server';
import {pey,peyAccess} from '@/lib/pey.server';
import {reservation,reconcile} from '@/lib/pey-reconcile.server';

export async function rates(db){
 const row=await find(db.PeyRate,{});
 return {membership:row?.membership||0,promotion:row?.promotion||0};
}
// Campaign codes are assigned here, never supplied as piece codes by the buyer.
const hackathon={code:'HACK3D26',label:'1 Taller 3D · Hackatón',priceCents:10};
export async function workshopOffer(db,buyer,role){
 if(role!=='admin')return null;
 const used=await db.PeyOrder.count({buyer,kind:'membership',code:hackathon.code,state:'paid'});
 return used?null:hackathon;
}

export async function quote(db,buyer,{kind,code,amount,hackathon:requested},role){
 if(requested&&(kind!=='membership'||code||role!=='admin'))return null;
 const found=code?await publicPiece(db,code):null;
 const {item,maker}=found||{};
 if(kind==='support'){
  const artist=await find(db.Artisan,{owner:buyer,blocked:false});
  const priceCents=amount;
  if(!artist||!Number.isInteger(priceCents)||priceCents<1000||priceCents>500000)return null;
  return {buyer,seller:'platform',recipient:'Comunidad Cartonera CDMX',kind,target:artist.id,code:'APOYO',label:'Aportación voluntaria al taller comunitario',priceCents,hold:artist.serviceRef};
 }
 if(kind==='piece'){
  if(!item||!canSell(item,maker)||buyer===item.owner)return null;
  return {buyer,seller:item.owner,recipient:maker.display,contact:maker.whatsapp,kind,code,target:item.id,label:item.title,priceCents:Math.round(Number(item.amount)*100),account:maker.peyAccount,ending:maker.peyEnding,hold:item.saleRef,amount:item.amount};
 }
 const [artist,offer]=await Promise.all([
  find(db.Artisan,{owner:buyer,blocked:false}),
  requested?workshopOffer(db,buyer,role):rates(db).then(prices=>({
   code:code||'',label:products[kind].title+(item?` · ${item.title}`:''),priceCents:prices[kind],
  })),
 ]);
 if(!artist||!offer?.priceCents)return null;
 if(kind==='promotion'&&(!item?.available||item.owner!==buyer||item.saleRef))return null;
 return {buyer,seller:'platform',recipient:'Comunidad Cartonera CDMX',kind,target:artist.id,hold:artist.serviceRef,...offer};
}

async function validateRecipientAccount(order,account){
 if(order.kind!=='piece')return;
 if(!account)throw Error('Sin cuenta receptora');
 const bank=await pey(`/bank-account/${encodeURIComponent(account)}`);
 if(bank.id!==account||bank.codiStatus!=='ACTIVE')throw Error('Cuenta inactiva');
}

async function generate(order,account){
 await validateRecipientAccount(order,account);
 const qr=await pey('/codi/qr',{amount:order.priceCents/100,expiration:qrSeconds,generateImage:true,
  concept:`Cartonera ${order.kind==='membership'?'Taller 3D':order.code} ${order.reference.slice(0,8)}`,
  metadata:{reference:order.reference},...(order.kind==='piece'&&{bankAccountId:account})});
 if(!qr.id)throw Error('Pey no devolvió el identificador del QR');
 if(!qr.qrImage)throw Error('Pey no devolvió la imagen del QR');
 if(!qr.qrImage.startsWith('iVBOR')||qr.qrImage.length>500000)throw Error('Pey devolvió un formato de imagen inesperado');
 return qr;
}

async function generatePush(order,account,phone){
 await validateRecipientAccount(order,account);
 const push=await pey('/codi/pn',{amount:order.priceCents/100,expiration:qrSeconds,phoneNumber:phone,
  concept:`Cartonera ${order.kind==='membership'?'Taller 3D':order.code} ${order.reference.slice(0,8)}`,
  metadata:{reference:order.reference},...(order.kind==='piece'&&{bankAccountId:account})});
 if(typeof push.transactionId!=='string'||push.transactionId.length<10||push.transactionId.length>80)throw Error('Pey no devolvió el identificador del cobro push');
 if(!/^\d{20}$/.test(push.codiId||''))throw Error('Pey no devolvió el folio CoDi de la notificación');
 return push;
}

async function available(db,order){
 if(order.kind==='piece'||order.kind==='support')return true;
 return !(await db.PeyOrder.count({buyer:order.buyer,kind:order.kind,...(order.kind==='promotion'&&{code:order.code}),state:'paid',until:{$gt:Date.now()}}));
}

export async function checkout(db,buyer,data,role){
 if(peyAccess()!=='ready')return {error:'Los cobros reales no están habilitados.'};
 const offer=await quote(db,buyer,data,role);
 if(!offer||offer.priceCents!==data.expected||offer.recipient!==data.recipient)return {error:'La oferta cambió. Actualiza la página y revisa los datos.'};
 const {hold,account,amount,ending,...details}=offer;
 if(hold){
  const old=await find(db.PeyOrder,{reference:hold});
  if(old&&(old.buyer===buyer||old.expiresAt<Date.now()||old.state!=='pending'))await reconcile(db,old);
  return {error:'Ya hay una reserva para este cobro. Consulta los movimientos o actualiza la página antes de continuar.'};
 }
 const recent=await db.PeyOrder.count({buyer,created_date:{$gt:new Date(Date.now()-3600000).toISOString()}});
 if(recent>=10)return {error:'Ya has solicitado varios cobros. Vuelve a intentarlo en una hora.'};
 const reference=crypto.randomUUID();
 if(!await available(db,details))return {error:'El servicio ya está activo. Puedes renovarlo cuando termine.'};
 const channel=data.channel==='push'?'push':'qr';
 const order=await db.PeyOrder.create({...details,reference,currency:'MXN',state:'preparing',channel});
 const lock=reservation(db,order);
 const conditions=order.kind==='piece'?{...visible,priceMode:'Mostrar',available:true,amount,soldRef:{$exists:false},title:offer.label}:{blocked:false};
 const claim=await lock.table.updateMany({id:offer.target,owner:lock.query.owner,...conditions,...noRef(lock.key)},{$set:{[lock.key]:reference}});
 const fail=async error=>{await db.PeyOrder.update(order.id,{state:'failed'});await lock.release();return {error};};
 if(!claim.updated)return fail('Esta compra ya está en curso. No repitas el pago.');
 if(!await available(db,order))return fail('El servicio ya está activo. Puedes renovarlo cuando termine.');
 const current=await quote(db,buyer,data,role);
 if(!current||current.hold!==reference||current.account!==account||current.priceCents!==offer.priceCents||current.recipient!==offer.recipient||current.contact!==offer.contact)return fail('La oferta ya no está disponible.');
 const expiresAt=Date.now()+qrSeconds*1000;
 if(channel==='push'){
  const pushFailure=await generatePush(order,account,data.phone).then(push=>({push}),error=>({error}));
  if(!pushFailure.push)return fail(`Pey no pudo enviar la notificación CoDi. ${pushFailure.error?.message||'No se realizó ningún cargo.'}`);
  const savedPush=await db.PeyOrder.updateMany({id:order.id,state:'preparing'},{$set:{state:'pending',pushId:pushFailure.push.transactionId,expiresAt}});
  if(!savedPush.updated)return {error:'Venció el tiempo para abrir este cobro.'};
  return {reference,expiresAt,channel,label:order.label,recipient:order.recipient,priceCents:order.priceCents};
 }
 const qrFailure=await generate(order,account).then(qr=>({qr}),error=>({error}));
 if(!qrFailure.qr)return fail(`Pey no pudo generar el QR. ${qrFailure.error?.message||'No se realizó ningún cargo.'}`);
 const qr=qrFailure.qr;
 const saved=await db.PeyOrder.updateMany({id:order.id,state:'preparing'},{$set:{state:'pending',qrId:qr.id,expiresAt}});
 if(!saved.updated)return {error:'Venció el tiempo para abrir este cobro.'};
 return {reference,expiresAt,image:qr.qrImage,label:order.label,recipient:order.recipient,priceCents:order.priceCents};
}
