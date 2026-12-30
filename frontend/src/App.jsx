import React, {useEffect, useState} from 'react';
import {LayoutDashboard, ReceiptText, Package, Users, Plus, Trash2, Printer, Store, Search, FileText, Settings, Download, Pencil, Eye} from 'lucide-react';
import InvoiceDocument, {formatMoney, formatDate} from './InvoiceDocument';

const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api' : '/api');
const money = n => '₹' + formatMoney(n);
const emptyShop = {name:'',address:'',phone:'',email:'',gstin:'',state:'',bank_name:'',account_name:'',account_number:'',ifsc:'',branch:'',signature_label:'Authorised Signature',header_line:'',fssai:'',terms:''};
const blankItem = () => ({product_name:'',hsn:'',unit:'Quintal',bags:'',quantity:1,unit_price:0,gst_rate:0});
const blankInvoice = () => ({invoice_no:'',created_at:'',customer_name:'',customer_phone:'',customer_address:'',customer_gstin:'',invoice_type:'non_gst',supply_type:'intra',place_of_supply:'',notes:'',vehicle_no:'',other_charges:'',discount:'',items:[blankItem()]});
const shopFields = [['name','Shop name'],['address','Shop address'],['phone','Phone'],['email','Email'],['gstin','GSTIN'],['state','State'],['bank_name','Bank name'],['account_name','Account name'],['account_number','Account number'],['ifsc','IFSC'],['branch','Branch'],['signature_label','Signature label'],['header_line','Top line (above shop name)'],['fssai','FSSAI number'],['terms','Terms (one per line)']];

async function request(path, options={}) {
  const response = await fetch(API + path, {...options, headers:{'Content-Type':'application/json', ...options.headers}});
  if (!response.ok) {
    let message = 'Request failed';
    try {const data = await response.json(); message = typeof data.detail === 'string' ? data.detail : message;} catch {}
    throw new Error(message);
  }
  return response.json();
}
const send = (method, data) => ({method, body:JSON.stringify(data)});

async function downloadInvoice(id, number) {
  const response = await fetch(API + '/invoices/' + id + '/pdf');
  if (!response.ok) {
    let message = 'PDF download failed';
    try {message = (await response.json()).detail || message;} catch {}
    throw new Error(message);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url; link.download = (number || 'invoice') + '.pdf'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}

function Fields({fields, value, onChange}) {
  return <div className="formgrid">{fields.map(([key,label])=><label key={key}>{label}
    {key === 'address' || key === 'terms' || key === 'customer_address' ? <textarea rows="2" value={value[key] || ''} onChange={e=>onChange(key,e.target.value)}/> :
    <input value={value[key] || ''} onChange={e=>onChange(key,e.target.value)}/>}</label>)}</div>;
}
function ShopFields({value,onChange}) {
  return <Fields fields={shopFields} value={value} onChange={onChange}/>;
}

function PrintPage({id}) {
  const [invoice,setInvoice] = useState(null), [error,setError] = useState('');
  useEffect(()=>{request('/invoices/'+id).then(setInvoice).catch(e=>setError(e.message));},[id]);
  return <div className="print-stage">
    <div className="print-tools"><a className="lightbtn" href="/">Back to billing</a><button className="primary" onClick={()=>window.print()} disabled={!invoice}><Printer size={16}/> Print</button>
      <button className="lightbtn" disabled={!invoice} onClick={()=>downloadInvoice(id,invoice.invoice_no).catch(e=>setError(e.message))}><Download size={16}/> Download PDF</button></div>
    {error && <div className="no-print notice">{error}</div>}
    {invoice ? <InvoiceDocument invoice={invoice}/> : !error && <div className="no-print">Loading invoice…</div>}
  </div>;
}

export default function App() {
  const printMatch = window.location.pathname.match(/^\/invoice-print\/(\d+)\/?$/);
  return printMatch ? <PrintPage id={printMatch[1]}/> : <Workspace/>;
}

function Workspace() {
  const [tab,setTab] = useState('Overview');
  const [products,setProducts] = useState([]), [invoices,setInvoices] = useState([]);
  const [shop,setShop] = useState(emptyShop), [shopForm,setShopForm] = useState(emptyShop);
  const [draft,setDraft] = useState(blankInvoice), [editing,setEditing] = useState(null);
  const [notice,setNotice] = useState(''), [search,setSearch] = useState('');
  const [product,setProduct] = useState({name:'',sku:'',price:'',gst_rate:0,stock:0});
  const [busy,setBusy] = useState(false);
  async function load() {
    try {
      const [p,i,s] = await Promise.all([request('/products'),request('/invoices'),request('/shop-settings')]);
      setProducts(p); setInvoices(i); setShop(s); setShopForm(s);
    } catch(e) {setNotice(e.message);}
  }
  useEffect(()=>{load();},[]);
  const change = (k,v)=>setDraft(d=>({...d,[k]:v}));
  const updateItem = (i, patch)=>setDraft(d=>({...d,items:d.items.map((x,j)=>j===i?{...x,...patch}:x)}));
  function newBill() {setDraft(blankInvoice());setEditing(null);setTab('New bill');setNotice('');}
  async function editBill(id) {
    try {
      const i=await request('/invoices/'+id);
      setDraft({...i,created_at:i.created_at?.slice(0,10) || ''});setEditing(id);setTab('New bill');setNotice('');
    } catch(e) {setNotice(e.message);}
  }
  async function saveBill(e) {
    e.preventDefault(); setBusy(true);
    try {
      const body = {invoice_no:draft.invoice_no || null, created_at:draft.created_at || null,
        customer_name:draft.customer_name || 'Walk-in Customer', customer_phone:draft.customer_phone,
        customer_address:draft.customer_address,customer_gstin:draft.customer_gstin,
        invoice_type:draft.invoice_type,supply_type:draft.supply_type,place_of_supply:draft.place_of_supply,
        notes:draft.notes,vehicle_no:draft.vehicle_no,other_charges:+draft.other_charges || 0,discount:+draft.discount || 0,shop_snapshot:editing ? draft.shop_snapshot : null,
        items:draft.items.map(x=>({product_name:x.product_name,hsn:x.hsn || '',unit:x.unit || '',bags:+x.bags || 0,
          quantity:+x.quantity,unit_price:+x.unit_price,gst_rate:+x.gst_rate || 0}))};
      const saved=await request('/invoices'+(editing?'/'+editing:''),send(editing?'PUT':'POST',body));
      window.location.assign('/invoice-print/'+saved.id);
    } catch(e) {setNotice(e.message);} finally {setBusy(false);}
  }
  async function saveShop(e) {
    e.preventDefault();
    try {const s=await request('/shop-settings',send('PUT',shopForm));setShop(s);setShopForm(s);setNotice('Shop settings saved.');}
    catch(e) {setNotice(e.message);}
  }
  async function saveProduct(e) {
    e.preventDefault();
    try {await request('/products',send('POST',{...product,price:+product.price,gst_rate:+product.gst_rate,stock:+product.stock}));
      setProduct({name:'',sku:'',price:'',gst_rate:0,stock:0});await load();setNotice('Product saved.');}
    catch(e) {setNotice(e.message);}
  }
  const subtotal=draft.items.reduce((s,x)=>s+Math.round((+x.quantity||0)*(+x.unit_price||0)*100)/100,0);
  const tax=draft.invoice_type==='gst'?draft.items.reduce((s,x)=>s+Math.round((+x.quantity||0)*(+x.unit_price||0)*(+x.gst_rate||0))/100,0):0;
  const nav=[['Overview',LayoutDashboard],['New bill',ReceiptText],['Products',Package],['Invoices',FileText],['Customers',Users],['Shop Details',Settings]];
  return <div className="shell"><aside className="sidebar">
    <div className="brand"><div className="brandicon"><Store size={20}/></div><div><b>ShopBill</b><small>Billing desk</small></div></div>
    <div className="navlabel">WORKSPACE</div>
    {nav.map(([n,I])=><button key={n} className={'nav '+(tab===n?'active':'')} onClick={()=>{if(n==='New bill') newBill(); else {setTab(n);setNotice('');}}}><I size={18}/>{n}</button>)}
    <div className="sidebottom"><div className="avatar">S</div><div><b>Shop Admin</b><small>Single store</small></div></div>
  </aside><main className="main">
    <header><div><span className="eyebrow">SHOP MANAGEMENT / {tab.toUpperCase()}</span><h1>{tab}</h1><p className="muted">Manage your shop billing in one place.</p></div>
      <button className="primary" onClick={newBill}><Plus size={17}/> Create bill</button></header>
    {notice && <div className="notice" onClick={()=>setNotice('')}>{notice}<span>×</span></div>}
    {tab==='Overview' && <>
      <section className="stats">{[['Total sales',money(invoices.reduce((s,x)=>s+x.grand_total,0))],['Invoices created',invoices.length],['Products',products.length],['Tax collected',money(invoices.reduce((s,x)=>s+x.tax_total,0))]].map(([label,value])=><div className="stat" key={label}><div className="stathead">{label}</div><strong>{value}</strong></div>)}</section>
      <section className="panel"><div className="panelhead"><h2>Recent invoices</h2><button className="linkbtn" onClick={()=>setTab('Invoices')}>View all</button></div>
        <InvoiceTable invoices={invoices.slice(0,6)} onEdit={editBill} onDownload={(id,n)=>downloadInvoice(id,n).catch(e=>setNotice(e.message))}/></section>
      {!shop.name && <section className="tip"><Store/><div><b>Set up your shop profile</b><p>Enter your shop and bank details in Shop Details before issuing invoices.</p></div></section>}
    </>}
    {tab==='Shop Details' && <section className="panel"><h2>Shop settings</h2><p className="muted">These details appear on new invoices. Saved invoices retain their shop details.</p>
      <form onSubmit={saveShop}><ShopFields value={shopForm} onChange={(k,v)=>setShopForm(s=>({...s,[k]:v}))}/><button className="primary">Save settings</button></form></section>}
    {tab==='New bill' && <form onSubmit={saveBill} className="billgrid"><section className="panel">
      <div className="panelhead"><h2>{editing?'Edit invoice':'Invoice details'}</h2></div>
      <Fields fields={[['invoice_no','Invoice number (optional)'],['customer_name','Customer name'],['customer_phone','Phone'],['customer_address','Customer address'],['customer_gstin','Customer GSTIN'],['vehicle_no','Vehicle number'],['place_of_supply','Place of supply'],['notes','Notes']]} value={draft} onChange={change}/>
      <div className="formgrid"><label>Invoice date<input type="date" value={draft.created_at} onChange={e=>change('created_at',e.target.value)}/></label>
        <label>Invoice type<select value={draft.invoice_type} onChange={e=>change('invoice_type',e.target.value)}><option value="non_gst">Non-GST</option><option value="gst">GST</option></select></label>
        <label>Supply type<select value={draft.supply_type} onChange={e=>change('supply_type',e.target.value)}><option value="intra">Intra-state</option><option value="inter">Inter-state</option></select></label></div>
      <div className="formgrid">{[['other_charges','Other charges'],['discount','Discount']].map(([k,l])=><label key={k}>{l}<input type="number" min="0" step="any" value={draft[k]} onChange={e=>change(k,e.target.value)}/></label>)}</div>
      <div className="itemshead"><h3>Items</h3><button type="button" className="lightbtn" onClick={()=>change('items',[...draft.items,blankItem()])}><Plus size={15}/> Add item</button></div>
      {draft.items.map((x,i)=><div className="edit-item" key={i}>
        <label>Item<input required list="product-list" value={x.product_name} onChange={e=>{
          const p=products.find(p=>p.name===e.target.value);
          updateItem(i,p?{product_name:p.name,unit_price:p.price,gst_rate:p.gst_rate}:{product_name:e.target.value});
        }}/></label>
        <div className="item-fields">{[['hsn','HSN'],['unit','Unit'],['bags','Bags'],['quantity','Qty'],['unit_price','Rate'],...(draft.invoice_type==='gst'?[['gst_rate','GST %']]:[])].map(([k,l])=><label key={k}>{l}<input type={['bags','quantity','unit_price','gst_rate'].includes(k)?'number':'text'} min={k==='quantity'?'0.001':'0'} step="any" required={k==='quantity'||k==='unit_price'} value={x[k]} onChange={e=>updateItem(i,{[k]:e.target.value})}/></label>)}
        <button type="button" className="iconbtn" disabled={draft.items.length===1} onClick={()=>change('items',draft.items.filter((_,j)=>j!==i))}><Trash2 size={17}/></button></div>
      </div>)}
      <datalist id="product-list">{products.map(p=><option key={p.id} value={p.name}/>)}</datalist>
      {editing && <details><summary>Invoice shop details</summary><ShopFields value={draft.shop_snapshot || shop} onChange={(k,v)=>change('shop_snapshot',{...(draft.shop_snapshot || shop),[k]:v})}/></details>}
      <div className="billfoot"><button className="primary" disabled={busy}>{editing?'Update and view invoice':'Save and view invoice'}</button></div>
    </section><section className="panel summary"><h2>Bill summary</h2><div className="summaryline"><span>Subtotal</span><b>{money(subtotal)}</b></div>
      {draft.invoice_type==='gst' && <div className="summaryline"><span>Tax</span><b>{money(tax)}</b></div>}
      {[['Other charges',+draft.other_charges],['Discount',-draft.discount]].map(([l,v])=>v?<div className="summaryline" key={l}><span>{l}</span><b>{money(v)}</b></div>:null)}
      <div className="grand"><span>Total</span><strong>{money(subtotal+tax+(+draft.other_charges||0)-(+draft.discount||0))}</strong></div></section></form>}
    {tab==='Invoices' && <section className="panel"><h2>All invoices</h2><InvoiceTable invoices={invoices} onEdit={editBill} onDownload={(id,n)=>downloadInvoice(id,n).catch(e=>setNotice(e.message))}/></section>}
    {tab==='Products' && <div className="split"><section className="panel"><h2>Add product</h2><form className="stackform" onSubmit={saveProduct}>
      {[['name','Name'],['sku','SKU'],['price','Price'],['gst_rate','GST %'],['stock','Stock']].map(([k,l])=><label key={k}>{l}<input required={k==='name'||k==='price'} type={['price','gst_rate','stock'].includes(k)?'number':'text'} min="0" step={k==='stock'?'1':'any'} value={product[k]} onChange={e=>setProduct(p=>({...p,[k]:e.target.value}))}/></label>)}
      <button className="primary">Save product</button></form></section><section className="panel"><h2>Product catalogue</h2><div className="search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products"/></div>
      {products.filter(p=>p.name.toLowerCase().includes(search.toLowerCase())).map(p=><div className="productline" key={p.id}><b>{p.name}</b><strong>{money(p.price)}</strong></div>)}</section></div>}
    {tab==='Customers' && <section className="panel"><h2>Invoice customers</h2>{[...new Set(invoices.map(i=>i.customer_name))].map(n=><div className="productline" key={n}>{n}</div>)}</section>}
  </main></div>;
}

function InvoiceTable({invoices,onEdit,onDownload}) {
  return <div className="tablewrap"><table><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>DATE</th><th>TYPE</th><th>AMOUNT</th><th>ACTIONS</th></tr></thead>
    <tbody>{invoices.map(i=><tr key={i.id}><td><b>{i.invoice_no}</b></td><td>{i.customer_name}</td><td>{formatDate(i.created_at)}</td><td>{i.invoice_type==='gst'?'GST':'Non-GST'}</td><td>{money(i.grand_total)}</td>
      <td className="actions"><a title="View and print" href={'/invoice-print/'+i.id} target="_blank" rel="noreferrer"><Eye size={16}/></a>
        <button title="Edit invoice" onClick={()=>onEdit(i.id)}><Pencil size={16}/></button>
        <button title="Download PDF" onClick={()=>onDownload(i.id,i.invoice_no)}><Download size={16}/></button></td></tr>)}</tbody></table>
    {!invoices.length && <div className="empty">No invoices yet.</div>}</div>;
}

