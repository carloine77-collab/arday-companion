(()=>{
 const drawer=document.getElementById('drawer');if(!drawer)return;
 const title=document.getElementById('drawerTitle'),closeButton=document.getElementById('drawerClose');
 let wasOpen=false,returnFocus=null;
 drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');drawer.setAttribute('aria-labelledby',title?.id||'drawerTitle');drawer.tabIndex=-1;
 const focusable=()=>[...drawer.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')].filter(node=>!node.hidden&&node.getAttribute('aria-hidden')!=='true');
 const sync=()=>{const open=drawer.classList.contains('open');drawer.setAttribute('aria-hidden',String(!open));drawer.inert=!open;
  if(open&&!wasOpen){returnFocus=document.activeElement;requestAnimationFrame(()=>{if(!drawer.classList.contains('open'))return;(closeButton||focusable()[0]||drawer).focus?.()})}
  if(!open&&wasOpen){if(returnFocus?.isConnected&&!returnFocus.closest('[inert]'))returnFocus.focus?.();returnFocus=null}
  wasOpen=open;
 };
 sync();new MutationObserver(sync).observe(drawer,{attributes:true,attributeFilter:['class']});
 document.addEventListener('keydown',event=>{
  if(!drawer.classList.contains('open'))return;
  if(document.querySelector('.inventory-use-backdrop'))return;
  if(event.key==='Escape'){event.preventDefault();closeButton?.click();return}
  if(event.key!=='Tab')return;
  const nodes=focusable();if(!nodes.length){event.preventDefault();drawer.focus();return}
  const first=nodes[0],last=nodes[nodes.length-1];
  if(event.shiftKey&&(document.activeElement===first||!drawer.contains(document.activeElement))){event.preventDefault();last.focus()}
  else if(!event.shiftKey&&(document.activeElement===last||!drawer.contains(document.activeElement))){event.preventDefault();first.focus()}
 });
})();