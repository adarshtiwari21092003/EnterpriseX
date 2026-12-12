import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from './server';

describe('EnterpriseX API',()=>{
  it('serves health status',async()=>{
    const r=await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('ok');
  });

  it('rejects unauthenticated dashboard access',async()=>{
    const r=await request(app).get('/api/v1/dashboard/summary');
    expect(r.status).toBe(401);
  });

  it('rejects an unbalanced journal',async()=>{
    const login=await request(app).post('/api/v1/auth/login')
      .send({email:'admin@enterprisex.local',password:process.env.DEMO_ADMIN_PASSWORD});

    expect(login.status).toBe(200);

    const r=await request(app).post('/api/v1/finance/journals')
      .set('Authorization',`Bearer ${login.body.data.token}`)
      .send({reference:'TEST-1',debit:100,credit:90});

    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('UNBALANCED_JOURNAL');
  });

  it('rejects an unknown account code',async()=>{
    const login=await request(app).post('/api/v1/auth/login')
      .send({email:'admin@enterprisex.local',password:process.env.DEMO_ADMIN_PASSWORD});

    const r=await request(app).post('/api/v1/finance/journals')
      .set('Authorization',`Bearer ${login.body.data.token}`)
      .send({
        reference:`TEST-INVALID-${Date.now()}`,
        lines:[
          {accountCode:'INVALID-999',debit:100,credit:0},
          {accountCode:'4000',debit:0,credit:100}
        ]
      });

    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('INVALID_ACCOUNT_CODE');
  });

  it('rejects a journal line containing both debit and credit',async()=>{
    const login=await request(app).post('/api/v1/auth/login')
      .send({email:'admin@enterprisex.local',password:process.env.DEMO_ADMIN_PASSWORD});

    const r=await request(app).post('/api/v1/finance/journals')
      .set('Authorization',`Bearer ${login.body.data.token}`)
      .send({
        reference:`TEST-LINE-${Date.now()}`,
        lines:[
          {accountCode:'1000',debit:100,credit:50},
          {accountCode:'4000',debit:0,credit:50}
        ]
      });

    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('INVALID_JOURNAL_LINE');
  });

  it('rejects duplicate journal references',async()=>{
    const login=await request(app).post('/api/v1/auth/login')
      .send({email:'admin@enterprisex.local',password:process.env.DEMO_ADMIN_PASSWORD});

    const token=login.body.data.token;
    const reference=`TEST-DUPLICATE-${Date.now()}`;

    const body={
      reference,
      lines:[
        {accountCode:'1000',debit:125,credit:0},
        {accountCode:'4000',debit:0,credit:125}
      ]
    };

    const first=await request(app).post('/api/v1/finance/journals')
      .set('Authorization',`Bearer ${token}`)
      .send(body);

    expect(first.status).toBe(201);

    const second=await request(app).post('/api/v1/finance/journals')
      .set('Authorization',`Bearer ${token}`)
      .send(body);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('DUPLICATE_JOURNAL_REFERENCE');
  });
});
