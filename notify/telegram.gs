function destinationID(){
  const id=store().getProperty("ASPIRA_CHAT_ID");
  if(!/^\d{1,16}$/.test(id||""))throw Error("Set your private ASPIRA_CHAT_ID in Script Properties.");
  return id;
}
function telegram(method,body){
  const token=store().getProperty("ASPIRA_BOT_TOKEN");
  if(!/^\d+:[\w-]+$/.test(token||""))throw Error("Check ASPIRA_BOT_TOKEN in Script Properties.");
  try{
    const res=UrlFetchApp.fetch("https://api.telegram.org/bot"+token+"/"+method,{
      method:"post",contentType:"application/json",payload:JSON.stringify(body),followRedirects:false,muteHttpExceptions:true
    });
    return JSON.parse(res.getContentText());
  }catch{throw Error("Telegram unavailable. No automatic retry after an uncertain result.")}
}
function verifyDestination(){
  const id=destinationID();
  const data=telegram("getChat",{chat_id:id});
  if(!data.ok||data.result.type!=="private"||String(data.result.id)!==id)throw Error("Start your bot and verify your private chat ID.");
  return id;
}
function sendPrivate(id,message){
  const data=telegram("sendMessage",{chat_id:id,text:message,allow_paid_broadcast:false,protect_content:true,link_preview_options:{is_disabled:true}});
  if(data.ok===true)return "sent";
  if(data.ok===false && (data.error_code===429||data.error_code>=500))return {retry:Math.max(1,Number(data.parameters?.retry_after)||1)*1000};
  return {blocked:true};
}
