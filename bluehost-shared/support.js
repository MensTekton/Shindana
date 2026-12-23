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
  'For calls across different internet connections, Shindana must configure an approved relay service.':'Para llamadas entre distintas conexiones de Internet, Shindana debe configurar un servicio de retransmisión aprobado.',
  'Conversation':'Conversación','Messages':'Mensajes','messages':'mensajes','Send':'Enviar','Type your message':'Escriba su mensaje','Your support request':'Su solicitud de ayuda','Unassigned':'Sin asignar','Assigned to':'Asignado a','Assign employee':'Asignar empleado','Save assignment':'Guardar asignación','Voice and video':'Voz y video','Chat only':'Solo chat','No eligible employees are available.':'No hay empleados disponibles con acceso.','Select an employee before assigning.':'Seleccione un empleado antes de asignar.','Support employee assigned.':'Empleado de asistencia asignado.','Announcement recipients':'Destinatarios del anuncio','All active employees':'Todo el personal activo','Selected employees':'Personal seleccionado','Choose the employees who should receive this announcement.':'Elija quiénes deben recibir este anuncio.','This announcement will go to all active employees.':'Este anuncio se enviará a todo el personal activo.','Select at least one employee.':'Seleccione al menos un empleado.','Announcement sent to selected employees.':'Anuncio enviado al personal seleccionado.','Waiting for their camera':'Esperando la cámara de la otra persona','Enable sound':'Activar sonido','Voice call connected':'Llamada de voz conectada','Video call connected':'Videollamada conectada','Reconnecting call':'Reconectando la llamada','Call ended':'Llamada finalizada','Microphone is muted':'El micrófono está silenciado','Camera is off':'La cámara está apagada','Share screen with Shindana':'Compartir pantalla con Shindana','View customer screen':'Ver pantalla del cliente','Customer screen':'Pantalla del cliente','Your screen':'Su pantalla','Screen sharing':'Compartir pantalla','Screen share connected':'Pantalla compartida','Customer screen is being shared':'El cliente está compartiendo su pantalla','Waiting for the customer screen':'Esperando la pantalla del cliente','Choose the Shindana browser tab when sharing your screen. Mouse and keyboard help works only on this page.':'Elija la pestaña del navegador de Shindana al compartir la pantalla. La ayuda del mouse y el teclado solo funciona en esta página.','Screen sharing is not available in this browser.':'Este navegador no permite compartir pantalla.','Request mouse and keyboard assistance':'Solicitar ayuda con mouse y teclado','Allow mouse and keyboard':'Permitir mouse y teclado','Decline':'Rechazar','Stop mouse and keyboard control':'Detener el control del mouse y teclado','Mouse and keyboard control is limited to this Shindana page.':'El control del mouse y teclado se limita a esta página de Shindana.','A Shindana employee requests permission to guide the mouse and keyboard on this page. You can stop control at any time.':'Un empleado de Shindana solicita permiso para guiar el mouse y el teclado en esta página. Puede detener el control en cualquier momento.','Waiting for customer approval':'Esperando la aprobación del cliente','Customer approved browser control':'El cliente aprobó el control del navegador','Customer declined browser control':'El cliente rechazó el control del navegador','Browser control request sent.':'Se envió la solicitud de control del navegador.','Mouse and keyboard control is active':'El control del mouse y el teclado está activo','Customer stopped browser control':'El cliente detuvo el control del navegador','Your account does not have browser-control permission.':'Su cuenta no tiene permiso para controlar el navegador.'
};
let language = localStorage.getItem('shindana-language') || 'en';
let csrfToken = '';
let person = null;
let iceServers = [];
let pollTimer = null;
let seenSupportRequests = null;
let seenSupportCalls = new Set();
let callState = {id:null, role:null, mode:null, peer:null, local:null, remote:null, poll:null, answerApplied:false,controlChannel:null,controlStatus:'off',controlApproved:false,remotePointerTarget:null};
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
function formatMessageTime(raw){const value=String(raw||'');if(!value)return '';const date=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return Number.isNaN(date.valueOf())?value:date.toLocaleString(language==='es'?'es-US':'en-US',{dateStyle:'medium',timeStyle:'short'});}
function renderMessages(item){const messages=item.messages||[];return '<section class="support-thread" aria-label="'+esc(tr('Conversation'))+'"><div class="support-thread-head"><strong>'+esc(tr('Conversation'))+'</strong><span>'+messages.length+' '+esc(tr('messages'))+'</span></div><div class="support-messages" data-thread-id="'+esc(item.id)+'" role="log" aria-label="'+esc(tr('Messages'))+'" aria-live="polite" aria-relevant="additions text">'+messages.map(message=>'<article class="support-message'+(String(message.sender_id||'')===String(person?.id||'')?' is-mine':'')+'"><div class="support-message-header"><b>'+esc(message.sender_name||'Shindana')+'</b><time>'+esc(formatMessageTime(message.created_at))+'</time></div><p dir="auto">'+esc(message.body||'')+'</p></article>').join('')+'</div></section>';}
function renderSupportList(list,html){if(!list||list.dataset.renderedMarkup===html)return;const scrolls=new Map([...list.querySelectorAll('.support-messages')].map(thread=>[thread.dataset.threadId,{top:thread.scrollTop,bottom:thread.scrollHeight-thread.clientHeight-thread.scrollTop<24}]));const drafts=new Map([...list.querySelectorAll('.support-chat-form')].map(form=>[form.dataset.requestId,form.elements.message?.value||'']));list.innerHTML=html;list.dataset.renderedMarkup=html;for(const thread of list.querySelectorAll('.support-messages')){const state=scrolls.get(thread.dataset.threadId);thread.scrollTop=state?(state.bottom?thread.scrollHeight:state.top):thread.scrollHeight;}for(const form of list.querySelectorAll('.support-chat-form')){const draft=drafts.get(form.dataset.requestId);if(draft!==undefined)form.elements.message.value=draft;}}
function supportComposer(item){return '<form class="support-chat-form" data-request-id="'+esc(item.id)+'"><label><span>'+esc(tr('Message'))+'</span><textarea name="message" maxlength="2000" rows="2" aria-label="'+esc(tr('Type your message'))+'" placeholder="'+esc(tr('Type your message'))+'" required></textarea></label><button class="primary" type="submit">'+esc(tr('Send'))+'</button></form>';}
function renderCustomer(items){const list=q('#help-list');if(!list)return;if(!items.length){renderSupportList(list,'<p class="muted">'+esc(tr('No help requests yet.'))+'</p><p class="muted">'+esc(tr('Video and voice are available after you start a help request.'))+'</p>');return;}const html=items.map(item=>{const active=item.active_call;let controls='';if(active){const mode=active.screen_shared?'screen':active.mode;controls='<div class="support-call-controls"><span class="support-status">'+esc(active.screen_shared?tr('Screen sharing'):active.status==='waiting'?tr('Waiting for Shindana to join'):tr('Call in progress'))+'</span><button type="button" class="secondary" data-call-resume="'+esc(active.id)+'" data-mode="'+esc(mode)+'">'+esc(tr('Open your call'))+'</button><button type="button" class="quiet" data-call-end-id="'+esc(active.id)+'">'+esc(tr('End call'))+'</button></div>';}else controls='<div class="support-call-controls"><strong>'+esc(tr('Talk with Shindana'))+'</strong><button type="button" class="secondary" data-call-start="'+esc(item.id)+'" data-mode="audio">'+esc(tr('Start voice chat'))+'</button><button type="button" class="primary" data-call-start="'+esc(item.id)+'" data-mode="video">'+esc(tr('Start video chat'))+'</button><button type="button" class="secondary" data-call-start="'+esc(item.id)+'" data-mode="screen">'+esc(tr('Share screen with Shindana'))+'</button></div><p class="screen-share-hint">'+esc(tr('Choose the Shindana browser tab when sharing your screen. Mouse and keyboard help works only on this page.'))+'</p>';const assigned=item.assigned_name?'<span class="support-assigned">'+esc(tr('Assigned to'))+': '+esc(item.assigned_name)+'</span>':'';return '<article class="item support-request-card"><header class="support-request-heading"><b>'+esc(tr('Your support request'))+': '+esc(item.subject)+'</b><div class="support-request-meta"><span class="support-status">'+esc(tr(item.status))+'</span><time>'+esc(formatMessageTime(item.created_at))+'</time></div></header>'+assigned+renderMessages(item)+(item.status!=='closed'?supportComposer(item)+controls:'')+'</article>';}).join('');renderSupportList(list,html);}
let supportTeam=[];
function canJoinCall(){return !!person&&(person.role==='admin'||(person.permissions||[]).includes('support:video'));}
function canControlCustomerPage(){return !!person&&(person.role==='admin'||(person.permissions||[]).includes('support:remote-control'));}
function updateControlPanel(){const panel=q('#remote-control-panel');if(!panel)return;const visible=callState.mode==='screen'&&(callState.role==='customer'||canControlCustomerPage());panel.hidden=!visible;if(!visible)return;const customer=callState.role==='customer',status=q('#remote-control-status');q('#remote-control-request').textContent=tr('Request mouse and keyboard assistance');q('#remote-control-approve').textContent=tr('Allow mouse and keyboard');q('#remote-control-decline').textContent=tr('Decline');q('#remote-control-stop').textContent=tr('Stop mouse and keyboard control');q('#remote-control-consent').querySelector('p').textContent=tr('A Shindana employee requests permission to guide the mouse and keyboard on this page. You can stop control at any time.');q('.remote-control-scope').textContent=tr('Mouse and keyboard control is limited to this Shindana page.');q('#remote-control-request').hidden=customer||callState.controlStatus==='pending'||callState.controlStatus==='approved';q('#remote-control-consent').hidden=!customer||callState.controlStatus!=='pending';q('#remote-control-stop').hidden=callState.controlStatus!=='approved';q('#call-dialog').classList.toggle('control-active',customer&&callState.controlStatus==='approved');q('#call-dialog').setAttribute('aria-modal',customer&&callState.controlStatus==='approved'?'false':'true');if(status){const labels={pending:'Waiting for customer approval',approved:customer?'Mouse and keyboard control is active':'Customer approved browser control',declined:'Customer declined browser control',revoked:'Customer stopped browser control',off:''};status.textContent=tr(labels[callState.controlStatus]||'');}}
async function requestBrowserControl(){if(!canControlCustomerPage()){toast(tr('Your account does not have browser-control permission.'));return;}try{await api('support-control-request',{method:'POST',data:{id:callState.id}});callState.controlStatus='pending';updateControlPanel();toast(tr('Browser control request sent.'));}catch(error){toast(error.message);}}
async function respondBrowserControl(approved){try{await api('support-control-consent',{method:'POST',data:{id:callState.id,approved}});callState.controlStatus=approved?'approved':'declined';callState.controlApproved=approved;updateControlPanel();}catch(error){toast(error.message);}}
async function stopBrowserControl(){try{await api('support-control-revoke',{method:'POST',data:{id:callState.id}});}catch(error){toast(error.message);}callState.controlStatus='revoked';callState.controlApproved=false;callState.remotePointerTarget=null;updateControlPanel();}
function bindControlChannel(channel){callState.controlChannel=channel;channel.onmessage=event=>{if(callState.role==='customer'&&callState.controlApproved){try{const message=JSON.parse(event.data);if(message.type==='pointer')applyRemotePointer(message);else if(message.type==='key')applyRemoteKey(message);}catch{}}};channel.onclose=()=>{if(callState.role==='customer'){callState.controlApproved=false;callState.controlStatus='revoked';updateControlPanel();}};}
function sendControlMessage(message){const channel=callState.controlChannel;if(channel?.readyState==='open'){try{channel.send(JSON.stringify(message));return true;}catch{}}return false;}
function applyRemotePointer(message){const x=Math.max(0,Math.min(window.innerWidth-1,Math.round(Number(message.x)*window.innerWidth)));const y=Math.max(0,Math.min(window.innerHeight-1,Math.round(Number(message.y)*window.innerHeight)));const target=document.elementFromPoint(x,y);if(!target||!target.closest('#workspace')||target.closest('#call-dialog'))return;target.focus?.({preventScroll:true});const options={bubbles:true,cancelable:true,composed:true,clientX:x,clientY:y,button:Number(message.button)||0,buttons:message.phase==='up'?0:1,pointerType:'mouse'};if(message.phase==='down'){callState.remotePointerTarget=target;target.dispatchEvent(new PointerEvent('pointerdown',options));target.dispatchEvent(new MouseEvent('mousedown',options));}else if(message.phase==='up'){target.dispatchEvent(new PointerEvent('pointerup',options));target.dispatchEvent(new MouseEvent('mouseup',options));const start=callState.remotePointerTarget;callState.remotePointerTarget=null;if(start&&start.isConnected&&(start===target||start.contains(target)||target.contains(start)))target.click();}else{target.dispatchEvent(new PointerEvent('pointermove',options));}}
function remoteFocusable(){const workspace=q('#workspace');return workspace?[...workspace.querySelectorAll('input:not([disabled]):not([type="hidden"]),textarea:not([disabled]),select:not([disabled]),button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length):[];}
function applyRemoteKey(message){
  const key=String(message.key||''),active=document.activeElement,workspace=q('#workspace');
  if(!key||message.ctrlKey||message.altKey||message.metaKey||!active||!workspace?.contains(active))return;
  if(key==='Tab'){const list=remoteFocusable();if(list.length){let index=list.indexOf(active);index=(index+(message.shiftKey?-1:1)+list.length)%list.length;list[index].focus();}return;}
  try{
    active.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,shiftKey:!!message.shiftKey}));
    if(active.tagName==='SELECT'&&(key==='ArrowDown'||key==='ArrowUp')){active.selectedIndex=Math.max(0,Math.min(active.options.length-1,active.selectedIndex+(key==='ArrowDown'?1:-1)));active.dispatchEvent(new Event('input',{bubbles:true}));active.dispatchEvent(new Event('change',{bubbles:true}));}
    else if(active.matches('input:not([type="password"]):not([type="file"]):not([type="hidden"]),textarea')){
      const value=String(active.value||''),start=typeof active.selectionStart==='number'?active.selectionStart:value.length,end=typeof active.selectionEnd==='number'?active.selectionEnd:start;
      let next=value,caret=start,inputType='insertText',data=key.length===1?key:null;
      if(key==='Backspace'){const from=start===end?Math.max(0,start-1):start;next=value.slice(0,from)+value.slice(end);caret=from;inputType='deleteContentBackward';data=null;}
      else if(key==='Delete'){const to=start===end?Math.min(value.length,end+1):end;next=value.slice(0,start)+value.slice(to);caret=start;inputType='deleteContentForward';data=null;}
      else if(key==='Enter'){if(active.tagName==='TEXTAREA'){next=value.slice(0,start)+'\n'+value.slice(end);caret=start+1;}else active.form?.requestSubmit();}
      else if(key==='ArrowLeft')caret=Math.max(0,start-1);else if(key==='ArrowRight')caret=Math.min(value.length,end+1);else if(key==='Home')caret=0;else if(key==='End')caret=value.length;
      else if(key.length===1){next=value.slice(0,start)+key+value.slice(end);caret=start+key.length;}
      if(next!==value){active.value=next;try{active.setSelectionRange(caret,caret);}catch{}active.dispatchEvent(new InputEvent('input',{bubbles:true,inputType,data}));active.dispatchEvent(new Event('change',{bubbles:true}));}
    }else if((key==='Enter'||key===' ')&&active.matches('button,input[type="checkbox"],input[type="radio"]'))active.click();
    active.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true,shiftKey:!!message.shiftKey}));
  }catch{}
}
function hasCallAccess(employee){return employee.role==='admin'||(employee.permissions||[]).includes('support:video');}
function assignmentControl(item){if(person.role!=='admin')return '';const callWaiting=item.active_call?.status==='waiting';const options=supportTeam.filter(employee=>employee.active&&employee.permissions?.includes('customers:view')&&(!callWaiting||hasCallAccess(employee)));const list=options.map(employee=>'<option value="'+esc(employee.id)+'" '+(employee.id===item.assigned_to?'selected':'')+'>'+esc(employee.name)+' · '+esc(hasCallAccess(employee)?tr('Voice and video'):tr('Chat only'))+'</option>').join('');return '<div class="support-assignment-control"><label>'+esc(tr('Assign employee'))+'<select data-support-assignee="'+esc(item.id)+'"><option value="">'+esc(tr('Unassigned'))+'</option>'+list+'</select></label><button type="button" class="secondary" data-assign-support="'+esc(item.id)+'">'+esc(tr('Save assignment'))+'</button></div>';}
function renderStaff(items){const list=q('#support-queue');if(!list)return;if(!items.length){renderSupportList(list,'<p class="muted">'+esc(tr('No customer help requests.'))+'</p>');return;}const html=items.map(item=>{const call=item.active_call;const assigned=item.assigned_name?'<span class="support-assigned">'+esc(tr('Assigned to'))+': '+esc(item.assigned_name)+'</span>':'';const claim=!item.assigned_to?'<button type="button" class="quiet" data-claim-request="'+esc(item.id)+'">'+esc(tr('Take help request'))+'</button>':'';const join=canJoinCall()&&call&&call.status==='waiting'?'<button type="button" class="primary" data-call-join="'+esc(call.id)+'" data-request-id="'+esc(item.id)+'">'+esc(tr(call.screen_shared?'View customer screen':'Join voice/video call'))+'</button>':'';const callState=call?'<span class="support-status">'+esc(tr(call.screen_shared?'Customer screen is being shared':call.status==='waiting'?'Waiting for the customer to join':'Call in progress'))+'</span>':'';return '<article class="queue-row support-request-card"><header class="support-request-heading"><b>'+esc(item.customer_name||'Customer')+' · '+esc(item.subject)+'</b><div class="support-request-meta"><span class="support-status">'+esc(tr(item.status))+'</span><time>'+esc(formatMessageTime(item.created_at))+'</time></div></header><span class="support-request-meta">'+esc(item.customer_email||'')+'</span>'+assigned+renderMessages(item)+assignmentControl(item)+claim+join+callState+supportComposer(item)+'</article>';}).join('');renderSupportList(list,html);}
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
  const isVideo=mode!=='audio';
  q('#call-title').textContent=tr(mode==='screen'?'Customer screen':mode==='video'?'Video chat':'Voice chat');
  q('#call-status').textContent=tr(status);q('#call-status').className='call-status';
  dialog.classList.toggle('mode-audio',mode==='audio');dialog.classList.toggle('mode-video',isVideo);dialog.classList.toggle('mode-screen',mode==='screen');
  q('#call-stage').hidden=!isVideo;q('#call-audio-panel').hidden=isVideo;
  q('#local-video').style.display=isVideo?'block':'none';q('#remote-video').style.display=isVideo?'block':'none';
  q('.call-local').style.display=mode==='screen'&&callState.role==='staff'?'none':'block';
  q('#call-camera').hidden=mode!=='video';
  q('#call-mute').textContent=tr('Mute microphone');q('#call-mute').setAttribute('aria-pressed','false');
  q('#call-camera').textContent=tr('Turn camera off');q('#call-camera').setAttribute('aria-pressed','false');
  q('#call-enable-audio').hidden=true;q('#remote-placeholder').hidden=false;
  q('#remote-placeholder-text').textContent=tr(mode==='screen'&&callState.role==='staff'?'Waiting for the customer screen':'Waiting for their camera');
  q('#remote-label').textContent=tr(mode==='screen'&&callState.role==='staff'?'Customer screen':callState.role==='customer'?'Shindana support':'Other participant');
  q('#local-label').textContent=tr(mode==='screen'&&callState.role==='customer'?'Your screen':'You');
  q('#call-audio-name').textContent=tr(callState.role==='customer'?'Shindana support':'Customer');
  q('#call-audio-caption').textContent=tr(mode==='screen'?'Screen sharing':mode==='video'?'Video chat':'Voice call');
  dialog.hidden=false;updateControlPanel();q('#call-end').focus();
}
function cleanupCall(){
  if(callState.poll){clearInterval(callState.poll);callState.poll=null;}
  if(callState.peer){try{callState.peer.close();}catch{}}
  if(callState.local)for(const track of callState.local.getTracks())track.stop();
  if(callState.remote)for(const track of callState.remote.getTracks())track.stop();
  q('#local-video').srcObject=null;q('#remote-video').srcObject=null;q('#remote-audio').srcObject=null;
  callState={id:null,role:null,mode:null,peer:null,local:null,remote:null,poll:null,answerApplied:false,controlChannel:null,controlStatus:'off',controlApproved:false,remotePointerTarget:null};
  q('#call-dialog').hidden=true;q('#call-dialog').classList.remove('mode-audio','mode-video','mode-screen','control-active');q('#call-dialog').setAttribute('aria-modal','true');q('#call-status').textContent=tr('Call ended');q('#call-status').className='call-status';q('#call-enable-audio').hidden=true;updateControlPanel();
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
  if(callState.role==='customer'&&mode==='screen')bindControlChannel(peer.createDataChannel('shindana-browser-assist',{ordered:true}));else if(callState.role==='staff')peer.ondatachannel=event=>bindControlChannel(event.channel);
  q('#local-video').srcObject=stream;q('#local-video').play().catch(()=>{});
  q('#remote-video').srcObject=callState.remote;q('#remote-video').muted=true;q('#remote-audio').srcObject=callState.remote;
  peer.ontrack=event=>{(event.streams[0]?event.streams[0].getTracks():[event.track]).forEach(track=>{if(!callState.remote.getTracks().some(existing=>existing.id===track.id))callState.remote.addTrack(track);if(track.kind==='video'){q('#remote-placeholder').hidden=false;track.onunmute=()=>q('#remote-placeholder').hidden=true;track.onmute=()=>q('#remote-placeholder').hidden=false;if(!track.muted)q('#remote-placeholder').hidden=true;}});q('#remote-video').play().catch(()=>{});q('#remote-audio').play().then(()=>{q('#call-enable-audio').hidden=true;}).catch(()=>{q('#call-enable-audio').hidden=false;});};
  peer.onconnectionstatechange=()=>{const status=q('#call-status');if(peer.connectionState==='connected'){status.textContent=tr(mode==='screen'?(callState.role==='staff'?'Customer screen is being shared':'Screen share connected'):mode==='video'?'Video call connected':'Voice call connected');status.className='call-status connected';}else if(peer.connectionState==='disconnected'||peer.connectionState==='connecting'){status.textContent=tr('Reconnecting call');status.className='call-status';}else if(peer.connectionState==='failed'){status.textContent=tr('Call connection failed. Check microphone access and network settings.');status.className='call-status failed';}};
  showCall(mode,mode==='screen'?'Choose the Shindana browser tab when sharing your screen. Mouse and keyboard help works only on this page.':'Your browser will ask to use your microphone and camera.');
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
    callState.controlStatus=call.control?.status||'off';callState.controlApproved=callState.controlStatus==='approved';updateControlPanel();
    if(callState.role==='customer' && call.answer && !callState.answerApplied){await callState.peer.setRemoteDescription(call.answer);callState.answerApplied=true;q('#call-status').textContent=tr(callState.mode==='video'?'Video chat':'Voice chat');}
    if(call.status==='waiting')q('#call-status').textContent=tr(callState.role==='customer'?'Waiting for Shindana to join':'Waiting for the customer to join');
  }catch(error){q('#call-status').textContent=error.message;}
}
function beginCallPolling(){if(callState.poll)clearInterval(callState.poll);callState.poll=setInterval(pollCall,1800);pollCall();}
async function startCustomerCall(requestId,mode,existingCall=null){
  try{
    if(!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)throw new Error(tr('Calls need HTTPS and a microphone.'));
    if(callState.id)cleanupCall();
    let stream;
    if(mode==='screen'){
      if(!navigator.mediaDevices.getDisplayMedia)throw new Error(tr('Screen sharing is not available in this browser.'));
      let display=null,audio=null;
      try{const displayPromise=navigator.mediaDevices.getDisplayMedia({video:true,audio:false}).then(value=>(display=value,value));const audioPromise=navigator.mediaDevices.getUserMedia({audio:true,video:false}).then(value=>(audio=value,value));const results=await Promise.all([displayPromise,audioPromise]);stream=new MediaStream([...results[1].getAudioTracks(),...results[0].getVideoTracks()]);}
      catch(error){for(const capture of [display,audio])if(capture)capture.getTracks().forEach(track=>track.stop());throw error;}
    }else stream=await navigator.mediaDevices.getUserMedia({audio:true,video:mode==='video'});
    callState={id:existingCall,role:'customer',mode,peer:null,local:stream,remote:null,poll:null,answerApplied:false,controlChannel:null,controlStatus:'off',controlApproved:false,remotePointerTarget:null};
    const peer=makePeer(mode,stream);
    if(existingCall){const stored=await getCall(existingCall);callState.mode=stored.screenShared?'screen':mode;callState.controlStatus=stored.control?.status||'off';callState.controlApproved=callState.controlStatus==='approved';await peer.setLocalDescription(stored.offer);if(stored.answer){await peer.setRemoteDescription(stored.answer);callState.answerApplied=true;}}
    else{
      await peer.setLocalDescription(await peer.createOffer());await waitForIce(peer);
      const created=await api('support-call-start',{method:'POST',data:{requestId,mode:mode==='screen'?'video':mode,shareScreen:mode==='screen',offer:peer.localDescription}});callState.id=created.id;
    }
    if(mode==='screen'&&stream.getVideoTracks()[0])stream.getVideoTracks()[0].addEventListener('ended',()=>{if(callState.id)endCall();},{once:true});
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
    const mode=call.screenShared?'screen':call.mode;
    const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:mode==='video'});
    callState={id,role:'staff',mode,peer:null,local:stream,remote:null,poll:null,answerApplied:true,controlChannel:null,controlStatus:call.control?.status||'off',controlApproved:(call.control?.status||'')==='approved',remotePointerTarget:null};
    const peer=makePeer(mode,stream);await peer.setRemoteDescription(call.offer);
    await peer.setLocalDescription(await peer.createAnswer());await waitForIce(peer);
    await api('support-call-answer',{method:'POST',data:{id,answer:peer.localDescription}});beginCallPolling();
  }catch(error){cleanupCall();toast(error.message || tr('Your microphone or camera permission was denied.'));}
}
async function endCall(id=callState.id){
  if(!id)return;
  try{await api('support-call-end',{method:'POST',data:{id}});}catch(error){toast(error.message);}
  if(callState.id===id)cleanupCall();await refreshSupport();
}
function remoteViewPoint(event){const video=q('#remote-video');if(!video||!video.videoWidth||!video.videoHeight)return null;const rect=video.getBoundingClientRect(),ratio=video.videoWidth/video.videoHeight,boxRatio=rect.width/rect.height;let width=rect.width,height=rect.height,left=rect.left,top=rect.top;if(ratio>boxRatio){height=rect.width/ratio;top+=(rect.height-height)/2;}else{width=rect.height*ratio;left+=(rect.width-width)/2;}if(event.clientX<left||event.clientX>left+width||event.clientY<top||event.clientY>top+height)return null;return{x:(event.clientX-left)/width,y:(event.clientY-top)/height};}
document.addEventListener('pointerdown',event=>{if(callState.role!=='staff'||!callState.controlApproved||callState.mode!=='screen'||!event.target.closest?.('.call-remote'))return;const point=remoteViewPoint(event);if(!point)return;event.preventDefault();q('#remote-video').focus();sendControlMessage({type:'pointer',phase:'down',x:point.x,y:point.y,button:event.button});});
document.addEventListener('pointerup',event=>{if(callState.role!=='staff'||!callState.controlApproved||callState.mode!=='screen'||!event.target.closest?.('.call-remote'))return;const point=remoteViewPoint(event);if(!point)return;event.preventDefault();sendControlMessage({type:'pointer',phase:'up',x:point.x,y:point.y,button:event.button});});
document.addEventListener('pointermove',event=>{if(callState.role!=='staff'||!callState.controlApproved||callState.mode!=='screen'||!event.target.closest?.('.call-remote'))return;const now=performance.now();if(now-(callState.lastRemoteMove||0)<35)return;callState.lastRemoteMove=now;const point=remoteViewPoint(event);if(point)sendControlMessage({type:'pointer',phase:'move',x:point.x,y:point.y,button:0});});
document.addEventListener('click',async event=>{
  const start=event.target.closest('[data-call-start]');if(start){await startCustomerCall(start.dataset.callStart,start.dataset.mode);return;}
  const resume=event.target.closest('[data-call-resume]');if(resume){await startCustomerCall('',resume.dataset.mode,resume.dataset.callResume);return;}
  const join=event.target.closest('[data-call-join]');if(join){await joinCustomerCall(join.dataset.callJoin,join.dataset.requestId);return;}
  const claim=event.target.closest('[data-claim-request]');if(claim){try{await api('support-claim',{method:'POST',data:{requestId:claim.dataset.claimRequest}});await refreshSupport();toast(tr('Help request assigned.'));}catch(error){toast(error.message);}return;}
  const endById=event.target.closest('[data-call-end-id]');if(endById){await endCall(endById.dataset.callEndId);return;}
  if(event.target.id==='call-end'){await endCall();return;}
  if(event.target.id==='call-mute'&&callState.local){const track=callState.local.getAudioTracks()[0];if(track){track.enabled=!track.enabled;event.target.textContent=tr(track.enabled?'Mute microphone':'Unmute microphone');event.target.setAttribute('aria-pressed',String(!track.enabled));}return;}
  if(event.target.id==='call-camera'&&callState.local){const track=callState.local.getVideoTracks()[0];if(track){track.enabled=!track.enabled;event.target.textContent=tr(track.enabled?'Turn camera off':'Turn camera on');event.target.setAttribute('aria-pressed',String(!track.enabled));}return;}
  if(event.target.id==='call-enable-audio'){q('#remote-audio').play().then(()=>{event.target.hidden=true;}).catch(()=>toast(tr('Your browser has blocked audio playback. Use the browser’s site sound controls.')));return;}
  if(event.target.id==='remote-control-request'){await requestBrowserControl();return;}
  if(event.target.id==='remote-control-approve'){await respondBrowserControl(true);return;}
  if(event.target.id==='remote-control-decline'){await respondBrowserControl(false);return;}
  if(event.target.id==='remote-control-stop'){await stopBrowserControl();return;}
  const assign=event.target.closest('[data-assign-support]');if(assign){const select=q(`[data-support-assignee="${CSS.escape(assign.dataset.assignSupport)}"]`);if(!select?.value){toast(tr('Select an employee before assigning.'));return;}try{await api('support-assign',{method:'POST',data:{requestId:assign.dataset.assignSupport,staffId:select.value}});await refreshSupport();toast(tr('Support employee assigned.'));}catch(error){toast(error.message);}return;}
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('.support-chat-form');if(!form)return;event.preventDefault();
  try{const message=new FormData(form).get('message');await api('support-message',{method:'POST',data:{requestId:form.dataset.requestId,message}});form.reset();await refreshSupport();}catch(error){toast(error.message);}
});
document.addEventListener('keydown',event=>{const dialog=q('#call-dialog');if(dialog.hidden)return;if(event.key==='Escape'){event.preventDefault();endCall();return;}if(callState.role==='staff'&&callState.controlApproved&&callState.mode==='screen'&&document.activeElement===q('#remote-video')){if(event.key==='Tab'){event.preventDefault();sendControlMessage({type:'key',key:event.key,shiftKey:event.shiftKey});return;}if(!event.ctrlKey&&!event.altKey&&!event.metaKey){event.preventDefault();sendControlMessage({type:'key',key:event.key,shiftKey:event.shiftKey});return;}}if(event.key==='Tab'){const focusable=[...dialog.querySelectorAll('button:not([hidden]):not(:disabled),video[tabindex]')];if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
async function activate(){
  if(person)return;
  try{
    const [identity,csrf,config]=await Promise.all([api('me'),api('csrf'),api('config')]);person=identity.user;csrfToken=csrf.csrfToken||identity.csrfToken||'';iceServers=Array.isArray(config.iceServers)?config.iceServers:[];if(person.role==='admin'){try{const team=await api('admin-staff');supportTeam=team.staff||[];}catch{supportTeam=[];}}
    await refreshSupport();pollTimer=setInterval(refreshSupport,5000);
  }catch{person=null;}
}
const workspace=q('#workspace');
if(workspace){const observer=new MutationObserver(()=>{if(!workspace.hidden)activate();});observer.observe(workspace,{attributes:true,attributeFilter:['hidden']});if(!workspace.hidden)activate();}
q('#language')?.addEventListener('change',event=>{language=event.target.value;refreshSupport();updateControlPanel();});
