(() => {
  function Monitor(injector, canvas, eventBus) {
    const sim = injector.get('simulator', false);
    if (!sim) return;
    // Keep the simulator's original trigger, subscription order and keyboard handling.
    let linkedReceiver=()=>false;
    const pads=injector.get('contextPads',false);
    for(const {handler} of pads?._handlers||[]){
      const create=handler.createTriggerContextPad;
      if(typeof create!=='function') continue;
      handler.createTriggerContextPad=function(element){
        const pad=create.call(this,element);
        const first=pad.contexts().find(c=>!pads._scopeFilter || pads._scopeFilter.isShown(c.scope));
        if(first?.event?.type!=='message') return pad;
        if(linkedReceiver(element)){
          pad.title='Waiting for the sending pool to send a message';
          pad.action=()=>{};
          pad.html=`<button class="bts-context-pad" disabled aria-disabled="true"
            style="width:max-content;height:26px;white-space:nowrap;transform:translateY(-18px);padding:0 9px;background:#425469;color:white;opacity:1;font:600 12px system-ui;cursor:default">✉ Waiting for message</button>`;
          return pad;
        }
        const originalAction=pad.action;
        pad.action=contexts=>{if(!linkedReceiver(element)) return originalAction(contexts)};
        const name=first.event.ref?.name||element.businessObject?.messageRef?.name;
        pad.title=name?'Simulate receiving “'+name+'”':'Simulate receiving a message';
        pad.html=`<button class="bts-context-pad" aria-label="Receive message"
          style="width:max-content;height:28px;gap:6px;white-space:nowrap;transform:translateY(-18px);padding:0 9px;background:#075e96;color:white;opacity:1;font:600 12px system-ui">
          <svg aria-hidden="true" width="17" height="16" viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
            <rect x="1" y="2" width="18" height="12" rx="2"/><path d="M2 3l8 6 8-6"/>
          </svg>Receive message</button>`;
        return pad;
      };
    }
    const activity = injector.get('activityBehavior');
    const sub = injector.get('subProcessBehavior');
    const states = new WeakMap(), pending = new Map(), repeat = new WeakSet();
    function node(parent,tag,text,style='') {
      const n=document.createElement(tag);
      n.textContent=text; n.style.cssText=style; parent.appendChild(n); return n;
    }
    const container=canvas.getContainer();
    const windows=new Map();
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
    function arrange(){
      const width=container.clientWidth,height=container.clientHeight;
      if(!width||!height||!windows.size) return;
      const view=canvas.viewbox(),used=[];
      const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
        Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
      const targets=[...windows.values()].map(({element:e})=>({
        x:(e.x-view.x)*view.scale,y:(e.y-view.y)*view.scale,w:e.width*view.scale,h:e.height*view.scale
      }));
      // Keep message lines and their status labels clear while loop panels are open.
      const messageFlows=new Set();
      for(const {element} of windows.values()){
        for(const f of [...element.incoming,...element.outgoing]){
          if(f.type==='bpmn:MessageFlow' && f.waypoints) messageFlows.add(f);
        }
      }
      for(const f of messageFlows){
        for(let j=1;j<f.waypoints.length;j++){
          const a=f.waypoints[j-1],b=f.waypoints[j];
          targets.push({x:(Math.min(a.x,b.x)-view.x)*view.scale-60,
            y:(Math.min(a.y,b.y)-view.y)*view.scale-14,
            w:Math.abs(a.x-b.x)*view.scale+120,h:Math.abs(a.y-b.y)*view.scale+28});
        }
      }
      let i=0;
      for(const {panel,line} of windows.values()){
        const t=targets[i++],cx=t.x+t.w/2,cy=t.y+t.h/2;
        const w=panel.offsetWidth,h=panel.offsetHeight;
        const positions=[[cx-w/2,t.y+t.h+28],[cx-w/2,t.y-h-56],
          [t.x+t.w+44,cy-h/2],[t.x-w-44,cy-h/2],[10,10],[width-w-10,10],
          [10,height-h-10],[width-w-10,height-h-10]];
        const options=positions.map(([left,top],rank)=>{
          const x=clamp(left,8,width-w-8),y=clamp(top,8,height-h-8),rect={x,y,w,h};
          const score=used.reduce((v,r)=>v+overlap(rect,r)*10,0)+targets.reduce((v,r)=>v+overlap(rect,r),0)
            +Math.abs(x-left)+Math.abs(y-top)+rank*12;
          return {...rect,score};
        });
        const r=options.sort((a,b)=>a.score-b.score)[0];
        used.push({x:r.x-6,y:r.y-6,w:w+12,h:h+12});
        panel.style.left=r.x+'px';panel.style.top=r.y+'px';
        const px=clamp(cx,r.x,r.x+w),py=clamp(cy,r.y,r.y+h);
        const ax=clamp(px,t.x,t.x+t.w),ay=clamp(py,t.y,t.y+t.h);
        line.style.left=ax+'px';line.style.top=ay+'px';
        line.style.width=Math.hypot(px-ax,py-ay)+'px';
        line.style.transform='rotate('+Math.atan2(py-ay,px-ax)+'rad)';
      }
    }
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(arrange):null;
    observer?.observe(container);
    eventBus.on(['canvas.viewbox.changed','canvas.resized','elements.changed'],arrange);
    function openWindow(element){
      const color=['#124ca5','#00705e','#7642a1','#9a4a14'][serial%4];
      const line=node(container,'div','','position:absolute;z-index:109;pointer-events:none;transform-origin:left center;border-top:2px dashed '+color);
      node(line,'span','','position:absolute;left:-4px;top:-5px;width:8px;height:8px;border-radius:50%;background:'+color);
      const panel=node(container,'section','','position:absolute;z-index:110;width:300px;max-width:94%;max-height:48%;overflow:auto;background:white;color:#192637;border:1px solid '+color+';border-radius:9px;box-shadow:0 4px 18px #1232;font:13px/1.45 system-ui;user-select:text');
      for(const name of ['click','dblclick','mousedown','pointerdown','wheel','keydown']) panel.addEventListener(name,e=>e.stopPropagation());
      node(panel,'header','Loop Control','position:sticky;top:0;background:'+color+';color:white;font:700 16px/1.4 system-ui;padding:8px 14px');
      const box=node(panel,'div','','padding:12px 14px;overflow-wrap:anywhere');
      windows.set(box,{element,panel,line,color});
      observer?.observe(panel);
      arrange();
      return box;
    }
    function closeWindow(box){
      const win=windows.get(box);
      if(!win) return;
      observer?.unobserve(win.panel);
      win.panel.remove();win.line.remove();windows.delete(box);
      arrange();
    }
    const animation=injector.get('animation',false);
    const markers=new Map();
    let paused=false;
    eventBus.on('tokenSimulation.pauseSimulation',()=>{ paused=true; });
    eventBus.on('tokenSimulation.playSimulation',()=>{ paused=false; });
    function clearMarker(scope){
      const m=markers.get(scope);
      if(!m) return;
      if(m.frame) cancelAnimationFrame(m.frame);
      m.group.remove();
      markers.delete(scope);
    }
    sim.on('destroyScope',({scope})=>clearMarker(scope));
    function svg(parent,tag,attrs){
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
      parent.appendChild(el);
      return el;
    }
    function move(token,point){
      token.setAttribute('transform','translate('+(point.x-10)+' '+(point.y-10)+')');
    }
    function center(el){ return {x:el.x+el.width/2,y:el.y+el.height/2}; }
    function hold(s){
      const scope=s.scope, host=scope.element;
      if(!animation?._createTokenGfx || !animation._getGroup) return;
      const task=s.kind==='task';
      if(!task && (!s.lastEnd || !host.di?.isExpanded)) return;
      const starts=(host.children||[]).filter(e=>e.type==='bpmn:StartEvent' && !e.businessObject.eventDefinitions?.length);
      const group=svg(animation._getGroup(scope),'g',{'pointer-events':'none'});
      const token=animation._createTokenGfx(group,scope);
      const from=task?{x:host.x+host.width,y:center(host).y}:center(s.lastEnd);
      const to=task?{x:host.x,y:from.y}:(starts.length===1?center(starts[0]):null);
      move(token,from);
      markers.set(scope,{group,token,from,to});
    }
    function taskPath(host,a,b,panel){
      // Keep the return clear of the task label and the Loop Control panel.
      const bounds=canvas.getGraphics?.(host)?.getBoundingClientRect();
      const panelRect=panel.getBoundingClientRect?.();
      const clearance=bounds?55*bounds.height/host.height:0;
      const below=bounds && panelRect && bounds.right>panelRect.left && bounds.left<panelRect.right &&
        panelRect.top<bounds.top && bounds.top-clearance<panelRect.bottom && bounds.bottom+clearance<canvas.getContainer().getBoundingClientRect().bottom;
      const y=below?host.y+host.height+36:host.y-36;
      const mid=(a.y+y)/2;
      return 'M '+a.x+' '+a.y+' C '+(a.x+38)+' '+mid+' '+(a.x+30)+' '+y+' '+a.x+' '+y+
        ' H '+b.x+' C '+(b.x-30)+' '+y+' '+(b.x-38)+' '+mid+' '+b.x+' '+b.y;
    }
    function returnToken(s,done){
      const scope=s.scope,m=markers.get(scope);
      if(!m?.to) return done();
      const {group,token,from:a,to:b}=m;
      const host=scope.element;
      // Use the nearest horizontal edge, with rounded corners inside the subprocess.
      const top=(a.y+b.y)/2 <= host.y+host.height/2;
      const y=top?Math.min(host.y+16,a.y-18,b.y-18):Math.max(host.y+host.height-16,a.y+18,b.y+18);
      const dx=Math.sign(b.x-a.x),dy=top?1:-1;
      const r=Math.min(24,Math.abs(b.x-a.x)/3,Math.abs(y-a.y),Math.abs(y-b.y));
      const d=s.kind==='task'?taskPath(host,a,b,windows.get(s.box).panel):'M '+a.x+' '+a.y+' V '+(y+dy*r)+' Q '+a.x+' '+y+' '+(a.x+dx*r)+' '+y+
        ' H '+(b.x-dx*r)+' Q '+b.x+' '+y+' '+b.x+' '+(y+dy*r)+' V '+b.y;
      const path=svg(group,'path',{d,fill:'none',stroke:scope.colors?.primary||'#175abb',
        'stroke-width':2,'stroke-dasharray':'5 6','stroke-linecap':'round',opacity:0.65});
      group.appendChild(token);
      const length=path.getTotalLength(),duration=Math.max(950,Math.min(2400,length*2.4));
      let elapsed=0,last=performance.now();
      render(s,'Returning to start');
      function step(now){
        if(markers.get(scope)!==m || scope.destroyed) return;
        if(!paused) elapsed+=Math.max(0,now-last)*(animation.getAnimationSpeed?.()||1);
        last=now;
        const t=Math.min(1,elapsed/duration);
        move(token,path.getPointAtLength(length*t*t*(3-2*t)));
        if(t===1) return done();
        m.frame=requestAnimationFrame(step);
      }
      m.frame=requestAnimationFrame(step);
    }
    let serial=0;
    function reset() {
      batches.forEach(closeBatch);
      paused=false; markers.forEach((_,scope)=>clearMarker(scope));
      pending.clear(); serial=0; windows.forEach((_,box)=>closeWindow(box));
    }
    eventBus.on(['tokenSimulation.resetSimulation','tokenSimulation.toggleMode','diagram.clear'],reset);
    eventBus.on('diagram.destroy',()=>{ reset(); observer?.disconnect(); });
    function render(s,status,choose,awaiting=false) {
      const box=s.box;
      box.replaceChildren();
      node(box,'b','#'+s.id+'  ·  '+s.label,'overflow-wrap:anywhere');
      node(box,'div',status,'color:#006957;margin:4px 0;font-weight:600');
      node(box,'div','Completed '+s.done+(s.max?' / '+s.max:'')+'   ·   Repeats '+Math.max(0,(awaiting?s.done:s.started)-1));
      if(s.results.length) node(box,'div','Result · '+s.results.join(', '));
      node(box,'div',s.before?'While · Check before each iteration':'Do While · Check after each iteration','margin-top:5px;color:#536477');
      if(s.condition) node(box,'div','Repeat While '+s.condition.replace(/^uitkomst\b/i,'Result'),'overflow-wrap:anywhere;color:#536477;margin-top:5px');
      if(!choose) return;
      if(s.done) node(box,'div','Should the '+s.kind+' be repeated?', 'margin-top:10px;font-weight:600');
      for(const yes of [true,false]){
        const btn=node(box,'button',yes?(s.done?'Repeat':'Start'):(s.done?'Finish':'Skip'),
          'cursor:pointer;border:1px solid #175abb;border-radius:5px;padding:6px 12px;margin:9px 6px 0 0;background:'+(yes?'#175abb;color:white':'white;color:#175abb'));
        if(yes && awaiting){
          btn.disabled=true;
          btn.style.opacity='0.55';
          btn.style.cursor='default';
          btn.title='Already waiting for the next message';
          continue;
        }
        btn.onclick=()=>{
          if(!windows.has(box)||!box.contains(btn)||s.scope.destroyed||!s.scope.active) return;
          box.replaceChildren(); choose(yes);
        };
      }
    }
    const end=injector.get('endEventBehavior');
    const endExit=end.exit;
    end.exit=function(ctx){
      const s=states.get(ctx.scope.parent);
      const member=members.get(ctx.scope.parent);
      if(member) member.result=ctx.element.businessObject.name;
      if(s) s.lastEnd=ctx.element;
      if(s && ctx.element.businessObject.name) s.results.push(ctx.element.businessObject.name);
      return endExit.call(this,ctx);
    };
    // Each execution owns its own batch. The last member alone releases the outgoing flow.
    const members=new WeakMap(), batches=new Set();
    const overlays=injector.get('overlays',false);
    // Delay only unmatched arrivals. Live subscriptions keep native delivery semantics.
    function installBuffer(){
      const behavior=injector.get('messageFlowBehavior',false);
      const registry=injector.get('elementRegistry',false);
      if(!behavior || !overlays || !registry) return;
      const nativeExit=behavior.exit.bind(behavior);
      const queues=new Map();
      const palette=injector.get('tokenSimulationPalette',false);
      let mode,buffered=true;
      const accepts=flow=>flow.type==='bpmn:MessageFlow' && (
        flow.target?.type==='bpmn:ReceiveTask' ||
        (['bpmn:IntermediateCatchEvent','bpmn:StartEvent','bpmn:BoundaryEvent'].includes(flow.target?.type)
         && flow.target.businessObject.eventDefinitions?.some(d=>d.$type==='bpmn:MessageEventDefinition')));
      linkedReceiver=element=>buffered && !!element.incoming?.some(accepts);
      function updateMode(){
        if(!mode) return;
        mode.textContent=buffered?'B':'O';
        mode.setAttribute('aria-label',buffered?'Buffered messages':'Original messages');
        mode.setAttribute('aria-pressed',String(buffered));
        mode.disabled=queues.size>0;
        mode.title=mode.disabled?'Reset or deliver waiting messages before switching modes':(buffered?'Buffered messages · Switch to Original':'Original messages · Switch to Buffered');
      }
      function remove(q){
        if(q.frame) cancelAnimationFrame(q.frame);
        overlays.remove(q.overlay);
        queues.delete(q.flow);
        updateMode();
      }
      function clear(){queues.forEach(remove)}
      function hide(){clear();mode?.remove();mode=null}
      eventBus.on('tokenSimulation.toggleMode',({active})=>{
        hide();
        if(!active || !registry.getAll().some(accepts)) return;
        if(!palette?.container) return;
        mode=node(palette.container,'button','','font:700 14px system-ui');
        mode.className='bts-entry';
        for(const name of ['mousedown','pointerdown','keydown','dblclick']) mode.addEventListener(name,e=>e.stopPropagation());
        mode.onclick=e=>{e.stopPropagation();if(!queues.size){buffered=!buffered;updateMode();
          for(const flow of registry.getAll().filter(accepts)) pads?.updateElementContextPads?.(flow.target)}};
        updateMode();
      });
      eventBus.on(['diagram.clear','diagram.destroy'],hide);
      eventBus.on('tokenSimulation.resetSimulation',clear);
      sim.on('reset',clear);
      function matches(flow){
        return sim.findSubscription({event:flow.target,elements:[flow.target,flow.target.parent]});
      }
      function makeQueue(flow){
        const points=flow.waypoints;
        const distances=[0];
        for(let i=1;i<points.length;i++){
          distances.push(distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
        }
        function at(t){
          const d=t*distances[distances.length-1];
          let i=1;
          while(i<points.length-1&&distances[i]<d) i++;
          const a=points[i-1],b=points[i],f=(d-distances[i-1])/(distances[i]-distances[i-1]||1);
          return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
        }
        const mid=at(0.5);
        const badge=document.createElement('div');
        badge.style.cssText='pointer-events:none;white-space:nowrap;position:absolute;left:0;top:0;transform:translate(-50%,-50%);background:#994900;color:white;border:2px solid white;padding:4px 9px;border-radius:14px;box-shadow:0 2px 6px #0003;font:600 13px system-ui';
        // Connection overlays use coordinates relative to the waypoint bounding box.
        const left=mid.x-Math.min(...points.map(p=>p.x));
        const top=mid.y-Math.min(...points.map(p=>p.y));
        const overlay=overlays.add(flow,'loop-message',{position:{left,top},html:badge});
        // Simulation CSS hides non-native overlay types with display:none !important.
        badge.closest('.djs-overlay')?.style.setProperty('display','block','important');
        const q={flow,badge,overlay,mid,at,count:0,flying:0};
        queues.set(flow,q);updateMode();
        return q;
      }
      function show(q){
        if(q.frame) return;
        const labels=[];
        if(q.count) labels.push('In buffer'+(q.count>1?' × '+q.count:''));
        if(q.flying) labels.push('In transit'+(q.flying>1?' × '+q.flying:''));
        q.badge.textContent='✉ '+labels.join(' · ');
        q.badge.style.background=q.count?'#994900':'#075e96';
        q.badge.style.transform='translate(-50%,-50%)';
      }
      function deliver(q){
        if(!q.count || q.frame || !matches(q.flow)) return;
        q.badge.textContent='✉ In transit';
        q.badge.style.background='#075e96';
        let last=performance.now(),elapsed=0;
        function step(now){
          if(!paused) elapsed+=Math.max(0,now-last)*(animation?.getAnimationSpeed?.()||1);
          last=now;
          const t=Math.min(1,elapsed/450),p=q.at(0.5+t*0.5);
          q.badge.style.transform='translate(-50%,-50%) translate('+(p.x-q.mid.x)+'px,'+(p.y-q.mid.y)+'px)';
          if(t<1){q.frame=requestAnimationFrame(step);return}
          q.frame=null;
          const sub=matches(q.flow);
          if(!sub){show(q);return}
          if(--q.count===0 && !q.flying) remove(q); else show(q);
          // Consume before triggering, as the receiver may immediately send a reply.
          sim.trigger({event:q.flow.target,scope:sub.scope,initiator:{element:q.flow}});
          if(queues.get(q.flow)===q) deliver(q);
        }
        q.frame=requestAnimationFrame(step);
      }
      const nativeSignal=behavior.signal.bind(behavior);
      const flights=new WeakMap();
      behavior.signal=function(ctx){
        const flow=ctx.element;
        if(buffered && accepts(flow) && flow.waypoints?.length>=2){
          const q=queues.get(flow)||makeQueue(flow);
          flights.set(ctx.scope,q);
          q.flying++;
          show(q);
        }
        return nativeSignal(ctx);
      };
      function landed(scope){
        const q=flights.get(scope);
        flights.delete(scope);
        if(!q||queues.get(q.flow)!==q) return;
        q.flying--;
        if(!q.count&&!q.flying) remove(q); else show(q);
      }
      sim.on('destroyScope',({scope})=>landed(scope));
      behavior.exit=function(ctx){
        const flow=ctx.element;
        landed(ctx.scope);
        if(!buffered||!accepts(flow)||!(flow.waypoints?.length>=2)||
          (!queues.get(flow)?.count&&matches(flow))) return nativeExit(ctx);
        const q=queues.get(flow)||makeQueue(flow);
        q.count++;
        show(q);
      };
      sim.on('tick',()=>queues.forEach(deliver));
    }
    installBuffer();
    function removeBadge(g){
      if(g.badge!=null) overlays.remove(g.badge);
      g.badge=null;
      if(g.startBadge!=null) overlays.remove(g.startBadge);
      g.startBadge=null;
    }
    function closeBatch(g){
      removeBadge(g);
      closeWindow(g.box);
      batches.delete(g);
      g.closed=true;
    }
    function button(parent,label,action){
      const b=node(parent,'button',label,'cursor:pointer;background:#175abb;color:white;border:0;border-radius:5px;padding:5px 10px;font:inherit');
      b.onclick=action;
      return b;
    }
    function completeOne(box,g,action){
      const one=button(box,'Complete one',action);
      if(!g.sequential){
        box.style.display='flow-root';
        one.style.cssFloat='right';
      }
      return one;
    }
    function drawBatch(g){
      if(g.updating) return;
      const {box,element,total,done,items}=g;
      box.replaceChildren();
      node(box,'b','#'+g.id+' · '+(element.businessObject.name||element.id));
      node(box,'div',g.sequential?'Sequential multi-instance':'Parallel multi-instance','color:#006957;margin:4px 0;font-weight:600');
      if(g.done && g.done===g.total){
        removeBadge(g);
        node(box,'div','Completed '+g.done+' / '+g.total+' · All executions complete');
        return;
      }
      if(g.condition) node(box,'div','Completion condition · '+g.condition+' (not evaluated)','color:#86510b;overflow-wrap:anywhere');
      if(total==null){
        node(box,'div','Number of executions','margin:8px 0');
        function stepper(symbol,delta,label){
          const btn=button(box,symbol,()=>{
            const n=Math.round(Number(input.value)||0);
            input.value=String(Math.max(0,Math.min(100,n+delta)));
            refresh();
          });
          btn.setAttribute('aria-label',label);
          btn.style.cssText+=';width:36px;height:36px;padding:0;font:600 21px system-ui;vertical-align:middle;margin-right:6px';
          return btn;
        }
        const minus=stepper('−',-1,'Decrease executions');
        const input=node(box,'input','','box-sizing:border-box;appearance:textfield;height:36px;width:64px;text-align:center;border:1px solid #9daec4;border-radius:5px;font:600 16px system-ui;vertical-align:middle;margin-right:6px');
        input.type='number'; input.min=0; input.max=100; input.value=String(g.initial); input.setAttribute('aria-label','Number of executions');
        const plus=stepper('+',1,'Increase executions');
        function refresh(){
          minus.disabled=input.value!=='' && Number(input.value)<=0;
          plus.disabled=Number(input.value)>=100;
          for(const btn of [minus,plus]) btn.style.opacity=btn.disabled?'0.5':'1';
          hint.textContent='Simulation count only · 0–100';
        }
        input.oninput=refresh;
        const startButton=button(box,'Start',()=>{
          if(g.closed||g.total!=null||g.first.scope.destroyed) return;
          const n=Number(input.value);
          if(!input.value.trim()||!Number.isInteger(n)||n<0||n>100){
            hint.textContent='Enter a whole number from 0 to 100.'; return;
          }
          launch(g,n);
        });
        startButton.style.cssText+=';height:36px;vertical-align:middle';
        const hint=node(box,'div','','color:#536477;margin-top:6px');
        refresh();
        return;
      }
      const active=items.length-done;
      node(box,'div',total===0?'Skipped · 0 executions':'Completed '+done+' / '+total+(g.sequential?'':' · '+active+' active'));
      const bar=node(box,'div','','background:#e5edf6;height:5px;border-radius:4px;margin:9px 0');
      node(bar,'div','','background:#00836d;height:100%;border-radius:4px;width:'+(total?100*done/total:100)+'%');
      removeBadge(g);
      if(active && overlays){
        const badge=document.createElement('div');
        badge.style.cssText='white-space:nowrap;pointer-events:none;background:#124ca5;color:white;padding:4px 10px 6px;border-radius:9px;box-shadow:0 1px 5px #1233;text-align:center;font:600 12px system-ui';
        badge.style.background=windows.get(g.box).color;
        node(badge,'div',done+' / '+total+' complete'+(g.sequential?'':' · '+active+' active'));
        const track=node(badge,'div','','background:#ffffff55;height:5px;margin-top:4px;border-radius:4px;overflow:hidden');
        node(track,'div','','background:#82f3c5;height:100%;width:'+(100*done/total)+'%');
        badge.style.transform='translateX(-50%)';
        g.badge=overlays.add(element,'loop-progress',{position:{top:-35,left:element.width/2},html:badge});
      }
      if(g.subprocess){
        const waiting=items.filter(item=>item.start && !item.scope.destroyed && item.scope.active);
        if(!waiting.length) return;
        const start=g.startEvent;
        if(start && overlays && element.di?.isExpanded){
          const dot=document.createElement('span');
          dot.style.cssText='display:grid;place-items:center;pointer-events:none;border-radius:50%;width:24px;height:24px;color:white;font:600 12px system-ui;background:'+windows.get(box).color;
          dot.textContent=String(waiting.length);
          g.startBadge=overlays.add(start,'loop-start',{position:{left:start.width/2-12,top:start.height/2-12},html:dot});
        }
        node(box,'div',waiting.length+' waiting at start','margin-bottom:7px;color:#536477');
        function release(list){
          if(g.closed||g.updating) return;
          g.updating=true;
          try{
            for(const item of list){
              if(g.closed||!item.start||item.scope.destroyed||!item.scope.active) continue;
              const ctx=item.start;
              item.start=null;
              g.enter(ctx);
            }
          }finally{
            g.updating=false;
            if(!g.closed) drawBatch(g);
          }
        }

        if(!g.sequential && waiting.length>1)
          button(box,'Complete all ('+waiting.length+')',()=>release(waiting));
        completeOne(box,g,()=>release([waiting[0]]));
        return;
      }
      const ready=items.filter(item=>item.exit&&!item.done&&!item.scope.destroyed&&item.scope.active);
      function complete(selection){
        if(g.closed||g.updating) return;
        g.updating=true;
        try{
          for(const item of selection){
            if(g.closed) break;
            if(item.done||item.scope.destroyed||!item.scope.active) continue;
            item.done=true;
            g.done++;
            originalExit(item.exit);
          }
        }finally{
          g.updating=false;
          if(!g.closed) drawBatch(g);
        }
      }
      if(!ready.length) return;
      if(!g.sequential && ready.length>1){
        const label=ready.length===active?'Complete all':'Complete ready';
        const all=button(box,label+' ('+ready.length+')',()=>complete(ready));
        all.style.marginRight='8px';
      }
      const one=completeOne(box,g,()=>complete([ready[0]]));
      if(!g.sequential && ready.length>1){
        one.style.background='#eaf1fb';
        one.style.color='#124ca5';
      }
    }
    function launch(g,count){
      g.total=count;
      if(!count){
        drawBatch(g); closeBatch(g);
        return originalExit(g.first);
      }
      // Present parallel activation as one update, even for large groups.
      g.updating=true;
      try{
        enterMember(g,g.first);
        if(!g.sequential) for(let i=1;i<count;i++) spawnMember(g);
      }finally{
        g.updating=false;
        if(!g.closed) drawBatch(g);
      }
    }
    function spawnMember(g){
      sim.enter({element:g.element,scope:g.first.scope.parent,loopBatch:g});
    }
    function enterMember(g,ctx){
      const item={g,scope:ctx.scope,number:g.items.length+1};
      g.items.push(item);
      if(g.subprocess) item.start=ctx;
      members.set(ctx.scope,item);
      drawBatch(g);
      if(!g.subprocess) return g.enter(ctx);
    }
    function multi(ctx,loop,enter){
      if(ctx.loopBatch) return enterMember(ctx.loopBatch,ctx);
      const box=openWindow(ctx.element);
      const g={box,element:ctx.element,first:ctx,enter,id:++serial,done:0,items:[],
        sequential:!!loop.isSequential,condition:loop.completionCondition?.body};
      g.subprocess=ctx.element.type==='bpmn:SubProcess';
      if(g.subprocess) g.startEvent=ctx.element.children?.find(e=>e.type==='bpmn:StartEvent'&&!e.businessObject.eventDefinitions?.length);
      batches.add(g);
      const value=loop.loopCardinality?.body?.trim()||'';
      g.initial=/^\d+$/.test(value)&&Number(value)<=100?Number(value):3;
      drawBatch(g);
    }
    sim.on('destroyScope',({scope})=>{
      const state=states.get(scope);
      if(state && !repeat.has(scope)) closeWindow(state.box);
      const item=members.get(scope);
      for(const g of batches){
        if((g.first.scope===scope && !g.items.length)||(item?.g===g&&!item.done)){
          closeBatch(g);

        }
      }
    });
    function wrap(behavior) {
      const enter=behavior.enter;
      behavior.enter=function(ctx){
        const {element,scope}=ctx, bo=element.businessObject, loop=bo?.loopCharacteristics;
        if(loop?.$type==='bpmn:MultiInstanceLoopCharacteristics'&&!bo.triggeredByEvent)
          return multi(ctx,loop,enter.bind(this));
        if(loop?.$type!=='bpmn:StandardLoopCharacteristics'||bo.triggeredByEvent) return enter.call(this,ctx);
        let s=pending.get(scope); pending.delete(scope);
        if(!s){
          const box=openWindow(ctx.element);
          s={box,before:!!loop.testBefore,kind:behavior===sub?'subprocess':'task',id:++serial,label:bo.name||element.id,done:0,started:0,max:Number(loop.loopMaximum)||0,condition:loop.loopCondition?.body?.trim()};
        }
        s.lastEnd=null; s.results=[]; states.set(scope,s); s.scope=scope;
        const start=()=>{
          render(s,'Iteration '+(++s.started)+(element.type==='bpmn:ReceiveTask'?' · Waiting for message':' in progress'));
          const entered=enter.call(this,ctx);
          if(element.type==='bpmn:ReceiveTask' && s.done>0 && !s.waiting){
            render(s,'Iteration '+s.done+' complete · Waiting for next message',()=>{
              const subscription=sim.findSubscriptions({scope,element}).find(sub=>sub.event.type==='message');
              if(!subscription) return;
              // Finish at the last completed receive without fabricating a delivery.
              subscription.remove();
              closeWindow(s.box);
              originalExit({scope,element});
            },true);
          }
          return entered;
        };
        if(loop.testBefore && !s.started) return render(s,'Check before starting',yes=>{
          if(yes) return start();
          closeWindow(s.box); originalExit(ctx);
        });
        return start();
      };
    }
    // Carry the iteration state through the simulator queue, separately for each token.
    const originalExit=sim.exit.bind(sim), originalActivityExit=activity.exit;
    activity.exit=function(ctx){
      const item=members.get(ctx.scope);
      // A subprocess completes through the engine after all its inner paths finish.
      // Count here, in queue order, to release just one outgoing flow.
      if(item && item.g.element.type==='bpmn:SubProcess' && !item.g.closed &&
          ctx.scope.active && !ctx.scope.failed){
        if(item.done) return;
        item.done=true;
        item.g.done++;
      }
      if(item && item.done){
        const g=item.g;
        if(g.done<g.total){
          if(g.sequential) spawnMember(g);
          else drawBatch(g);
          return;
        }
        drawBatch(g); closeBatch(g);
      }
      if(!repeat.has(ctx.scope)) return originalActivityExit.call(this,ctx);
      const next=sim.enter({element:ctx.element,scope:ctx.scope.parent});
      pending.set(next,states.get(ctx.scope));
    };
    sim.exit=function(ctx){
      const {scope}=ctx,s=states.get(scope);
      const item=members.get(scope);
      if(item && item.g.element.type!=='bpmn:SubProcess' && !item.g.closed && !scope.failed && scope.active){
        item.exit=ctx;
        drawBatch(item.g);
        return;
      }
      if(!s||scope.failed||!scope.active) return originalExit(ctx);
      if(s.waiting) return;
      s.waiting=true; s.done++;
      loopDecision(s,ctx);
    };
    function loopDecision(s,ctx){
      const {scope}=ctx;
      const finish=yes=>{
        clearMarker(scope);
        s.waiting=false;
        if(yes) repeat.add(scope);
        else closeWindow(s.box);
        originalExit(ctx);
      };
      if(s.max && s.done>=s.max) return finish(false);
      hold(s);
      const status='Iteration '+s.done+' complete';
      render(s,status,yes=>yes?returnToken(s,()=>finish(true)):finish(false));
    }
    wrap(activity); wrap(sub);
    // Receive tasks subscribe through the catch-event handler, bypassing ActivityBehavior.enter.
    const catchBehavior=injector.get('intermediateCatchEventBehavior',false);
    if(catchBehavior) wrap(catchBehavior);
    sim.on('reset',reset);
    sim.on('tick',()=>{
      for(const [scope,s] of pending) if(scope.destroyed) pending.delete(scope);
    });
  }
  Monitor.$inject=['injector','canvas','eventBus'];
  (window.plugins ||= []).push({type:'bpmn.modeler.additionalModules',plugin:{
    __init__:['standardLoopMonitor'],standardLoopMonitor:['type',Monitor]
  }});
})();
