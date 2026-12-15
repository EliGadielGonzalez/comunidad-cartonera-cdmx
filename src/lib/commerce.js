export const products={
 membership:{title:'Suscripción Taller 3D',days:30,description:'3 modelos adicionales durante 30 días. Renueva con otro pago al terminar, sin cargos automáticos.'},
 promotion:{title:'Pieza destacada',days:7,description:'7 días en el espacio de publicidad del catálogo mientras tu pieza esté publicada y disponible.'},
 support:{title:'Aportación voluntaria',description:'Elige el monto. Se registra una sola vez y no renueva nada por sí sola.'},
};
export const planCredits=3;
export const qrSeconds=600;
export const noRef=field=>({$or:[{[field]:{$exists:false}},{[field]:''},{[field]:null}]});
export const canSell=(piece,maker)=>!!(maker?.salesEnabled && maker.peyStatus==='ACTIVE' && maker.peyAccount && /^\d{10}$/.test(maker.whatsapp) && piece?.available && !piece.soldRef && piece.priceMode==='Mostrar' && Number(piece.amount)>0);
export const dateMX=value=>new Date(value).toLocaleString('es-MX',{timeZone:'America/Mexico_City',dateStyle:'medium',timeStyle:'short'});
export const statusText={preparing:'Preparando cobro',pending:'Por confirmar',paid:'Pago confirmado',review:'Requiere revisión',expired:'QR vencido',failed:'Cobro no iniciado'};
export const activePlan=(db,buyer,now=Date.now())=>db.PeyOrder.filter({buyer,kind:'membership',state:'paid',until:{$gt:now}},'-until',1).then(rows=>rows[0]);
