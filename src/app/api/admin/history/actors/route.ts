import {api} from '@/server/http';
import {requirePermission} from '@/server/authorization';
import {db} from '@/server/db';
export async function GET(request:Request){return api(async()=>{await requirePermission('orders.view');return {entries:await db().admin.findMany({where:{createdOrders:{some:{}}},orderBy:{name:'asc'},take:200,select:{id:true,name:true}})};},request);}
