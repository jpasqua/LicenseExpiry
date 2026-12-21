const form = document.querySelector('#lookup');
const result = document.querySelector('#result');
const input = document.querySelector('#callsign');
const params = new URLSearchParams(window.location.search);
for (const name of ['background', 'text', 'accent']) {
  const value = params.get(name);
  if (value && /^[0-9a-f]{6}$/i.test(value)) document.documentElement.style.setProperty(`--${name}`, `#${value}`);
}

function displayStatus(status, expiry, today = new Date()) {
  const currentDate = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if ((status || '').toLowerCase() === 'active' && expiry && new Date(`${expiry}T00:00:00Z`).getTime() <= currentDate) return 'expiring';
  return status || 'Unknown';
}

function expirationState(expiry, today = new Date()) {
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const date = new Date(`${expiry}T00:00:00Z`);
  if (now <= date.getTime()) return 'current';
  const graceEnd = new Date(date);
  graceEnd.setUTCFullYear(date.getUTCFullYear() + 2);
  if (graceEnd.getUTCMonth() !== date.getUTCMonth()) graceEnd.setUTCDate(0);
  return now < graceEnd.getTime() ? 'grace' : 'beyond';
}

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
    if (input.value.trim().toUpperCase() !== call) return;
    if (!response.ok) throw new Error(data.error || 'Lookup failed.');
    result.replaceChildren(); const card = document.createElement('div'); card.className = 'result-card';
    const add = (text, cls) => { const p = document.createElement('p'); p.textContent = text; p.className = cls; card.append(p); };
    const details = document.createElement('p'); details.className = 'detail';
    details.append(document.createTextNode(`${data.name || 'Name unavailable'} (${displayStatus(data.status, data.expiration)}) | `));
    const official = document.createElement('a'); official.href = data.fcc_url || 'https://wireless2.fcc.gov/UlsApp/UlsSearch/searchLicense.jsp'; official.target = '_blank'; official.rel = 'noopener'; official.textContent = data.fcc_url ? 'View details at FCC' : 'Search FCC licenses'; details.append(official); card.append(details);
    if (data.expiration) {
      const date = new Date(`${data.expiration}T00:00:00Z`);
      add(`Expiration: ${new Intl.DateTimeFormat('en-US', {dateStyle:'long', timeZone:'UTC'}).format(date)}`, 'date');
      const state = expirationState(data.expiration);
      if (state !== 'current' && data.service === 'AM') {
        if (state === 'grace') {
          add('You appear to be within the 2-year grace period. Renew your license now!', 'detail');
        } else {
          const message = document.createElement('p'); message.className = 'detail';
          message.append('You appear to be beyond the 2-year grace period, read about ');
          const credits = document.createElement('a'); credits.href = 'https://www.arrl.org/expired-license-credit'; credits.target = '_blank'; credits.rel = 'noopener'; credits.textContent = 'license credits';
          message.append(credits, '.'); card.append(message);
        }
      } else if (state === 'current' && (data.status || '').toLowerCase() === 'active') {
      const links = document.createElement('div'); links.className = 'calendar';
      const label = document.createElement('span'); label.textContent = 'Add a 90-day calendar reminder:'; links.append(label);
      const start = new Date(`${data.expiration}T00:00:00Z`); start.setUTCDate(start.getUTCDate() - 90);
      const end = new Date(start); end.setUTCDate(end.getUTCDate() + 1);
      const startDate = start.toISOString().slice(0, 10), endDate = end.toISOString().slice(0, 10);
      const title = `Renew ${data.callsign} radio license`;
      const description = `FCC license expires ${data.expiration}. Verify current details with the FCC.`;
      const google = new URL('https://calendar.google.com/calendar/render');
      google.search = new URLSearchParams({action:'TEMPLATE', text:title, dates:`${startDate.replaceAll('-', '')}/${endDate.replaceAll('-', '')}`, details:description});
      const outlook = new URL('https://outlook.live.com/calendar/0/deeplink/compose');
      outlook.search = new URLSearchParams({subject:title, startdt:startDate, enddt:endDate, allday:'true', body:description});
      for (const [name, url] of [['Google', google], ['Outlook', outlook]]) {
        const a = document.createElement('a'); a.href = url.toString(); a.target = '_blank'; a.rel = 'noopener'; a.textContent = name; links.append(a);
      }
      const apple = document.createElement('a'); const url = calendar(data.callsign, data.expiration, 90); urls.push(url);
      apple.href = url; apple.download = `${data.callsign}-renew-90-days.ics`; apple.textContent = 'Apple (.ics)'; links.append(apple);
      card.append(links);
      }
    } else { add('No expiration date available.', 'date'); }
    result.append(card);
  } catch (error) { if (input.value.trim().toUpperCase() === call) { result.textContent = error.message || 'Lookup is temporarily unavailable.'; result.className = 'error'; } }
  finally { form.querySelector('button').disabled = false; }
});
input.addEventListener('input', () => { result.className = ''; result.replaceChildren(); });

const callsignParameter = params.get('callsign');
if (callsignParameter !== null) {
  input.value = callsignParameter;
  form.requestSubmit();
}
