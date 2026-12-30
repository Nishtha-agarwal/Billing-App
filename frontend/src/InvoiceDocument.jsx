import React from 'react';
import './invoice.css';

export const formatMoney = value => Number(value || 0).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const formatDate = value => value ? new Date(value).toLocaleDateString('en-GB', {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'UTC'}) : '';

function integerWords(n) {
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  if (n < 20) return ones[n];
  if (n < 100) return [tens[Math.floor(n/10)], ones[n%10]].filter(Boolean).join(' ');
  for (const [size, label] of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand'],[100,'Hundred']]) {
    if (n >= size) return [integerWords(Math.floor(n/size)),label,integerWords(n%size)].filter(Boolean).join(' ');
  }
}
export function amountWords(value) {
  const paise = Math.round(Number(value || 0)*100);
  const rupees = Math.floor(paise/100);
  return 'Rupees ' + (integerWords(rupees) || 'Zero') + (paise%100 ? ' and ' + integerWords(paise%100) + ' Paise' : '') + ' Only';
}

// Shared by the preview, browser print and server-side PDF download.
const plain = value => Number(value || 0).toLocaleString('en-IN', {useGrouping: false, maximumFractionDigits: 2});

export default function InvoiceDocument({invoice}) {
  const s = invoice.shop_snapshot || {};
  const gst = invoice.invoice_type === 'gst';
  const inter = invoice.supply_type === 'inter';
  const items = invoice.items || [];
  const tax = Number(invoice.tax_total || 0);
  const centralTax = Math.round(tax * 50) / 100;
  const units = [...new Set(items.map(x => x.unit || ''))];
  const unit = units.length === 1 ? units[0] : '';
  const widths = gst ? [7, 27, 9, 12, 9, 8, 14, 14] : [7, 32, 10, 12, 10, 15, 14];
  const blankHeight = Math.max(8, 85 - items.length * 6) + 'mm';
  const taxRows = !gst ? [] : inter ? [['IGST', tax]] : [['CGST', centralTax], ['SGST', tax - centralTax]];
  const totals = [['Total', invoice.subtotal], ...taxRows,
    ['Other Charges if any', invoice.other_charges], ['Discount If Any', invoice.discount], ['G.Total', invoice.grand_total]];

  return <article className="invoice-paper">
    <div className="invoice-frame">
      <section className="inv-heading">
        {s.header_line && <div className="inv-top">{s.header_line}</div>}
        <h1>{s.name}</h1>
        {s.address && <div className="inv-address inv-multiline">{s.address}</div>}
        {s.gstin && <div>GSTN:{s.gstin}</div>}
        {s.fssai && <div>FSSAI:{s.fssai}</div>}
        {s.phone && <div>Mob:{s.phone}</div>}
        {s.email && <div>{s.email}</div>}
      </section>

      <div className="inv-title">{gst ? 'Tax Invoice' : 'Bill Of Supply'}</div>
      <section className="inv-pair">
        <table><colgroup><col style={{width:'40%'}}/><col/></colgroup><tbody>
          <tr><th>Customer Name</th><td>{invoice.customer_name}</td></tr>
          <tr><th>Mob No.</th><td>{invoice.customer_phone}</td></tr>
          <tr className="inv-tall"><th>Address</th><td className="inv-multiline">{invoice.customer_address}</td></tr>
          <tr><th>GSTN:</th><td>{invoice.customer_gstin}</td></tr>
        </tbody></table>
        <table><colgroup><col style={{width:'42%'}}/><col/></colgroup><tbody>
          <tr><th colSpan="2" className="inv-center">Original</th></tr>
          <tr><th>Invoice No :</th><td className="inv-center">{invoice.invoice_no}</td></tr>
          <tr className="inv-tall"><th>Date:</th><td className="inv-center">{formatDate(invoice.created_at)}</td></tr>
          <tr><th>Sale Type :</th><td className="inv-center">{inter ? 'Inter State Sale' : 'State Sale'}</td></tr>
          {gst && invoice.place_of_supply && <tr><th>Place of Supply</th><td className="inv-center">{invoice.place_of_supply}</td></tr>}
        </tbody></table>
      </section>

      <table className="inv-items">
        <colgroup>{widths.map((w, i) => <col key={i} style={{width: w + '%'}}/>)}</colgroup>
        <thead><tr><th>S.No</th><th>Item Name</th><th>HSN</th><th>Rate</th>{gst && <th>GST %</th>}<th>BAGS</th><th>QTY{unit && '(' + unit + ')'}</th><th>Amount</th></tr></thead>
        <tbody>
          {items.map((x, i) => <tr key={i}>
            <td>{i + 1}</td><td>{x.product_name}</td><td>{x.hsn}</td><td>{plain(x.unit_price)}</td>{gst && <td>{x.gst_rate}</td>}
            <td>{x.bags ? plain(x.bags) : ''}</td><td>{x.quantity}{!unit && x.unit ? ' ' + x.unit : ''}</td><td>{plain(x.taxable_value)}</td>
          </tr>)}
          <tr className="inv-blank" style={{height: blankHeight}}>{widths.map((_, i) => <td key={i}/>)}</tr>
        </tbody>
      </table>

      <div className="inv-closing">
        <section className="inv-pair">
          <table><colgroup><col style={{width:'40%'}}/><col/></colgroup><tbody>
            {[['Bank Name', s.bank_name], ['Bank A/c', s.account_number], ['Bank IFSC', s.ifsc], ['Vehicle Number', invoice.vehicle_no],
              ...(s.account_name ? [['A/c Name', s.account_name]] : []), ...(s.branch ? [['Branch', s.branch]] : [])]
              .map(([label, value]) => <tr key={label}><th>{label}</th><td>{value}</td></tr>)}
          </tbody></table>
          <table><colgroup><col style={{width:'68%'}}/><col/></colgroup><tbody>
            {totals.map(([label, value]) => <tr key={label}><th>{label}</th><td className="inv-right">{value || label === 'G.Total' ? plain(value) : ''}</td></tr>)}
          </tbody></table>
        </section>
        <div className="inv-words"><b>Amount in Word:</b><span>{amountWords(invoice.grand_total)}</span></div>
        {invoice.notes && <div className="inv-notes inv-multiline">{invoice.notes}</div>}
        <footer className="inv-footer">
          <div className="inv-multiline">{s.terms}</div>
          <div className="inv-sign"><b>For {s.name}</b><b>{s.signature_label || 'Authorised Signature'}</b></div>
        </footer>
      </div>
    </div>
  </article>;
}
