/* Invoice generator behavior: add/remove items, calculate GST and totals, update preview, print */

function formatCurrency(v){
	if (!isFinite(v)) v = 0;
	try{
		return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(v);
	}catch(e){
		return '₹'+Number(v).toFixed(2);
	}
}

const itemsContainer = () => document.getElementById('items');

function autoResize(textarea){
	if(!textarea) return;
	textarea.style.height = 'auto';
	const h = textarea.scrollHeight;
	textarea.style.height = (h + 2) + 'px';
}

function addItem(desc = '', qty = 1, price = 0, gst = 18){
	const container = itemsContainer();
	const row = document.createElement('div');
	row.className = 'item-row';
	row.innerHTML = `
		<textarea class="i-desc" rows="1" placeholder="Item description">${escapeHtml(desc)}</textarea>
		<input class="i-qty" type="number" min="0" value="${qty}">
		<input class="i-price" type="number" min="0" step="0.01" value="${price}">
		<input class="i-gst" type="number" min="0" step="0.1" value="${gst}">
		<div class="line-total">${formatCurrency(0)}</div>
		<button class="remove" title="Remove">✕</button>
	`;

	// events for inputs and textarea (autosize)
	row.querySelectorAll('input, textarea').forEach(i=>{
		i.addEventListener('input', ()=>{ recalc(); updatePreview(); });
		if(i.tagName && i.tagName.toLowerCase() === 'textarea'){
			autoResize(i);
			i.addEventListener('input', ()=> autoResize(i));
		}
	});

	row.querySelector('.remove').addEventListener('click', ()=>{ row.remove(); recalc(); updatePreview(); });

	container.appendChild(row);
	recalc();
	updatePreview();
	return row;
}

function escapeHtml(unsafe){
	return (''+unsafe).replace(/[&<>"']/g, function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#039;"}[m];});
}

function recalc(){
	const rows = document.querySelectorAll('#items .item-row');
	let subtotal = 0, totalGST = 0;
	rows.forEach(row=>{
		const q = parseFloat(row.querySelector('.i-qty').value) || 0;
		const p = parseFloat(row.querySelector('.i-price').value) || 0;
		const g = parseFloat(row.querySelector('.i-gst').value) || 0;
		const base = q * p;
		const gstAmt = base * (g/100);
		const lineTotal = base + gstAmt;
		row.querySelector('.line-total').textContent = formatCurrency(lineTotal);
		subtotal += base;
		totalGST += gstAmt;
	});

	const discount = parseFloat(document.getElementById('discount').value) || 0;
	const adjust = parseFloat(document.getElementById('adjust').value) || 0;
	const grand = subtotal + totalGST - discount + adjust;

	// update preview totals
	const ps = document.getElementById('pSubtotal');
	const pg = document.getElementById('pTotalGST');
	const pd = document.getElementById('pDiscount');
	const pgrand = document.getElementById('pGrandTotal');
	if(ps) ps.textContent = formatCurrency(subtotal);
	if(pg) pg.textContent = formatCurrency(totalGST);
	if(pd) pd.textContent = formatCurrency(discount);
	if(pgrand) pgrand.textContent = formatCurrency(grand);

	return {subtotal, totalGST, discount, adjust, grand};
}

function updatePreview(){
	// company & meta
	document.getElementById('pCompanyName').textContent = document.getElementById('companyName').value || 'Company Name';
	document.getElementById('pCompanyAddress').textContent = document.getElementById('companyAddress').value || '';
	document.getElementById('pInvoiceNumber').textContent = document.getElementById('invoiceNumber').value || '';
	const d = document.getElementById('invoiceDate').value;
	document.getElementById('pInvoiceDate').textContent = d ? (new Date(d)).toLocaleDateString() : '';

	// contacts
	document.getElementById('pBillTo').textContent = document.getElementById('billTo').value || '';
	document.getElementById('pShipTo').textContent = document.getElementById('shipTo').value || '';
	document.getElementById('pPhone').textContent = document.getElementById('customerPhone').value || '';

	// items
	const rows = document.querySelectorAll('#items .item-row');
	const pItems = document.getElementById('pItems');
	pItems.innerHTML = '';
	let idx = 1;
	let subtotal = 0, totalGST = 0;
	rows.forEach(row=>{
		const desc = row.querySelector('.i-desc').value || '';
		const q = parseFloat(row.querySelector('.i-qty').value) || 0;
		const p = parseFloat(row.querySelector('.i-price').value) || 0;
		const g = parseFloat(row.querySelector('.i-gst').value) || 0;
		const base = q * p;
		const gstAmt = base * (g/100);
		const tot = base + gstAmt;
		subtotal += base; totalGST += gstAmt;

		const div = document.createElement('div');
		div.className = 'preview-row';
		div.innerHTML = `
			<div class="col idx">${idx}</div>
			<div class="col desc">${escapeHtml(desc)}</div>
			<div class="col qty">${q}</div>
			<div class="col price">${formatCurrency(p)}</div>
			<div class="col gst">${g}% (${formatCurrency(gstAmt)})</div>
			<div class="col total">${formatCurrency(tot)}</div>
		`;
		pItems.appendChild(div);
		idx++;
	});

	const discount = parseFloat(document.getElementById('discount').value) || 0;
	const adjust = parseFloat(document.getElementById('adjust').value) || 0;
	const grand = subtotal + totalGST - discount + adjust;

	document.getElementById('pSubtotal').textContent = formatCurrency(subtotal);
	document.getElementById('pTotalGST').textContent = formatCurrency(totalGST);
	document.getElementById('pDiscount').textContent = formatCurrency(discount);
	document.getElementById('pGrandTotal').textContent = formatCurrency(grand);
}

function resetForm(){
	['companyName','companyAddress','invoiceNumber','invoiceDate','billTo','shipTo','customerPhone','discount','adjust'].forEach(id=>{
		const el = document.getElementById(id); if(!el) return; if(el.type==='date') el.value = ''; else el.value = '';
	});
	document.getElementById('items').innerHTML = '';
	addItem('',1,0,18);
	recalc();
	updatePreview();
}

function saveLocal(){
	const data = {
		companyName: document.getElementById('companyName').value,
		companyAddress: document.getElementById('companyAddress').value,
		invoiceNumber: document.getElementById('invoiceNumber').value,
		invoiceDate: document.getElementById('invoiceDate').value,
		billTo: document.getElementById('billTo').value,
		shipTo: document.getElementById('shipTo').value,
		customerPhone: document.getElementById('customerPhone').value,
		items: Array.from(document.querySelectorAll('#items .item-row')).map(r=>({
			desc: r.querySelector('.i-desc').value,
			qty: r.querySelector('.i-qty').value,
			price: r.querySelector('.i-price').value,
			gst: r.querySelector('.i-gst').value
		})),
		discount: document.getElementById('discount').value || 0,
		adjust: document.getElementById('adjust').value || 0
	};
	localStorage.setItem('invoice-draft', JSON.stringify(data));
	alert('Saved locally (browser storage)');
}

function loadLocal(){
	try{
		const raw = localStorage.getItem('invoice-draft');
		if(!raw) return false;
		const data = JSON.parse(raw);
		if(!data) return false;
		['companyName','companyAddress','invoiceNumber','invoiceDate','billTo','shipTo','customerPhone','discount','adjust'].forEach(id=>{
			const el = document.getElementById(id); if(!el) return; el.value = data[id] || '';
		});
		document.getElementById('items').innerHTML = '';
		if(Array.isArray(data.items)) data.items.forEach(it=> addItem(it.desc || '', it.qty||1, it.price||0, it.gst||18));
		recalc(); updatePreview();
		return true;
	}catch(e){return false}
}

// initialize
window.addEventListener('DOMContentLoaded', ()=>{
	document.getElementById('addItemBtn').addEventListener('click', ()=>{ addItem(); updatePreview(); });
	document.getElementById('updateBtn').addEventListener('click', ()=>{ recalc(); updatePreview(); });
	document.getElementById('printBtn').addEventListener('click', ()=>{ recalc(); updatePreview(); setTimeout(()=>window.print(), 200); });
	document.getElementById('resetBtn').addEventListener('click', resetForm);
	document.getElementById('saveBtn').addEventListener('click', saveLocal);

	// preset one item
	if(!loadLocal()) addItem('',1,0,18);

	// default date and invoice
	const invDate = document.getElementById('invoiceDate');
	if(invDate && !invDate.value) invDate.valueAsDate = new Date();
	const invNo = document.getElementById('invoiceNumber');
	if(invNo && !invNo.value) invNo.value = 'INV-' + String(Math.floor(1000 + Math.random()*9000));

	recalc(); updatePreview();
});

