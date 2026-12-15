import { api,readJson } from '@/server/http';
import { listDeliveryZones,saveDeliveryZone,configureDeliveryZones } from '@/server/delivery-zones';
export async function GET(request:Request){return api(()=>listDeliveryZones(Object.fromEntries(new URL(request.url).searchParams)),request);}
export async function POST(request:Request){return api(async()=>saveDeliveryZone(await readJson(request)),request);}
export async function PUT(request:Request){return api(async()=>configureDeliveryZones(await readJson(request)),request);}