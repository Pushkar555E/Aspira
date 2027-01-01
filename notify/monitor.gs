// Private Apps Script. Do not publish or share this project.
// Use installAlerts once after reviewing the configuration. stopAlerts disables delivery.
const store = () => PropertiesService.getScriptProperties();
const stateKey = "ASPIRA_STATE";
const text = "Aspira has public event updates matching your filters. Review Discover at https://aspira-eta.vercel.app/#discover";
function locked(action) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw Error("Another check is active. Try later.");
  try { return action(); } finally { lock.releaseLock(); }
}
function removeTriggers() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction()==="checkAlerts").forEach(t => ScriptApp.deleteTrigger(t));
}
function stopAlerts() {
  locked(() => {
    store().deleteProperty(stateKey);
    removeTriggers();
  });
}
function installAlerts() {
  locked(() => {
    const destination = verifyDestination();
    const now = Date.now();
    // Fail before changing any triggers if the report or time zone is unavailable.
    report(now);
    quiet(now);
    removeTriggers();
    store().deleteProperty(stateKey);
    ScriptApp.newTrigger("checkAlerts").timeBased().everyHours(1).create();
    saveState({destination, since:now, status:"Ready",config:JSON.stringify(config)});
  });
}
function saveState(s) { store().setProperty(stateKey,JSON.stringify(s)); }
function quiet(at) {
  const q = config.quiet;
  if (!q.enabled) return false;
  const hm = Utilities.formatDate(new Date(at),config.zone,"HH:mm");
  return q.start<q.end ? hm>=q.start && hm<q.end : hm>=q.start || hm<q.end;
}
function report(now) {
  const r = UrlFetchApp.fetch("https://aspira-eta.vercel.app/api/v1/updates",{followRedirects:false,muteHttpExceptions:true});
  if (r.getResponseCode()!==200) throw Error("Report unavailable");
  const body=r.getContentText();
  if (body.length>180000) throw Error("Report too large");
  const d=JSON.parse(body);
  if(!Number.isSafeInteger(d.at)||d.at>now+60000||now-d.at>43200000||!Array.isArray(d.changes)||d.changes.length>80)throw Error("Report invalid or over 12 hours old");
  return d;
}
function matches(c,s,now){
  return c && Number.isSafeInteger(c.at) && c.at>s.since && c.at<=now &&
    now-c.at<86400000 && Number.isSafeInteger(c.end) && c.end>now &&
    config.types.includes(c.kind) &&
    (c.kind==="New listing" || c.start>now) &&
    typeof c.city==="string" && c.city.toLowerCase().includes(config.city) &&
    typeof c.title==="string" && (!config.words.length || config.words.some(w=>c.title.toLowerCase().includes(w)));
}
function checkAlerts() {
  locked(()=>{
    const s=JSON.parse(store().getProperty(stateKey)||"null");
    if(!s)return;
    if(s.status==="Uncertain"||s.status==="Blocked")throw Error("Inspect delivery and reinstall to resume.");
    const now=Date.now();
    if(s.config!==JSON.stringify(config)||s.destination!==destinationID())throw Error("Setup changed. Review and reinstall.");
    if(quiet(now)||now<s.retryAt)return;
    const d=report(now);
    const hits=d.changes.filter(c=>matches(c,s,now));
    if(!hits.length)return;
    const last=Math.max(...hits.map(c=>c.at));
    // Reserve before delivery. A timeout or crash must never cause an automatic duplicate.
    saveState({...s,status:"Uncertain"});
    let outcome;
    try{outcome=sendPrivate(s.destination,text)}catch{throw Error("Delivery uncertain. Check the destination before reinstalling.")}
    if(outcome==="sent"){
      saveState({...s,status:"Sent",since:last,attempts:0,retryAt:0});
      return;
    }
    const attempts=(s.attempts||0)+1;
    if(outcome.retry && attempts<4){
      saveState({...s,status:"Retry",attempts,retryAt:now+Math.max(3600000*2**(attempts-1),outcome.retry)});
      throw Error("Delivery rejected. A later check will retry.");
    }
    saveState({...s,status:"Blocked"});
    throw Error("Delivery stopped. Review settings and reinstall.");
  });
}
