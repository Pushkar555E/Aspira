function destinationID(){
  const email=Session.getEffectiveUser().getEmail();
  if(!/^[^\s,;@]+@[^\s,;@]+$/.test(email))throw Error("Cannot verify your own Google account address.");
  return email;
}
function verifyDestination(){return destinationID()}
function sendPrivate(id,message){
  if(id!==destinationID())return {blocked:true};
  if(MailApp.getRemainingDailyQuota()<1)return {retry:3600000};
  MailApp.sendEmail(id,"Aspira event update",message);
  return "sent";
}
