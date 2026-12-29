import { randomInt } from 'node:crypto';
export function retryAt(attempt:number,retryAfterSeconds=0,now=new Date(),jitter=randomInt(0,1000)) {
  const delay=Math.max(Math.min(3600000,1000*2**Math.min(12,attempt)),retryAfterSeconds*1000);
  return new Date(now.getTime()+delay+jitter);
}
