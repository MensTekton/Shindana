const q = (selector, root = document) => root.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const translations = {
  'Answer voice/video calls':'Responder llamadas de voz/video','Voice chat':'Llamada de voz','Video chat':'Videollamada',
  'Start voice chat':'Iniciar llamada de voz','Start video chat':'Iniciar videollamada','Join voice/video call':'Unirse a la llamada',
  'Open your call':'Abrir la llamada','Waiting for Shindana to join':'Esperando a que Shindana se una',
  'Waiting for the customer to join':'Esperando a que el cliente se una','Your browser will ask to use your microphone and camera.':'Su navegador le pedirá permiso para usar el micrófono y la cámara.',
  'Your microphone or camera permission was denied.':'Se denegó el permiso para usar el micrófono o la cámara.',
  'Calls need HTTPS and a microphone.':'Las llamadas requieren HTTPS y un micrófono.',
  'Internet calls may need an approved relay service.':'Las llamadas por Internet pueden requerir un servicio de retransmisión aprobado.',
  'Mute microphone':'Silenciar micrófono','Unmute microphone':'Activar micrófono','Turn camera off':'Apagar cámara','Turn camera on':'Encender cámara',
  'End call':'Finalizar llamada','Call ended':'Llamada finalizada','Call connection failed. Check microphone access and network settings.':'Falló la conexión. Revise el permiso del micrófono y la red.',
  'Send message':'Enviar mensaje','Message':'Mensaje','Take help request':'Aceptar solicitud de ayuda','Assigned':'Asignada','Another employee':'Otro empleado',
  'Call in progress':'Llamada en curso','No customer help requests.':'No hay solicitudes de ayuda de clientes.','No help requests yet.':'Aún no hay solicitudes de ayuda.',
  'Video and voice are available after you start a help request.':'El audio y video están disponibles después de iniciar una solicitud de ayuda.',
  'Help request assigned.':'Solicitud de ayuda asignada.','Your account does not have this permission.':'Su cuenta no tiene este permiso.',
  'A Shindana employee can join when available.':'Un empleado de Shindana puede unirse cuando esté disponible.',
  'For calls across different internet connections, Shindana must configure an approved relay service.':'Para llamadas entre distintas conexiones de Internet, Shindana debe configurar un servicio de retransmisión aprobado.'
};
let language = localStorage.getItem('shindana-language') || 'en';
let csrfToken = '';
let person = null;
let iceServers = [];
let pollTimer = null;
let seenSupportRequests = null;
let seenSupportCalls = new Set();
let callState = {id:null, role:null, mode:null, peer:null, local:null, remote:null, poll:null, answerApplied:false};
const tr = value => language === 'es' ? (translations[value] || value) : value;
const api = async (route, options = {}) => {
  const params = new URLSearchParams({route});
  if (options.query) for (const [key, value] of Object.entries(options.query)) params.set(key, String(value));
  const headers = {};
  if (options.data !== undefined) headers['Content-Type'] = 'application/json';
  if (options.method && options.method !== 'GET' && !['register','login','mfa-verify'].includes(route)) headers['X-CSRF-Token'] = csrfToken;
  const response = await fetch('api.php?' + params.toString(), {method:options.method || 'GET',headers,credentials:'same-origin',body:options.data === undefined ? undefined : JSON.stringify(options.data)});
  const value = await response.json().catch(() => ({error:'The server did not return a valid response.'}));
  if (!response.ok) throw new Error(value.error || 'Request failed.');
  if (value.csrfToken) csrfToken = value.csrfToken;
  return value;
};
const toast = message => { const node=q('#toast'); if(node){node.textContent=message;node.classList.add('show');setTimeout(()=>node.classList.remove('show'),3200);} };
function canJoinCall(){return !!person && (person.role === 'admin' || (person.permissions || []).includes('support:video'));}
function renderMessages(item){return '<div class="support-messages" aria-label="'+esc(tr('Message'))+'">'+(item.messages || []).map(message=>'<article class="support-message"><b>'+esc(message.sender_name || 'Shindana')+'</b><time>'+esc(message.created_at || '')+'</time><p>'+esc(message.body || '')+'</p></article>').join('')+'</div>';}
function renderCustomer(items){
  const list=q('#help-list'); if(!list)return;
  if(!items.length){list.innerHTML='<p class="muted">'+esc(tr('No help requests yet.'))+'</p><p class="muted">'+esc(tr('Video and voice are available after you start a help request.'))+'</p>';return;}
  list.innerHTML=items.map(item=>{
    const active=item.active_call;
    let controls='';
    if(active){controls='<div class="support-call-controls"><strong>'+esc(active.status==='waiting'?tr('Waiting for Shindana to join'):tr('Call in progress'))+'</strong><button type="button" class="secondary" data-call-resume="'+esc(active.id)+'" data-mode="'+esc(active.mode)+'">'+esc(tr('Open your call'))+'</button><button type="button" class="quiet" data-call-end-id="'+esc(active.id)+'">'+esc(tr('End call'))+'</button></div>';}
    else controls='<div class="support-call-controls"><button type="button" class="secondary" data-call-start="'+esc(item.id)+'" data-mode="audio">'+esc(tr('Start voice chat'))+'</button><button type="button" class="secondary" data-call-start="'+esc(item.id)+'" data-mode="video">'+esc(tr('Start video chat'))+'</button></div>';
    return '<article class="item"><b>'+esc(item.subject)+'</b><span>'+esc(item.status)+' · '+esc(item.created_at || '')+'</span>'+renderMessages(item)+(item.status!=='closed'?'<form class="support-chat-form" data-request-id="'+esc(item.id)+'"><label>'+esc(tr('Message'))+'<textarea name="message" maxlength="2000" required></textarea></label><button class="secondary">'+esc(tr('Send message'))+'</button></form>'+controls:'')+'</article>';
  }).join('');
}
function renderStaff(items){
  const list=q('#support-queue'); if(!list)return;
  if(!items.length){list.innerHTML='<p class="muted">'+esc(tr('No customer help requests.'))+'</p>';return;}
  list.innerHTML=items.map(item=>{
    const call=item.active_call;
    const assigned=item.assigned_to?'<span>'+esc(tr('Assigned'))+': '+esc(item.assigned_to===person.id?person.name:tr('Another employee'))+'</span>':'';
    const claim=!item.assigned_to?'<button type="button" class="quiet" data-claim-request="'+esc(item.id)+'">'+esc(tr('Take help request'))+'</button>':'';
    const join=canJoinCall()&&call&&call.status==='waiting'?'<button type="button" class="secondary" data-call-join="'+esc(call.id)+'" data-request-id="'+esc(item.id)+'">'+esc(tr('Join voice/video call'))+'</button>':'';
    return '<article class="queue-row"><b>'+esc(item.customer_name || 'Customer')+' · '+esc(item.subject)+'</b><span>'+esc(item.created_at || '')+' · '+esc(item.status)+' · '+esc(item.customer_email || '')+'</span>'+assigned+renderMessages(item)+claim+join+(call&&call.status==='active'?'<span>'+esc(tr('Call in progress'))+'</span>':'')+'<form class="support-chat-form" data-request-id="'+esc(item.id)+'"><label>'+esc(tr('Message'))+'<textarea name="message" maxlength="2000" required></textarea></label><button class="secondary">'+esc(tr('Send message'))+'</button></form></article>';
  }).join('');
}
async function refreshSupport(){
  if(!person || !q('#workspace') || q('#workspace').hidden)return;
  try{const result=await api('support');const items=result.requests || [];if(person.role==='customer')renderCustomer(items);else{
    const current=new Set(items.map(item=>item.id));
    if(seenSupportRequests){for(const id of current)if(!seenSupportRequests.has(id)){toast(language==='es'?'Nueva solicitud de ayuda de un cliente.':'New customer help request.');break;}}
    const calls=new Set(items.filter(item=>item.active_call).map(item=>item.active_call.id));
    for(const id of calls)if(!seenSupportCalls.has(id)&&seenSupportRequests){toast(language==='es'?'Un cliente inició una llamada de ayuda.':'A customer started a help call.');break;}
    seenSupportRequests=current;seenSupportCalls=calls;renderStaff(items);
  }}
  catch(error){if(error.message && !/sign in|session expired/i.test(error.message))console.warn('Support refresh:',error.message);}
}
function showCall(mode,status){
  const dialog=q('#call-dialog'); if(!dialog)return;
  q('#call-title').textContent=tr(mode==='video'?'Video chat':'Voice chat');
  q('#call-status').textContent=tr(status);
  q('#local-video').style.display=mode==='video'?'block':'none';
  q('#remote-video').style.display=mode==='video'?'block':'none';
  q('#call-camera').hidden=mode!=='video';
  dialog.hidden=false; q('#call-end').focus();
}
function cleanupCall(){
  if(callState.poll){clearInterval(callState.poll);callState.poll=null;}
  if(callState.peer){try{callState.peer.close();}catch{}}
  if(callState.local)for(const track of callState.local.getTracks())track.stop();
  if(callState.remote)for(const track of callState.remote.getTracks())track.stop();
  q('#local-video').srcObject=null;q('#remote-video').srcObject=null;
  callState={id:null,role:null,mode:null,peer:null,local:null,remote:null,poll:null,answerApplied:false};
  q('#call-dialog').hidden=true;q('#call-status').textContent=tr('Call ended');
}
function waitForIce(peer){
  if(peer.iceGatheringState==='complete')return Promise.resolve();
  return new Promise(resolve=>{
    const finish=()=>{if(peer.iceGatheringState==='complete'){clearTimeout(timeout);peer.removeEventListener('icegatheringstatechange',finish);resolve();}};
    const timeout=setTimeout(()=>{peer.removeEventListener('icegatheringstatechange',finish);resolve();},8000);
    peer.addEventListener('icegatheringstatechange',finish);
  });
}
function makePeer(mode,stream){
  const peer=new RTCPeerConnection({iceServers});callState.peer=peer;callState.local=stream;callState.remote=new MediaStream();
  stream.getTracks().forEach(track=>peer.addTrack(track,stream));
  q('#local-video').srcObject=stream;q('#local-video').play().catch(()=>{});
  q('#remote-video').srcObject=callState.remote;
  peer.ontrack=event=>{(event.streams[0] ? event.streams[0].getTracks() : [event.track]).forEach(track=>{if(!callState.remote.getTracks().some(existing=>existing.id===track.id))callState.remote.addTrack(track);});q('#remote-video').play().catch(()=>{});};
  peer.onconnectionstatechange=()=>{if(peer.connectionState==='connected')q('#call-status').textContent=tr(mode==='video'?'Video chat':'Voice chat');if(['failed','disconnected'].includes(peer.connectionState))q('#call-status').textContent=tr('Call connection failed. Check microphone access and network settings.');};
  showCall(mode,'Your browser will ask to use your microphone and camera.');
  return peer;
}
async function getCall(id){
  const params=new URLSearchParams({route:'support-call',id});
  const response=await fetch('api.php?'+params.toString(),{credentials:'same-origin'});
  const value=await response.json().catch(()=>({error:'The server did not return a valid response.'}));
  if(!response.ok)throw new Error(value.error || 'The call could not be loaded.');
  return value.call;
}
async function pollCall(){
  if(!callState.id || !callState.peer)return;
  try{
    const call=await getCall(callState.id);
    if(call.status==='ended'){cleanupCall();return;}
    if(callState.role==='customer' && call.answer && !callState.answerApplied){await callState.peer.setRemoteDescription(call.answer);callState.answerApplied=true;q('#call-status').textContent=tr(callState.mode==='video'?'Video chat':'Voice chat');}
    if(call.status==='waiting')q('#call-status').textContent=tr(callState.role==='customer'?'Waiting for Shindana to join':'Waiting for the customer to join');
  }catch(error){q('#call-status').textContent=error.message;}
}
function beginCallPolling(){if(callState.poll)clearInterval(callState.poll);callState.poll=setInterval(pollCall,1800);pollCall();}
async function startCustomerCall(requestId,mode,existingCall=null){
  try{
    if(!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)throw new Error(tr('Calls need HTTPS and a microphone.'));
    if(callState.id)cleanupCall();
    const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:mode==='video'});
    callState={id:existingCall,role:'customer',mode,peer:null,local:stream,remote:null,poll:null,answerApplied:false};
    const peer=makePeer(mode,stream);
    if(existingCall){const stored=await getCall(existingCall);await peer.setLocalDescription(stored.offer);if(stored.answer){await peer.setRemoteDescription(stored.answer);callState.answerApplied=true;}}
    else{
      await peer.setLocalDescription(await peer.createOffer());await waitForIce(peer);
      const created=await api('support-call-start',{method:'POST',data:{requestId,mode,offer:peer.localDescription}});callState.id=created.id;
    }
    beginCallPolling();
  }catch(error){cleanupCall();toast(error.message || tr('Your microphone or camera permission was denied.'));}
}
async function joinCustomerCall(id,requestId){
  if(!canJoinCall()){toast(tr('Your account does not have this permission.'));return;}
  try{
    if(!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)throw new Error(tr('Calls need HTTPS and a microphone.'));
    await api('support-claim',{method:'POST',data:{requestId}});
    const call=await getCall(id);
    if(callState.id)cleanupCall();
    const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:call.mode==='video'});
    callState={id,role:'staff',mode:call.mode,peer:null,local:stream,remote:null,poll:null,answerApplied:true};
    const peer=makePeer(call.mode,stream);await peer.setRemoteDescription(call.offer);
    await peer.setLocalDescription(await peer.createAnswer());await waitForIce(peer);
    await api('support-call-answer',{method:'POST',data:{id,answer:peer.localDescription}});beginCallPolling();
  }catch(error){cleanupCall();toast(error.message || tr('Your microphone or camera permission was denied.'));}
}
async function endCall(id=callState.id){
  if(!id)return;
  try{await api('support-call-end',{method:'POST',data:{id}});}catch(error){toast(error.message);}
  if(callState.id===id)cleanupCall();await refreshSupport();
}
document.addEventListener('click',async event=>{
  const start=event.target.closest('[data-call-start]');if(start){await startCustomerCall(start.dataset.callStart,start.dataset.mode);return;}
  const resume=event.target.closest('[data-call-resume]');if(resume){await startCustomerCall('',resume.dataset.mode,resume.dataset.callResume);return;}
  const join=event.target.closest('[data-call-join]');if(join){await joinCustomerCall(join.dataset.callJoin,join.dataset.requestId);return;}
  const claim=event.target.closest('[data-claim-request]');if(claim){try{await api('support-claim',{method:'POST',data:{requestId:claim.dataset.claimRequest}});await refreshSupport();toast(tr('Help request assigned.'));}catch(error){toast(error.message);}return;}
  const endById=event.target.closest('[data-call-end-id]');if(endById){await endCall(endById.dataset.callEndId);return;}
  if(event.target.id==='call-end'){await endCall();return;}
  if(event.target.id==='call-mute'&&callState.local){const track=callState.local.getAudioTracks()[0];if(track){track.enabled=!track.enabled;event.target.textContent=tr(track.enabled?'Mute microphone':'Unmute microphone');}return;}
  if(event.target.id==='call-camera'&&callState.local){const track=callState.local.getVideoTracks()[0];if(track){track.enabled=!track.enabled;event.target.textContent=tr(track.enabled?'Turn camera off':'Turn camera on');}return;}
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('.support-chat-form');if(!form)return;event.preventDefault();
  try{const message=new FormData(form).get('message');await api('support-message',{method:'POST',data:{requestId:form.dataset.requestId,message}});form.reset();await refreshSupport();}catch(error){toast(error.message);}
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!q('#call-dialog').hidden)endCall();});
async function activate(){
  if(person)return;
  try{
    const [identity,csrf,config]=await Promise.all([api('me'),api('csrf'),api('config')]);person=identity.user;csrfToken=csrf.csrfToken||identity.csrfToken||'';iceServers=Array.isArray(config.iceServers)?config.iceServers:[];
    await refreshSupport();pollTimer=setInterval(refreshSupport,5000);
  }catch{person=null;}
}
const workspace=q('#workspace');
if(workspace){const observer=new MutationObserver(()=>{if(!workspace.hidden)activate();});observer.observe(workspace,{attributes:true,attributeFilter:['hidden']});if(!workspace.hidden)activate();}
q('#language')?.addEventListener('change',event=>{language=event.target.value;refreshSupport();});
