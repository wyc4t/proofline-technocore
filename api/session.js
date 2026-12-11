import {lookupLiveSession,LookupError} from './_lib/live-session.js';
export const config={maxDuration:30};
export function createSessionHandler(lookup=lookupLiveSession){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'GET only'})}
 try {const result=await lookup({tx:req.query?.tx,block:req.query?.block});if(Buffer.byteLength(JSON.stringify(result))>4000000)throw new LookupError('Receipt exceeds the export size limit.',413);return res.status(200).json(result)}
 catch(error){return res.status(error instanceof LookupError?error.status:502).json({error:error instanceof LookupError?error.message:'Lookup unavailable.'})}
};}
export default createSessionHandler();
