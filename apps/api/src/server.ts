import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { prisma } from './prisma';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use((req, res, next) => { (req as any).requestId = randomUUID(); res.setHeader('x-request-id', (req as any).requestId); next(); });

type Role = 'ADMIN'|'PROCUREMENT'|'WAREHOUSE'|'SALES'|'FINANCE'|'MANAGER';
type User = { id: string; name: string; email: string; role: Role };
const demoUsers: User[] = [
  { id:'u-admin', name:'Alex Morgan', email:process.env.DEMO_ADMIN_EMAIL || 'admin@enterprisex.local', role:'ADMIN' },
  { id:'u-proc', name:'Jordan Lee', email:'procurement@enterprisex.local', role:'PROCUREMENT' },
  { id:'u-warehouse', name:'Taylor Kim', email:'warehouse@enterprisex.local', role:'WAREHOUSE' },
  { id:'u-sales', name:'Casey Patel', email:'sales@enterprisex.local', role:'SALES' },
  { id:'u-finance', name:'Morgan Chen', email:'finance@enterprisex.local', role:'FINANCE' }
];
const purchaseOrders:any[] = [
  { id:'PO-2026-0148', vendor:'Northstar Components', date:'2026-12-10', amount:28400, status:'PENDING_APPROVAL', items:4 },
  { id:'PO-2026-0147', vendor:'Apex Office Supply', date:'2026-12-09', amount:12650, status:'APPROVED', items:8 },
  { id:'PO-2026-0146', vendor:'BluePeak Logistics', date:'2026-12-08', amount:8900, status:'RECEIVED', items:2 },
  { id:'PO-2026-0145', vendor:'Vertex Industrial', date:'2026-12-07', amount:41200, status:'APPROVED', items:6 }
];

const audit:any[] = [
  { id:'AU-1008', actor:'Alex Morgan', action:'Approved purchase order', target:'PO-2026-0147', time:'Today, 10:42 AM', severity:'success' },
  { id:'AU-1007', actor:'Taylor Kim', action:'Recorded goods receipt', target:'GR-2026-0092', time:'Today, 09:18 AM', severity:'info' },
  { id:'AU-1006', actor:'Morgan Chen', action:'Posted journal entry', target:'JE-2026-0224', time:'Yesterday, 04:32 PM', severity:'success' }
];

function ok(res:Response, data:any, status=200) { return res.status(status).json({ success:true, data }); }
function fail(res:Response, status:number, code:string, message:string) { return res.status(status).json({ success:false, error:{code,message}, requestId:(res.req as any).requestId }); }
function auth(req:Request,res:Response,next:NextFunction) {
  const header=req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return fail(res,401,'UNAUTHENTICATED','Sign in to continue.');
  try { (req as any).user=jwt.verify(header.slice(7),process.env.JWT_SECRET || 'local-only-change-me'); next(); }
  catch { return fail(res,401,'INVALID_TOKEN','Your session is invalid or expired.'); }
}
function roles(...allowed:Role[]) { return (req:Request,res:Response,next:NextFunction) => {
  const user=(req as any).user as User;
  if (!allowed.includes(user.role)) return fail(res,403,'FORBIDDEN','You do not have permission for this action.');
  next();
}; }
const router=express.Router();
router.get('/health',(_req,res)=>ok(res,{status:'ok',service:'enterprisex-api'}));
router.get('/health/database', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok(res, { status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('DATABASE_HEALTH_ERROR', error);
    return fail(res, 503, 'DATABASE_UNAVAILABLE', 'Database connection is unavailable.');
  }
});
router.post('/auth/register', async (req,res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(160),
    password: z.string().min(8).max(72)
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return fail(res,400,'VALIDATION_ERROR','Enter a valid name, email and password (minimum 8 characters).');
  }

  try {
    const email = parsed.data.email.toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email }
    });

    if (existing) {
      return fail(res,409,'EMAIL_EXISTS','An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(parsed.data.password,12);

    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: 'SALES'
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    const token = jwt.sign(created,process.env.JWT_SECRET || 'local-only-change-me',{expiresIn:'8h'});

    return ok(res,{token,user:created},201);
  } catch(error:any) {
    if (error.code === 'P2002') {
      return fail(res,409,'EMAIL_EXISTS','An account with this email already exists.');
    }
    console.error('REGISTRATION_ERROR',error);
    return fail(res,500,'REGISTRATION_FAILED','Unable to create your account.');
  }
});
router.post('/auth/login', async (req,res) => {
  const schema=z.object({email:z.string().email(),password:z.string().min(8)});
  const parsed=schema.safeParse(req.body); if(!parsed.success) return fail(res,400,'VALIDATION_ERROR','Enter a valid email and password.');
  const email = parsed.data.email.toLowerCase();

  try {
    const dbUser = await prisma.user.findUnique({ where: { email } });

    if (dbUser) {
      const valid = await bcrypt.compare(parsed.data.password,dbUser.passwordHash);
      if (!valid) return fail(res,401,'INVALID_CREDENTIALS','Email or password is incorrect.');

      const user = {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role
      };

      const token = jwt.sign(user,process.env.JWT_SECRET || 'local-only-change-me',{expiresIn:'8h'});
      return ok(res,{token,user});
    }

    const demoUser = demoUsers.find(u=>u.email.toLowerCase()===email);
    const expected = process.env.DEMO_ADMIN_PASSWORD;
    const valid = demoUser && (demoUser.role!=='ADMIN' || parsed.data.password===expected);

    if (!valid) return fail(res,401,'INVALID_CREDENTIALS','Email or password is incorrect.');

    const token = jwt.sign(demoUser,process.env.JWT_SECRET || 'local-only-change-me',{expiresIn:'8h'});
    return ok(res,{token,user:demoUser});
  } catch(error) {
    console.error('LOGIN_ERROR',error);
    return fail(res,500,'LOGIN_FAILED','Unable to sign in.');
  }
});
router.get('/auth/me',auth,(req,res)=>ok(res,(req as any).user));
router.get('/dashboard/summary',auth,async(req,res)=>{
  try {
    const analyticsUrl = process.env.ANALYTICS_URL;
    if (!analyticsUrl) {
      return fail(res,503,'ANALYTICS_NOT_CONFIGURED','Analytics service is not configured.');
    }

    const response = await fetch(`${analyticsUrl}/reports/summary`, {
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      return fail(res,503,'ANALYTICS_UNAVAILABLE','Live dashboard reporting is temporarily unavailable.');
    }

    const report:any = await response.json();

    if (report.source !== 'postgresql') {
      return fail(res,503,'INVALID_ANALYTICS_SOURCE','Dashboard requires live database reporting.');
    }

    return ok(res,{
      metrics:[
        {label:'Total revenue',value:report.revenue,change:'Paid sales orders Â· Live',tone:'positive'},
        {label:'Open purchase orders',value:report.open_purchase_orders,change:'Pending approval or approved',tone:'neutral'},
        {label:'Inventory value',value:report.inventory_value,change:'Current stock valuation',tone:'warning'},
        {label:'Outstanding invoices',value:report.outstanding_invoices,change:'Unpaid invoice balance',tone:'neutral'}
      ],
      revenue:[],
      activity:audit.slice(0,3),
      role:(req as any).user.role,
      reportSource:report.source,
      reportType:report.report_type
    });
  } catch(error) {
    console.error('DASHBOARD_ANALYTICS_ERROR',error);
    return fail(res,503,'ANALYTICS_UNAVAILABLE','Unable to retrieve live dashboard metrics.');
  }
});
router.get('/vendors',auth,async(_req,res)=>{
  try {
    const rows = await prisma.vendor.findMany({
      orderBy: { createdAt: 'desc' }
    });

    return ok(res, rows.map(v => ({
      id: v.id,
      name: v.name,
      category: v.category,
      email: v.email,
      status: v.status,
      rating: v.rating,
      spend: Number(v.spend)
    })));
  } catch (error) {
    console.error('VENDOR_LIST_ERROR', error);
    return fail(res, 500, 'VENDOR_FETCH_FAILED', 'Unable to fetch vendors.');
  }
});
router.post('/vendors',auth,roles('ADMIN','PROCUREMENT'),async(req,res)=>{
  const p=z.object({
    name:z.string().min(2),
    category:z.string().min(2),
    email:z.string().email()
  }).safeParse(req.body);

  if(!p.success) {
    return fail(res,400,'VALIDATION_ERROR','Vendor details are invalid.');
  }

  try {
    const v = await prisma.vendor.create({
      data: {
        code: `V-${Date.now()}`,
        name: p.data.name,
        category: p.data.category,
        email: p.data.email,
        status: 'REVIEW',
        rating: 0,
        spend: 0
      }
    });

    return ok(res, {
      id: v.id,
      name: v.name,
      category: v.category,
      email: v.email,
      status: v.status,
      rating: v.rating,
      spend: Number(v.spend)
    }, 201);
  } catch (error) {
    console.error('VENDOR_CREATE_ERROR', error);
    return fail(res, 500, 'VENDOR_CREATE_FAILED', 'Unable to create vendor.');
  }
});
router.get('/purchase-orders',auth,async(_req,res)=>{
  try {
    const rows = await prisma.purchaseOrder.findMany({
      include: { vendor: true },
      orderBy: { createdAt: 'desc' }
    });

    return ok(res, rows.map(po => ({
      id: po.number,
      vendor: po.vendor.name,
      date: po.createdAt.toISOString().slice(0,10),
      amount: Number(po.total),
      status: po.status,
      items: po.items
    })));
  } catch (error) {
    console.error('PURCHASE_ORDER_LIST_ERROR', error);
    return fail(res,500,'PURCHASE_ORDER_FETCH_FAILED','Unable to fetch purchase orders.');
  }
});

router.post('/purchase-orders',auth,roles('ADMIN','PROCUREMENT'),async(req,res)=>{
  const p=z.object({
    vendor:z.string().min(2),
    amount:z.number().positive(),
    items:z.number().int().positive()
  }).safeParse(req.body);

  if(!p.success) {
    return fail(res,400,'VALIDATION_ERROR','Purchase order details are invalid.');
  }

  try {
    const vendor = await prisma.vendor.findFirst({
      where: { name: p.data.vendor }
    });

    if(!vendor) {
      return fail(res,404,'VENDOR_NOT_FOUND','Selected vendor was not found.');
    }

    const number = `PO-${Date.now()}`;

    const po = await prisma.purchaseOrder.create({
      data: {
        number,
        vendorId: vendor.id,
        total: p.data.amount,
        items: p.data.items,
        status: 'PENDING_APPROVAL'
      },
      include: { vendor: true }
    });

    audit.unshift({
      id:`AU-${Date.now()}`,
      actor:(req as any).user.name,
      action:'Created purchase order',
      target:po.number,
      time:'Just now',
      severity:'info'
    });

    return ok(res,{
      id:po.number,
      vendor:po.vendor.name,
      date:po.createdAt.toISOString().slice(0,10),
      amount:Number(po.total),
      status:po.status,
      items:po.items
    },201);

  } catch(error) {
    console.error('PURCHASE_ORDER_CREATE_ERROR',error);
    return fail(res,500,'PURCHASE_ORDER_CREATE_FAILED','Unable to create purchase order.');
  }
});

router.post('/purchase-orders/:id/approve',auth,roles('ADMIN','MANAGER'),async(req,res)=>{
  try {
    const existing = await prisma.purchaseOrder.findUnique({
      where: { number: req.params.id },
      include: { vendor: true }
    });

    if(!existing) {
      return fail(res,404,'NOT_FOUND','Purchase order not found.');
    }

    if(existing.status !== 'PENDING_APPROVAL') {
      return fail(res,409,'INVALID_STATE','Only pending orders can be approved.');
    }

    const po = await prisma.purchaseOrder.update({
      where: { number: req.params.id },
      data: { status: 'APPROVED' },
      include: { vendor: true }
    });

    audit.unshift({
      id:`AU-${Date.now()}`,
      actor:(req as any).user.name,
      action:'Approved purchase order',
      target:po.number,
      time:'Just now',
      severity:'success'
    });

    return ok(res,{
      id:po.number,
      vendor:po.vendor.name,
      date:po.createdAt.toISOString().slice(0,10),
      amount:Number(po.total),
      status:po.status,
      items:po.items
    });

  } catch(error) {
    console.error('PURCHASE_ORDER_APPROVE_ERROR',error);
    return fail(res,500,'PURCHASE_ORDER_APPROVE_FAILED','Unable to approve purchase order.');
  }
});
router.post('/goods-receipts',auth,roles('ADMIN','WAREHOUSE'),async(req,res)=>{
  const p=z.object({
    purchaseOrderId:z.string().min(3),
    sku:z.string().min(2),
    quantity:z.number().int().positive(),
    idempotencyKey:z.string().min(8).optional()
  }).safeParse(req.body);

  if(!p.success)return fail(res,400,'VALIDATION_ERROR','Receipt details are invalid.');

  const idempotencyKey=p.data.idempotencyKey ?? req.header('Idempotency-Key') ?? randomUUID();

  if(idempotencyKey.length<8 || idempotencyKey.length>200){
    return fail(res,400,'INVALID_IDEMPOTENCY_KEY','Idempotency key must contain 8 to 200 characters.');
  }

  try {
    const purchaseOrder=await prisma.purchaseOrder.findUnique({
      where:{number:p.data.purchaseOrderId}
    });

    if(!purchaseOrder){
      return fail(res,404,'PURCHASE_ORDER_NOT_FOUND','Purchase order not found.');
    }

    if(purchaseOrder.status!=='APPROVED'){
      return fail(res,409,'PURCHASE_ORDER_NOT_APPROVED','Goods can only be received against an approved purchase order.');
    }

    const item=await prisma.inventoryItem.findUnique({
      where:{sku:p.data.sku}
    });

    if(!item){
      return fail(res,404,'SKU_NOT_FOUND','Inventory item not found.');
    }

    const result=await prisma.$transaction(async(tx)=>{
      const existing=await tx.stockMovement.findUnique({
        where:{idempotencyKey}
      });

      if(existing){
        const current=await tx.inventoryItem.findUniqueOrThrow({
          where:{id:existing.inventoryItemId}
        });

        return {
          receiptId:existing.id,
          purchaseOrderId:existing.reference,
          sku:existing.sku,
          quantity:Number(existing.quantity),
          status:'POSTED',
          newQuantity:Number(current.quantity),
          duplicate:true
        };
      }

      const movement=await tx.stockMovement.create({
        data:{
          inventoryItemId:item.id,
          sku:item.sku,
          warehouseId:item.warehouseId,
          movementType:'RECEIPT',
          quantity:p.data.quantity,
          reference:purchaseOrder.number,
          idempotencyKey
        }
      });

      const updated=await tx.inventoryItem.update({
        where:{id:item.id},
        data:{
          quantity:{increment:p.data.quantity}
        }
      });

      return {
        receiptId:movement.id,
        purchaseOrderId:purchaseOrder.number,
        sku:item.sku,
        quantity:p.data.quantity,
        status:'POSTED',
        newQuantity:Number(updated.quantity),
        duplicate:false
      };
    });

    return ok(res,result,result.duplicate?200:201);

  } catch(error) {
    if((error as {code?:string})?.code==='P2002'){
      const existing=await prisma.stockMovement.findUnique({
        where:{idempotencyKey}
      });

      if(existing){
        const current=await prisma.inventoryItem.findUnique({
          where:{id:existing.inventoryItemId}
        });

        return ok(res,{
          receiptId:existing.id,
          purchaseOrderId:existing.reference,
          sku:existing.sku,
          quantity:Number(existing.quantity),
          status:'POSTED',
          newQuantity:current?Number(current.quantity):null,
          duplicate:true
        });
      }
    }

    console.error('GOODS_RECEIPT_ERROR',error);
    return fail(res,500,'GOODS_RECEIPT_FAILED','Unable to process goods receipt.');
  }
});

router.get('/inventory',auth,async(_req,res)=>{
  try {
    const items=await prisma.inventoryItem.findMany({
      include:{warehouse:true},
      orderBy:{sku:'asc'}
    });

    return ok(res,items.map(item=>{
      const quantity=Number(item.quantity);
      const reorder=Number(item.reorder);
      const unitCost=Number(item.unitCost);

      return {
        sku:item.sku,
        name:item.name,
        category:item.category,
        warehouse:item.warehouse.name,
        quantity,
        reorder,
        unitCost,
        value:quantity*unitCost,
        health:quantity<=reorder?'LOW':'HEALTHY'
      };
    }));
  } catch(error) {
    console.error('INVENTORY_FETCH_ERROR',error);
    return fail(res,500,'INVENTORY_FETCH_FAILED','Unable to fetch inventory.');
  }
});
router.get('/sales-orders',auth,async(_req,res)=>{
  try {
    const records = await prisma.salesOrder.findMany({
      orderBy: { createdAt: 'desc' }
    });

    ok(res, records.map(order => ({
      id: order.number,
      customer: order.customerName,
      date: order.createdAt.toISOString().slice(0,10),
      amount: Number(order.total),
      status: order.status
    })));
  } catch (error) {
    console.error('SALES_ORDER_LIST_ERROR', error);
    fail(res,500,'SALES_ORDER_LIST_FAILED','Unable to load sales orders.');
  }
});

router.post('/sales-orders',auth,roles('ADMIN','SALES'),async(req,res)=>{
  const p=z.object({
    customer:z.string().trim().min(2).max(160),
    amount:z.number().positive()
  }).safeParse(req.body);

  if(!p.success)return fail(res,400,'VALIDATION_ERROR','Sales order details are invalid.');

  try {
    const order = await prisma.salesOrder.create({
      data: {
        number: `SO-${Date.now()}-${randomUUID().slice(0,8)}`,
        customerName: p.data.customer,
        total: p.data.amount,
        status: 'DRAFT'
      }
    });

    ok(res,{
      id: order.number,
      customer: order.customerName,
      date: order.createdAt.toISOString().slice(0,10),
      amount: Number(order.total),
      status: order.status
    },201);
  } catch (error) {
    console.error('SALES_ORDER_CREATE_ERROR', error);
    fail(res,500,'SALES_ORDER_CREATE_FAILED','Unable to create sales order.');
  }
});

router.get('/invoices',auth,async(_req,res)=>{
  try {
    const records = await prisma.invoice.findMany({
      orderBy: { createdAt: 'desc' }
    });

    ok(res, records.map(invoice => ({
      id: invoice.number,
      party: invoice.partyName,
      due: invoice.dueDate.toISOString().slice(0,10),
      amount: Number(invoice.total),
      status: invoice.status
    })));
  } catch (error) {
    console.error('INVOICE_LIST_ERROR', error);
    fail(res,500,'INVOICE_LIST_FAILED','Unable to load invoices.');
  }
});

router.post('/invoices',auth,roles('ADMIN','FINANCE','SALES'),async(req,res)=>{
  const p=z.object({
    party:z.string().trim().min(2).max(160),
    amount:z.number().positive(),
    due:z.string().min(8).max(40)
  }).safeParse(req.body);

  if(!p.success)return fail(res,400,'VALIDATION_ERROR','Invoice details are invalid.');

  const dueDate = new Date(p.data.due);

  if(Number.isNaN(dueDate.getTime())) {
    return fail(res,400,'VALIDATION_ERROR','Invoice due date is invalid.');
  }

  try {
    const invoice = await prisma.invoice.create({
      data: {
        number: `INV-${Date.now()}-${randomUUID().slice(0,8)}`,
        partyName: p.data.party,
        total: p.data.amount,
        dueDate,
        status: 'DRAFT'
      }
    });

    ok(res,{
      id: invoice.number,
      party: invoice.partyName,
      due: invoice.dueDate.toISOString().slice(0,10),
      amount: Number(invoice.total),
      status: invoice.status
    },201);
  } catch (error) {
    console.error('INVOICE_CREATE_ERROR', error);
    fail(res,500,'INVOICE_CREATE_FAILED','Unable to create invoice.');
  }
});
router.get('/finance/accounts',auth,async(_req,res)=>{
  try {
    const accounts = await prisma.account.findMany({
      where: { active: true },
      orderBy: { code: 'asc' }
    });

    const lines = await prisma.journalLine.findMany({
      where: { journalEntry: { status: 'POSTED' } },
      select: {
        accountCode: true,
        debit: true,
        credit: true
      }
    });

    const totals = new Map<string,{debit:number,credit:number}>();

    for (const line of lines) {
      const current = totals.get(line.accountCode) || {debit:0,credit:0};
      current.debit += Number(line.debit);
      current.credit += Number(line.credit);
      totals.set(line.accountCode,current);
    }

    const result = accounts.map(account => {
      const total = totals.get(account.code) || {debit:0,credit:0};
      const creditNormal = ['LIABILITY','EQUITY','REVENUE'].includes(account.type.toUpperCase());
      const balance = creditNormal
        ? total.credit - total.debit
        : total.debit - total.credit;

      return {
        id: account.id,
        code: account.code,
        name: account.name,
        type: account.type,
        balance: Number(balance.toFixed(2)),
        active: account.active
      };
    });

    ok(res,result);
  } catch (error) {
    console.error('FINANCE_ACCOUNTS_ERROR',error);
    fail(res,500,'FINANCE_ACCOUNTS_FAILED','Unable to load finance accounts.');
  }
});

router.post('/finance/journals',auth,roles('ADMIN','FINANCE'),async(req,res)=>{
  try {
    const legacy = z.object({
      reference: z.string().min(2),
      debit: z.number().finite().nonnegative(),
      credit: z.number().finite().nonnegative()
    }).safeParse(req.body);

    if (legacy.success && !Array.isArray(req.body?.lines)) {
      if (Math.abs(legacy.data.debit-legacy.data.credit)>0.005) {
        return fail(res,422,'UNBALANCED_JOURNAL','Journal entry must balance: debit must equal credit.');
      }
      return fail(res,400,'JOURNAL_LINES_REQUIRED','Provide account-coded journal lines.');
    }

    const p = z.object({
      reference: z.string().trim().min(2).max(100),
      lines: z.array(z.object({
        accountCode: z.string().trim().min(1),
        debit: z.number().finite().nonnegative(),
        credit: z.number().finite().nonnegative()
      })).min(2).max(100)
    }).safeParse(req.body);

    if (!p.success) {
      return fail(res,400,'VALIDATION_ERROR','Provide a reference and at least two valid journal lines.');
    }

    const debitTotal = p.data.lines.reduce((sum,line)=>sum+line.debit,0);
    const creditTotal = p.data.lines.reduce((sum,line)=>sum+line.credit,0);

    if (p.data.lines.some(line =>
      (line.debit === 0 && line.credit === 0) ||
      (line.debit > 0 && line.credit > 0)
    )) {
      return fail(res,400,'INVALID_JOURNAL_LINE','Each line must contain either a positive debit or a positive credit, not both.');
    }

    if (Math.abs(debitTotal-creditTotal)>0.005) {
      return fail(res,422,'UNBALANCED_JOURNAL','Journal entry must balance: total debit must equal total credit.');
    }

    const codes = [...new Set(p.data.lines.map(line=>line.accountCode))];

    const validAccounts = await prisma.account.findMany({
      where: { code: { in: codes }, active: true },
      select: { code: true }
    });

    const validCodes = new Set(validAccounts.map(account=>account.code));
    const invalidCodes = codes.filter(code=>!validCodes.has(code));

    if (invalidCodes.length) {
      return fail(res,400,'INVALID_ACCOUNT_CODE',`Unknown or inactive account code(s): ${invalidCodes.join(', ')}`);
    }

    const entry = await prisma.journalEntry.create({
      data: {
        reference: p.data.reference,
        status: 'POSTED',
        lines: {
          create: p.data.lines.map(line=>({
            accountCode: line.accountCode,
            debit: line.debit,
            credit: line.credit
          }))
        }
      },
      include: { lines: true }
    });

    ok(res,{
      id: entry.id,
      reference: entry.reference,
      status: entry.status,
      createdAt: entry.createdAt,
      debitTotal: Number(debitTotal.toFixed(2)),
      creditTotal: Number(creditTotal.toFixed(2)),
      lines: entry.lines.map(line=>({
        id: line.id,
        accountCode: line.accountCode,
        debit: Number(line.debit),
        credit: Number(line.credit)
      }))
    },201);
  } catch (error:any) {
    if (error?.code === 'P2002') {
      return fail(res,409,'DUPLICATE_JOURNAL_REFERENCE','This journal reference already exists.');
    }

    console.error('FINANCE_JOURNAL_ERROR',error);
    fail(res,500,'FINANCE_JOURNAL_FAILED','Unable to create journal entry.');
  }
});
router.get('/audit',auth,(_req,res)=>ok(res,audit));
router.post('/assistant',auth,async(req,res)=>{
  const p=z.object({message:z.string().min(2).max(1000)}).safeParse(req.body);
  if(!p.success)return fail(res,400,'VALIDATION_ERROR','Ask a question using at least two characters.');
  const q=p.data.message.toLowerCase();
  let answer='I can help summarize purchasing, inventory, sales and finance records. Try asking about low stock, pending approvals, revenue or invoices.';
  let sources:string[]=[];
  if(q.includes('stock')||q.includes('inventory')) {
    const items = await prisma.inventoryItem.findMany({
      include: { warehouse: true },
      orderBy: { sku: 'asc' }
    });

    const low = items.filter(item =>
      Number(item.quantity) <= Number(item.reorder)
    );

    const lowDetails = low.map(item =>
      `${item.name} (${Number(item.quantity)} units, reorder level ${Number(item.reorder)})`
    );

    answer = `${items.length} inventory item(s) found. ${low.length} item(s) are at or below their reorder threshold. ${lowDetails.length ? 'Low-stock items: ' + lowDetails.join(', ') + '.' : 'No items are currently below their reorder threshold.'}`;

    sources = ['Inventory register'];
  }
  else if(q.includes('purchase')||q.includes('approval')) {
    const pending = await prisma.purchaseOrder.findMany({
      where: { status: 'PENDING_APPROVAL' },
      select: { total: true }
    });
    const pendingTotal = pending.reduce((sum, po) => sum + Number(po.total), 0);
    answer = `${pending.length} purchase order(s) are waiting for approval, with a combined value of ${pendingTotal.toLocaleString('en-IN',{style:'currency',currency:'INR'})}.`;
    sources = ['Purchase order register'];
  }
  else if(q.includes('revenue')||q.includes('sales')) {
    const paidOrders = await prisma.salesOrder.findMany({
      where: { status: 'PAID' },
      select: { total: true }
    });
    const paidRevenue = paidOrders.reduce((sum, order) => sum + Number(order.total), 0);
    answer = `${paidOrders.length} paid sales order(s) recorded. Paid revenue: ${paidRevenue.toLocaleString('en-IN',{style:'currency',currency:'INR'})}.`;
    sources = ['Sales order register'];
  }
  else if(q.includes('invoice')) {
    const openInvoices = await prisma.invoice.findMany({
      where: { status: { not: 'PAID' } },
      select: { total: true }
    });
    const outstanding = openInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0);
    answer = `${openInvoices.length} invoice(s) are not marked paid, totalling ${outstanding.toLocaleString('en-IN',{style:'currency',currency:'INR'})}.`;
    sources = ['Invoice register'];
  }
  ok(res,{answer,sources,provider:'deterministic-demo',disclaimer:'Demo assistant: verify figures in the source module before taking action.'});
});
app.use('/api/v1',router);
app.get('/health',(_req,res)=>ok(res,{status:'ok',service:'enterprisex-api'}));
app.get('/api/docs',(_req,res)=>res.json({name:'EnterpriseX API',version:'1.0.0',basePath:'/api/v1',openapi:'./openapi.yaml'}));
app.use((err:any,_req:Request,res:Response,_next:NextFunction)=>{ console.error('API_ERROR',err?.message); fail(res,500,'INTERNAL_ERROR','Something went wrong. Please retry.'); });
const port=Number(process.env.PORT||4000);
if(require.main===module) app.listen(port,()=>console.log(`EnterpriseX API listening on ${port}`));
export default app;

