import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {sessionReceipt} from '../src/lib/session-receipt.js';

export function readSessionReceipt(file, expectedSha256) {
  if (!/^[0-9a-f]{64}$/.test(expectedSha256 || '')) throw Error('Supply the capture SHA-256 from a separately retained manifest');
  const bytes = readFileSync(file);
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== expectedSha256) throw Error('Capture SHA-256 mismatch');
  const receipt = sessionReceipt(JSON.parse(bytes.toString('utf8')));
  return {...receipt,captureIntegrity:{sha256:actual,status:'matches caller-supplied digest; not source authentication'}};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(readSessionReceipt(process.argv[2],process.argv[3]), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
