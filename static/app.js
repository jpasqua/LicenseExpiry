const form = document.querySelector('#lookup');
const result = document.querySelector('#result');
const input = document.querySelector('#callsign');

function calendar(call, expiry, days) {
  const day = new Date(`${expiry}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  const end = new Date(day); end.setUTCDate(end.getUTCDate() + 1);
  const fmt = d => d.toISOString().slice(0, 10).replaceAll('-', '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const text = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//KR4ML//License Expiry//EN','BEGIN:VEVENT',
    `UID:${call}-${expiry}-${days}@kr4ml.net`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${fmt(day)}`,
    `DTEND;VALUE=DATE:${fmt(end)}`, `SUMMARY:Renew ${call} radio license`,
    `DESCRIPTION:FCC license expires ${expiry}. Verify current details with the FCC.`, 'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  return URL.createObjectURL(new Blob([text], {type:'text/calendar;charset=utf-8'}));
}
let urls = [];
form.addEventListener('submit', async event => {
  event.preventDefault(); urls.forEach(URL.revokeObjectURL); urls = [];
  const call = input.value.trim().toUpperCase();
  result.className = ''; result.textContent = 'Looking up license…'; form.querySelector('button').disabled = true;
  try {
    const response = await fetch(`api/lookup?callsign=${encodeURIComponent(call)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Lookup failed.');
    result.replaceChildren(); const card = document.createElement('div'); card.className = 'result-card';
    const add = (text, cls) => { const p = document.createElement('p'); p.textContent = text; p.className = cls; card.append(p); };
    add(`${data.callsign}${data.name ? ` · ${data.name}` : ''} | FCC status: ${data.status || 'Unknown'}`, 'detail');
    if (data.expiration) {
      const date = new Date(`${data.expiration}T00:00:00Z`);
      add(`Expiration: ${new Intl.DateTimeFormat('en-US', {dateStyle:'long', timeZone:'UTC'}).format(date)}`, 'date');
      const links = document.createElement('div'); links.className = 'calendar';
      const label = document.createElement('span'); label.textContent = 'Add a reminder for:'; links.append(label);
      for (const days of [90, 30]) { const a = document.createElement('a'); const url = calendar(data.callsign, data.expiration, days); urls.push(url); a.href = url; a.download = `${data.callsign}-renew-${days}-days.ics`; a.textContent = `${days} days`; links.append(a); }
      const format = document.createElement('span'); format.textContent = '(.ics)'; links.append(format);
      card.append(links);
    } else { add('No expiration date available.', 'date'); }
    const official = document.createElement('p'); official.className = 'detail'; const link = document.createElement('a'); link.href = data.fcc_url || 'https://wireless2.fcc.gov/UlsApp/UlsSearch/searchLicense.jsp'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = data.fcc_url ? 'Verify details on FCC website' : 'Search FCC licenses'; official.append(link); card.append(official); result.append(card);
  } catch (error) { result.textContent = error.message || 'Lookup is temporarily unavailable.'; result.className = 'error'; }
  finally { form.querySelector('button').disabled = false; }
});
input.addEventListener('input', () => { result.className = ''; });
