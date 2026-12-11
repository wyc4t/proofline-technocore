// Progressive enhancement: both examples and downloads work without this script.
const sessionPanels=Array.from(document.querySelectorAll('.session-panel'));
const sessionLinks=Array.from(document.querySelectorAll('.session-picker a'));
function selectSessionExample(){
  const requested=location.hash.slice(1);
  const active=sessionPanels.some(panel=>panel.id===requested)?requested:'settled';
  for(const panel of sessionPanels)panel.hidden=panel.id!==active;
  for(const link of sessionLinks){
    if(link.getAttribute('href')==='#'+active)link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange',selectSessionExample);
selectSessionExample();

const lookupForm=document.getElementById?.('sessionLookup');
if(lookupForm){
 const status=document.getElementById('sessionLookupStatus'),host=document.getElementById('sessionLiveResult'),button=document.getElementById('sessionLookupButton');
 let receiptUrl=null;
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
 lookupForm.addEventListener('submit',async event=>{
  event.preventDefault();button.disabled=true;host.replaceChildren();status.textContent='Reading the exact transaction from FLOP Testnet…';
  if(receiptUrl){URL.revokeObjectURL(receiptUrl);receiptUrl=null}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),28000);
  try{
   const tx=document.getElementById('sessionTx').value.trim(),block=document.getElementById('sessionBlock').value.trim();
   if(!/^0x[0-9a-f]{64}$/i.test(tx)||! /^(0|[1-9][0-9]{0,9})$/.test(block))throw Error('Enter a transaction hash and decimal block number.');
   const response=await fetch('/api/session?'+new URLSearchParams({tx,block}),{cache:'no-store',signal:controller.signal});
   const receipt=await response.json();
   if(!response.ok)throw Error(receipt.error||'Live lookup unavailable.');
   if(receipt.format!=='proofline-live-session-receipt'||receipt.locator?.txHash!==tx.toLowerCase()||receipt.locator?.blockNumber!==block)throw Error('Lookup response does not match the requested transaction.');
   status.textContent='Lookup complete · observed '+receipt.observedAt+' · RPC-reported finality; not independently verified.';
   host.append(node('h3',receipt.outcome));
   const fields=node('dl');
   const rows=[['Channel',receipt.channelId||'No supported terminal channel event'],['Block',receipt.locator.blockNumber],['Transaction',receipt.locator.txHash],['Call',receipt.call.section+'.'+receipt.call.method],['Miner paid · base units',receipt.payment?.minerPaidRaw??'Not established'],['Gross refund · base units',receipt.refund?.grossRaw??'Not established'],['Transaction fee · base units',receipt.transactionFee?.amountRaw??'Not retained'],['Fee payer',receipt.transactionFee?.payer??'Not retained'],['Voucher attribution',receipt.voucherAttribution]];
   for(const [label,value] of rows)fields.append(node('dt',label),node('dd',value));host.append(fields);
   for(const limit of receipt.limitations)host.append(node('p',limit));
   receiptUrl=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)+'\n'],{type:'application/json'}));
   const download=node('a','Download live receipt');download.href=receiptUrl;download.download='proofline-'+receipt.locator.txHash+'.json';
   const explorer=node('a','Open transaction in explorer');explorer.href='https://testnet.flopscan.io/transactions/'+receipt.locator.txHash;explorer.target='_blank';explorer.rel='noreferrer';host.append(download,explorer);
   const details=node('details'),summary=node('summary','Decoded events and raw evidence'),pre=node('pre',JSON.stringify(receipt.evidence,null,2));details.append(summary,pre);host.append(details);
  }catch(error){status.textContent=error.name==='AbortError'?'Lookup timed out. Retry manually when ready.':error.message}
  finally{clearTimeout(timer);button.disabled=false}
 });
}
