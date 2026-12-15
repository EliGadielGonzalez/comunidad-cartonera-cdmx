import {secrets} from 'base44:runtime';
import {getRequest} from '@tanstack/react-start/server';
import {firstModelCents,modelCents} from '@/lib/model-pricing';

function amountFor(priceCents) {
  if (![firstModelCents,modelCents].includes(priceCents)) throw Error('Precio de modelo inválido');
  return priceCents / 100;
}

const appOrigin = 'https://carton-craft-hub.base44.app';

export function peyAccess() {
  if (!secrets.get('PEY_API_KEY')?.trim()) return 'setup';
  // Pey only documents real bank payments. Never issue one for test data.
  return getRequest().headers.get('X-Data-Env') === 'dev' ? 'test' : 'ready';
}

export async function pey(path, body) {
  if (peyAccess()!=='ready') throw Error('Cobros no habilitados');
  const res = await fetch(`https://api.pey.mx${path}`,{
    method:body?'POST':'GET', redirect:'manual', signal:AbortSignal.timeout(12000),
    headers:{Accept:'application/json','Content-Type':'application/json',Authorization:`Bearer ${secrets.get('PEY_API_KEY').trim()}`},
    body:body?JSON.stringify(body):undefined,
  });
  const text=await res.text();
  let data=null;
  try{data=text?JSON.parse(text):null;}catch{}
  if (!res.ok) {
    const detail=data?.error;
    throw Error(`Pey ${res.status}${detail?.type?` ${detail.type}`:''}${detail?.message?`: ${detail.message}`:''}${detail?.requestId?` (${detail.requestId})`:''}`.slice(0,300));
  }
  return data;
}

async function readLink(id, ref, amount) {
  const link = await pey(`/payment-link/${encodeURIComponent(id)}`);
  if (link.id!==id || link.clientReferenceId!==ref || link.amount!==amount || link.hasTip!==false || link.isMultiplePayments!==false ||
      link.paymentMethods?.length!==1 || link.paymentMethods[0]!=='CODI') {
    throw Error('El pedido no coincide');
  }
  return link;
}

// Use a key linked only to @gadypo's CoDi account, never an open-amount profile URL.
export async function createCheckout(code, priceCents) {
  const amount = amountFor(priceCents);
  const peyRef = crypto.randomUUID();
  const resume = `${appOrigin}/editar/${code}?pedido=${peyRef}`;
  const {id,url} = await pey('/payment-link/create',{
    amount,successUrl:resume,backUrl:resume,hasTip:false,isMultiplePayments:false,clientReferenceId:peyRef,
  });
  if (!id || new URL(url).origin!=='https://app.pey.mx') throw Error('Enlace no válido');
  const link = await readLink(id,peyRef,amount);
  if (link.status!=='PENDING') {
    throw Error('Se requiere una cuenta de cobro exclusiva de CoDi');
  }
  return {peyId:id,peyRef,checkoutUrl:url,priceCents};
}

// Both queries are authenticated to the merchant, not based on a browser return value.
export async function verifiedTransaction(job) {
  if (!job.peyId || !job.peyRef || job.funding!=='pey') throw Error('Pedido inválido');
  // Honor the server price saved for this order, even if the account's next price changed.
  const amount = amountFor(job.priceCents);
  const link = await readLink(job.peyId,job.peyRef,amount);
  if (link.status!=='PAID') return {bankProcessing:link.status!=='PENDING'};
  const txId = link.transactions?.[0]?.transactionId;
  if (!txId || link.remainingAmount!==0 || link.transactions.length!==1) throw Error('Pago sin confirmar');
  const tx = await pey(`/transaction/${encodeURIComponent(txId)}`);
  if (tx.id!==txId || tx.status!=='PAID' || tx.paymentMethod!=='CODI' || tx.currency!=='MXN' ||
      tx.payableType!=='PAYMENT_LINK' || tx.payableId!==job.peyId || tx.amount!==amount || tx.amountBreakdown?.base!==amount) {
    throw Error('No coincide la confirmación de CoDi');
  }
  return {transactionId:txId};
}
