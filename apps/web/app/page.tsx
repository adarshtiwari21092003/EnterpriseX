'use client';
import { useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, ShoppingCart, Boxes, Wallet, FileText, Truck, Users, ClipboardCheck, Settings, Bell, Search, Plus, ArrowUpRight, TrendingUp, Package, CircleDollarSign, AlertTriangle, Check, Bot, Send, X, Menu, ChevronDown, RefreshCw } from 'lucide-react';

const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:4000/api/v1';
const nav=[['Overview',LayoutDashboard],['Procurement',ShoppingCart],['Inventory',Boxes],['Sales',TrendingUp],['Finance',Wallet],['Invoices',FileText],['Vendors',Truck],['Approvals',ClipboardCheck],['Audit trail',Settings]] as const;
const fmt=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);

const seedPO=[{id:'PO-2026-0148',vendor:'Northstar Components',date:'2026-12-10',amount:28400,status:'PENDING_APPROVAL',items:4},{id:'PO-2026-0147',vendor:'Apex Office Supply',date:'2026-12-09',amount:12650,status:'APPROVED',items:8},{id:'PO-2026-0146',vendor:'BluePeak Logistics',date:'2026-12-08',amount:8900,status:'RECEIVED',items:2}];
const seedStock=[{sku:'PK-3320',name:'Protective Packaging Set',category:'Packaging',warehouse:'North',quantity:18,reorder:50,unitCost:12.8,value:230,health:'LOW'},{sku:'OF-1102',name:'Ergonomic Workstation Kit',category:'Office',warehouse:'Central',quantity:64,reorder:30,unitCost:215,value:13760,health:'HEALTHY'},{sku:'EL-2048',name:'Industrial Sensor Module',category:'Electronics',warehouse:'Central',quantity:248,reorder:80,unitCost:82.5,value:20460,health:'HEALTHY'}];
export default function Home(){
 const [token,setToken]=useState(''); const [user,setUser]=useState<any>(null); const [email,setEmail]=useState('admin@enterprisex.local'); const [password,setPassword]=useState(''); const [error,setError]=useState(''); const [authMode,setAuthMode]=useState<'login'|'register'>('login'); const [fullName,setFullName]=useState(''); const [confirmPassword,setConfirmPassword]=useState(''); const [section,setSection]=useState('Overview'); const [summary,setSummary]=useState<any>(null); const [vendors,setVendors]=useState<any[]>([]); const [pos,setPos]=useState<any[]>([]); const [stock,setStock]=useState<any[]>([]); const [orders,setOrders]=useState<any[]>([]); const [invoices,setInvoices]=useState<any[]>([]); const [accounts,setAccounts]=useState<any[]>([]); const [audit,setAudit]=useState<any[]>([]); const [query,setQuery]=useState(''); const [assistantOpen,setAssistantOpen]=useState(false); const [question,setQuestion]=useState(''); const [answer,setAnswer]=useState('Ask me about inventory, purchase approvals, revenue or invoices.'); const [busy,setBusy]=useState(false);
 async function api(path:string,options:any={}){const r=await fetch(`${API}${path}`,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...(options.headers||{})}});const j=await r.json();if(!r.ok)throw new Error(j.error?.message||'Request failed');return j.data;}
 async function load(t=token){try{const h={Authorization:`Bearer ${t}`};const get=async(p:string)=>{const r=await fetch(API+p,{headers:h});const j=await r.json();if(!r.ok)throw Error(j.error?.message);return j.data};const [s,v,p,i,o,a,au]=await Promise.all([get('/dashboard/summary'),get('/vendors'),get('/purchase-orders'),get('/inventory'),get('/sales-orders'),get('/finance/accounts'),get('/audit')]);setSummary(s);setVendors(v);setPos(p);setStock(i);setOrders(o);setAccounts(a);setAudit(au);const inv=await get('/invoices');setInvoices(inv);}catch(e:any){setError(e.message||'Could not load ERP data');}}
 async function login(e:any){e.preventDefault();setError('');try{const r=await fetch(`${API}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Login failed');setToken(j.data.token);setUser(j.data.user);await load(j.data.token);}catch(e:any){setError(e.message);}}
 async function register(e:any){
  e.preventDefault();
  setError('');

  if(password!==confirmPassword){
   setError('Passwords do not match.');
   return;
  }

  try{
   const r=await fetch(`${API}/auth/register`,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:fullName,email,password})
   });
   const j=await r.json();
   if(!r.ok)throw Error(j.error?.message||'Registration failed');

   setToken(j.data.token);
   setUser(j.data.user);
   await load(j.data.token);
  }catch(e:any){
   setError(e.message||'Could not create account.');
  }
 }
 function logout(){setToken('');setUser(null);setSummary(null);}
 async function ask(){if(!question.trim())return;setBusy(true);try{const d=await api('/assistant',{method:'POST',body:JSON.stringify({message:question})});setAnswer(`${d.answer}\n\nSources: ${d.sources.join(', ')||'General guidance'}\n${d.disclaimer}`);setQuestion('');}catch(e:any){setAnswer(e.message);}finally{setBusy(false);}}
 async function approve(id:string){try{await api(`/purchase-orders/${id}/approve`,{method:'POST'});await load();}catch(e:any){setError(e.message);}}
 const data=summary?.metrics||[];
 const rows=useMemo(()=>{if(section==='Procurement')return pos;if(section==='Inventory')return stock;if(section==='Sales')return orders;if(section==='Invoices')return invoices;if(section==='Vendors')return vendors;if(section==='Finance')return accounts;if(section==='Audit trail')return audit;return []},[section,pos,stock,orders,invoices,vendors,accounts,audit]);
 const filtered=rows.filter((r:any)=>JSON.stringify(r).toLowerCase().includes(query.toLowerCase()));
 if(!user)return <div className="login"><form className="login-card" onSubmit={authMode==='login'?login:register}>
  <div className="brand" style={{color:'#101828',padding:0}}><div className="brandmark">E</div><span>EnterpriseX</span></div>
  <h1>{authMode==='login'?'Welcome back':'Create your account'}</h1>
  <p>{authMode==='login'?'Sign in to your business operations workspace.':'Register to access the EnterpriseX workspace.'}</p>

  {authMode==='register'&&<>
   <label>Full name</label>
   <input type="text" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your full name" minLength={2} maxLength={100} required/>
  </>}

  <label>Work email</label>
  <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/>

  <label>Password</label>
  <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimum 8 characters" minLength={8} required/>

  {authMode==='register'&&<>
   <label>Confirm password</label>
   <input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter password" minLength={8} required/>
  </>}

  <button className="primary" type="submit">{authMode==='login'?'Sign in to workspace':'Create account'}</button>

  {error&&<p style={{color:'#d92d20'}}>{error}</p>}

  <p style={{marginTop:18,textAlign:'center'}}>
   {authMode==='login'?"Don't have an account? ":"Already have an account? "}
   <button type="button" onClick={()=>{setAuthMode(authMode==='login'?'register':'login');setError('');setPassword('');setConfirmPassword('');}} style={{background:'none',border:0,color:'#2563eb',fontWeight:700,cursor:'pointer'}}>
    {authMode==='login'?'Create account':'Sign in'}
   </button>
  </p>
 </form></div>; return <div className="shell"><aside className="sidebar"><div className="brand"><div className="brandmark">E</div><span>EnterpriseX</span></div><div className="workspace">Workspace</div><nav className="nav">{nav.map(([name,Icon])=><button key={name} onClick={()=>{setSection(name);setQuery('')}} className={section===name?'active':''}><Icon size={17}/><span>{name}</span></button>)}</nav><div className="sidebar-bottom"><div className="user-mini"><div className="avatar">{user.name.split(' ').map((x:string)=>x[0]).join('')}</div><div><strong>{user.name}</strong><small>{user.role} Â· Enterprise</small></div></div><button onClick={logout} style={{background:'none',border:0,color:'#98a2b3',fontSize:10,marginTop:14,cursor:'pointer'}}>Sign out â†—</button></div></aside>
 <main className="main"><header className="topbar"><div className="crumb">Enterprise / <b>{section}</b></div><div className="top-actions"><button className="iconbtn" onClick={()=>load()} title="Refresh"><RefreshCw size={15}/></button><button className="iconbtn" title="Notifications"><Bell size={16}/></button><div className="avatar">{user.name[0]}</div></div></header>
 <div className="content"><div className="welcome"><div><div className="eyebrow">Business overview Â· December 2026</div><h1>{section==='Overview'?'Good morning, '+user.name.split(' ')[0]+'':section}</h1><p>{section==='Overview'?'Hereâ€™s whatâ€™s happening across your business today.':'Manage and monitor your '+section.toLowerCase()+' operations.'}</p></div><button className="primary" onClick={()=>setAssistantOpen(!assistantOpen)}><Bot size={15} style={{verticalAlign:'middle',marginRight:7}}/> Ask Enterprise AI</button></div>
 {error&&<div className="card" style={{color:'#b42318',marginBottom:15,fontSize:12}}>{error}<button onClick={()=>setError('')} style={{float:'right',border:0,background:'none'}}>Ã—</button></div>}
 {section==='Overview'?<><div className="metrics">{data.map((m:any,i:number)=>{const Icon=[CircleDollarSign,ShoppingCart,Package,FileText][i];return <div className="card" key={m.label}><div className="metric-top"><span>{m.label}</span><div className="metric-icon"><Icon size={17}/></div></div><div className="metric-value">{i===0||i===2||i===3?fmt(m.value):m.value}</div><div className="metric-foot"><span className={m.tone==='positive'?'up':m.tone==='warning'?'warn':''}>{m.change}</span></div></div>})}</div>
 <div className="grid-main"><div className="card"><div className="card-head"><h2>Revenue performance</h2><span>Last 6 months Â· INR</span></div><div className="chart">{(summary?.revenue||[]).map((d:any,i:number)=><div className="bar-col" key={d.month}><b style={{fontSize:9,color:'#667085'}}>{d.value}</b><div className={`bar ${i===(summary?.revenue?.length||0)-1?'alt':''}`} style={{height:`${Math.max(4,Number(d.value)/Math.max(1,...summary.revenue.map((x:any)=>Number(x.value)))*150)}px`}}/><small>{d.month}</small></div>)}</div>{summary?.revenue?.length>0?<div className="legend"><span><i className="dot"/>Revenue</span><span>Source: live report</span></div>:<p style={{fontSize:12,color:'#98a2b3',padding:'12px 0'}}>Historical monthly revenue data is not available yet. No demo figures are displayed.</p>}</div><div className="card"><div className="card-head"><h2>Recent activity</h2><span>View all â†—</span></div><div className="activity">{(summary?.activity||audit).slice(0,4).map((a:any)=><div className="activity-row" key={a.id}><div className="activity-icon"><Check size={15}/></div><div><strong>{a.action}</strong><p>{a.actor} Â· {a.target} Â· {a.time}</p></div></div>)}</div></div></div>
 <div className="lower-grid"><div className="card"><div className="card-head"><h2>Purchase orders</h2><span onClick={()=>setSection('Procurement')} style={{cursor:'pointer'}}>View all â†—</span></div><table className="table"><thead><tr><th>Order</th><th>Vendor</th><th>Amount</th><th>Status</th></tr></thead><tbody>{pos.slice(0,3).map((p:any)=><tr key={p.id}><td><b>{p.id}</b></td><td>{p.vendor}</td><td>{fmt(p.amount)}</td><td><span className={`status ${p.status==='APPROVED'?'green':p.status==='RECEIVED'?'blue':''}`}>{p.status.replaceAll('_',' ')}</span></td></tr>)}</tbody></table></div>
 <div className="card"><div className="card-head"><h2>Inventory alerts</h2><span>Stock health</span></div>{stock.filter((s:any)=>s.quantity<=s.reorder).map((s:any)=><div className="low-stock" key={s.sku}><div><b>{s.name}</b><small>{s.sku} Â· Reorder at {s.reorder}</small></div><span className="pill">{s.quantity} left</span></div>)}{stock.every((s:any)=>s.quantity>s.reorder)&&<p style={{fontSize:12,color:'#039855'}}>All tracked stock levels are healthy.</p>}</div></div></>
 :<div className="module-view"><h2 className="module-title">{section} workspace</h2><p className="module-desc">Live records from the EnterpriseX business API. Use search to filter the current register.</p><div className="toolbar"><input className="search" placeholder={`Search ${section.toLowerCase()}...`} value={query} onChange={e=>setQuery(e.target.value)}/><button className="iconbtn" onClick={()=>load()}><RefreshCw size={15}/></button></div><div className="card table-card"><table className="table"><thead><tr>{(filtered[0]?Object.keys(filtered[0]):['No records']).slice(0,7).map(k=><th key={k}>{k.replace(/[A-Z]/g,m=>' '+m).replaceAll('_',' ')}</th>)}{section==='Procurement'&&<th>Action</th>}</tr></thead><tbody>{filtered.map((r:any,i:number)=><tr key={r.id||r.sku||r.code||i}>{Object.entries(r).slice(0,7).map(([k,v]:any)=><td key={k}>{typeof v==='number'&&['amount','balance','total','spend','value'].includes(k)?fmt(v):String(v)}</td>)}{section==='Procurement'&&<td>{r.status==='PENDING_APPROVAL'&&<button className="primary" style={{padding:'6px 9px',fontSize:10}} onClick={()=>approve(r.id)}>Approve</button>}</td>}</tr>)}</tbody></table>{filtered.length===0&&<p style={{padding:20,color:'#98a2b3',fontSize:12}}>No matching records found.</p>}</div></div>}
 <div style={{marginTop:25,fontSize:10,color:'#98a2b3'}}>EnterpriseX ERP Â· Demo environment Â· Data shown is seeded sample data</div></div></main>
 {assistantOpen&&<section className="assistant"><div className="assistant-head"><strong><Bot size={15} style={{verticalAlign:'middle',marginRight:7}}/>Enterprise AI Assistant</strong><button onClick={()=>setAssistantOpen(false)} style={{background:'none',border:0,color:'white'}}><X size={16}/></button></div><div className="assistant-body"><div className="bubble" style={{whiteSpace:'pre-wrap'}}>{answer}</div><p style={{fontSize:9,color:'#98a2b3',marginTop:10}}>Grounded demo assistant Â· verify in source module</p></div><form className="assistant-input" onSubmit={e=>{e.preventDefault();ask()}}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about your business..."/><button disabled={busy}><Send size={14}/></button></form></section>}
 </div>
}

