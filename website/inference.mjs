// The preprocessing and tree traversal mirror the exported sklearn pipeline.
export const REQUIRED=['hotel','lead_time','arrival_date_year','arrival_date_month','arrival_date_week_number','arrival_date_day_of_month','stays_in_weekend_nights','stays_in_week_nights','adults','children','babies','meal','country','market_segment','distribution_channel','is_repeated_guest','previous_cancellations','previous_bookings_not_canceled','reserved_room_type','agent','customer_type'];
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
export function numeric(v){return v===null||v===undefined||String(v).trim()===''?NaN:Number(v);}
export function engineer(r){
 const m=months.indexOf(r.arrival_date_month),y=numeric(r.arrival_date_year),d=numeric(r.arrival_date_day_of_month);
 const date=new Date(Date.UTC(y,m,d)),n=numeric(r.stays_in_week_nights)+numeric(r.stays_in_weekend_nights);
 const c=numeric(r.children),b=numeric(r.babies),p=numeric(r.previous_cancellations)+numeric(r.previous_bookings_not_canceled);
 return {...r,agent:Number.isFinite(numeric(r.agent))?String(Number(r.agent).toFixed(1)):'Unknown',country:r.country||'Unknown',total_nights:n,
 total_guests:numeric(r.adults)+c+b,has_children:c>0||b>0?1:(Number.isNaN(c)||Number.isNaN(b)?NaN:0),
 weekend_share:n>0?numeric(r.stays_in_weekend_nights)/n:NaN,has_prior_history:p>0?1:0,
 previous_cancellation_ratio:p>0?numeric(r.previous_cancellations)/p:NaN,
 arrival_weekday:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][date.getUTCDay()],
 arrival_month_sin:Math.sin(2*Math.PI*m/12),arrival_month_cos:Math.cos(2*Math.PI*m/12)};
}
export function validate(r,line){
 const m=months.indexOf(r.arrival_date_month),y=numeric(r.arrival_date_year),d=numeric(r.arrival_date_day_of_month),date=new Date(Date.UTC(y,m,d));
 if(m<0||!Number.isInteger(y)||y<1900||y>2200||date.getUTCMonth()!==m||date.getUTCDate()!==d)throw Error(`Row ${line}: enter a valid arrival date; use full English month names.`);
 for(const key of ['lead_time','arrival_date_week_number','stays_in_weekend_nights','stays_in_week_nights','adults','babies','is_repeated_guest','previous_cancellations','previous_bookings_not_canceled']){
  const v=numeric(r[key]);if(!Number.isFinite(v)||v<0||!Number.isInteger(v))throw Error(`Row ${line}: ${key} must be a non-negative whole number.`);
 }
 if(r.children!==''&&r.children!==null&&r.children!==undefined&&(!Number.isInteger(numeric(r.children))||numeric(r.children)<0))throw Error(`Row ${line}: children must be blank or a non-negative whole number.`);
 if(![0,1].includes(numeric(r.is_repeated_guest)))throw Error(`Row ${line}: is_repeated_guest must be 0 or 1.`);
 if(numeric(r.arrival_date_week_number)<1||numeric(r.arrival_date_week_number)>53)throw Error(`Row ${line}: arrival_date_week_number must be between 1 and 53.`);
}
export function vector(row,m){
 const vals=m.numeric.map(k=>numeric(row[k]));
 const out=vals.map((v,i)=>Number.isFinite(v)?v:m.medians[i]);
 for(const i of m.indicators)out.push(Number.isFinite(vals[i])?0:1);
 for(let i=0;i<out.length;i++)out[i]=(out[i]-m.means[i])/m.scales[i];
 m.categorical.forEach((k,i)=>{const val=row[k]===null||row[k]===undefined||row[k]===''?'Unknown':String(row[k]);for(const cat of m.categories[i])out.push(val===cat?1:0);});
 return Float32Array.from(out);
}
export function score(row,m){
 const x=vector(row,m);let sum=0;
 for(const t of m.trees){let i=0;while(t.l[i]!==-1)i=x[t.f[i]]<=t.t[i]?t.l[i]:t.r[i];sum+=t.p[i];}
 return sum/m.trees.length;
}
export function rank(rows,m){
 if(!rows.length)throw Error('The file has headers but no booking rows.');
 const n=Math.ceil(rows.length*.25);
 return rows.map((row,index)=>({...row,_id:String(row.booking_id||`UP-${String(index+1).padStart(4,'0')}`),_order:index,_score:score(engineer(row),m)})).sort((a,b)=>b._score-a._score||a._order-b._order).map((r,i)=>({...r,_rank:i+1,_review:i<n}));
}
export function parseCSV(text){
 text=text.replace(/^\uFEFF/,'');let rows=[],row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(!quoted&&cell.length)throw Error('Malformed CSV: unexpected quote.');else quoted=!quoted;}
  else if(c===','&&!quoted){row.push(cell);cell='';}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()!==''))rows.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(quoted)throw Error('Malformed CSV: an opening quote was not closed.');
 if(cell.length||row.length){row.push(cell);if(row.some(v=>v.trim()!==''))rows.push(row);}
 if(!rows.length)throw Error('This CSV is empty.');
 const headers=rows.shift().map(v=>v.trim());if(new Set(headers).size!==headers.length)throw Error('CSV column names must be unique.');
 const missing=REQUIRED.filter(k=>!headers.includes(k));if(missing.length)throw Error('Missing columns: '+missing.join(', ')+'. Download the example CSV for the correct format.');
 if(rows.length>10000)throw Error('Please upload 10,000 bookings or fewer for this browser demo.');
 return rows.map((values,i)=>{if(values.length!==headers.length)throw Error(`Row ${i+2}: the number of values does not match the headers.`);const r=Object.fromEntries(headers.map((h,j)=>[h,values[j].trim()]));validate(r,i+2);return r;});
}
export function csvCell(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function exportCSV(rows){return [['booking_id','priority_rank','risk_score_0_to_100','review_recommended','hotel','lead_time','total_nights'],...rows.map(r=>[r._id,r._rank,(r._score*100).toFixed(2),r._review?'Yes':'No',r.hotel,r.lead_time,numeric(r.stays_in_week_nights)+numeric(r.stays_in_weekend_nights)])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
