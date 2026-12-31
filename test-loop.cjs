const assert=require('node:assert/strict'),fs=require('fs');
const src=fs.readFileSync(process.argv[2],'utf8');
const load=new Function('return '+src.slice(0,src.lastIndexOf('let __webpack_exports__ = {};'))+'return __webpack_require__; })()')();
const mod=k=>load('./node_modules/bpmn-js-token-simulation/lib/simulator/'+k+'.js').default;
class El{
 children=[];appendChild(x){this.children.push(x)} prepend(x){this.children=this.children.filter(y=>y!==x);this.children.unshift(x)}
 contains(x){return this.children.includes(x)}replaceChildren(){this.children=[]}style={}; addEventListener(){}
}
const frames=new Map();let frameId=0;
global.requestAnimationFrame=f=>{frames.set(++frameId,f);return frameId};
global.cancelAnimationFrame=i=>frames.delete(i);
function advance(ms){for(const [i,f] of [...frames]){frames.delete(i);f(performance.now()+ms)}}
El.prototype.setAttribute=function(k,v){this[k]=v};
El.prototype.remove=function(){this.removed=true};
El.prototype.getTotalLength=()=>500;
El.prototype.getPointAtLength=l=>({x:600-l,y:100});
global.window={};global.document={createElement:()=>new El(),createElementNS:()=>new El()};
require('./client.js');
const root=new El(),listeners={},bus={on(keys,fn){for(const k of [].concat(keys))(listeners[k]??=[]).push(fn)},fire(k,x){for(const f of listeners[k]||[])f(x)}};
let id=0;
const badges=new Set();
const toolbar=new El();
const deps={tokenSimulationPalette:{container:toolbar},overlays:{add(e,type,o){
 o.element=e;o.type=type;
 o.html.closest=selector=>{assert.equal(selector,'.djs-overlay');return {style:{setProperty:(...args)=>{o.visibility=args}}}};
 badges.add(o);return o},remove(o){assert.ok(badges.delete(o))}},scopeIds:{next:()=>++id},eventBus:bus,elementRegistry:[]};
const injector=deps.injector={get:k=>deps[k]};
const sim=deps.simulator=new (mod('Simulator'))(injector,bus,[]);
const build=(name,...args)=>deps[name[0].toLowerCase()+name.slice(1)]=new (mod('behaviors/'+name))(sim,...args);
const scope=build('ScopeBehavior'),activity=build('ActivityBehavior',scope,{registerCompensation(){}});
const sub=build('SubProcessBehavior',activity,scope,{},[]);
build('EndEventBehavior',scope,{enter(ctx){sim.exit(ctx)}});
const layer=new El();
deps.animation={_getGroup:()=>layer,_createTokenGfx:g=>{const t=new El();g.appendChild(t);return t}};
const TriggerHandler=load('./node_modules/bpmn-js-token-simulation/lib/features/context-pads/handler/TriggerHandler.js').default;
let subscriptions=[],delivered;
const trigger=new TriggerHandler({findSubscriptions:()=>subscriptions,trigger:c=>{delivered=c}},s=>s);
deps.contextPads={_handlers:[{handler:trigger}],_scopeFilter:{isShown:s=>!s.hidden}};
const flows=[];deps.elementRegistry.getAll=()=>flows;const messageBehavior=build('MessageFlowBehavior');
let delayFlight=false;
const flightCallbacks=[];
const AnimatedFlow=load('./node_modules/bpmn-js-token-simulation/lib/animation/behaviors/AnimatedMessageFlowBehavior.js').default;
messageBehavior._animation={animate(flow,scope,done){if(delayFlight) flightCallbacks.push(done);else done()}};
messageBehavior.signal=AnimatedFlow.prototype.signal;
build('IntermediateCatchEventBehavior',activity);build('IntermediateThrowEventBehavior',activity,{get:()=>null});new window.plugins[0].plugin.standardLoopMonitor[1](injector,deps.testCanvas={getContainer:()=>root},bus);
const el=(type,props={})=>({id:'id'+(++id),type,incoming:[],outgoing:[],di:{isExpanded:true},businessObject:{$instanceOf:k=>k===type,...props}});
const parent=sim.createScope({element:el('bpmn:Process')});parent.start();
root.clientWidth=1280;root.clientHeight=800;
El.prototype.offsetWidth=300;El.prototype.offsetHeight=215;
deps.testCanvas.viewbox=()=>({x:0,y:0,scale:1});
const panels=()=>root.children.filter(n=>!n.removed && n.children[0]?.textContent==='Loop Control');
const panel=()=>panels().at(-1);
const click=i=>panel().children[1].children.filter(x=>x.onclick)[i].onclick();
let exits=0;sim.registerBehavior('bpmn:SequenceFlow',{enter(){exits++}});
function run(type,attrs={}){
 const x=el(type,{loopCharacteristics:{$type:'bpmn:StandardLoopCharacteristics',...attrs}});
 Object.assign(x,{x:480,y:160,width:120,height:80});
 if(type==='bpmn:SubProcess'){
   const child=el('bpmn:EndEvent',{name:'Opnieuw'});child.parent=x;
   Object.assign(x,{di:{isExpanded:true},y:0,height:220});
   Object.assign(child,{x:582,y:82,width:36,height:36});
   const start=Object.assign(el('bpmn:StartEvent'),{x:82,y:82,width:36,height:36});
   x.children=[child,start]; sub._findStarts=()=>[child];
 }
 x.outgoing.push(el('bpmn:SequenceFlow'));sim.enter({scope:parent,element:x});
}
assert.equal(panels().length,0);
run('bpmn:Task',{loopCondition:{body:'uitkomst = "Rejected"'}});
assert.ok(panel().children[1].children.some(n=>n.textContent==='Repeat While Result = "Rejected"'));
assert.deepEqual(panel().children[1].children.slice(-3).map(n=>n.textContent),['Should the task be repeated?','Repeat','Finish']);
const taskGroup=layer.children.at(-1);
assert.equal(taskGroup.children[0].transform,'translate(590 190)');
click(0);
assert.match(taskGroup.children[1].d,/^M 600 200 C .*600 124 H 480 C .*480 200$/);
assert.equal(taskGroup.children[1]['stroke-dasharray'],'5 6');
assert.equal(exits,0);
advance(2000);assert.ok(taskGroup.removed);
panel().getBoundingClientRect=()=>({top:0,left:300,right:700,bottom:175});
const taskCanvas=deps.testCanvas;
taskCanvas.getGraphics=()=>({getBoundingClientRect:()=>({left:480,right:600,top:160,bottom:240,height:80})});
root.getBoundingClientRect=()=>({bottom:700});
click(0);assert.match(layer.children.at(-1).children[1].d,/600 276 H 480/);
advance(2000);assert.equal(exits,0);click(1);assert.equal(exits,1);
assert.ok(layer.children.at(-1).removed);assert.equal(frames.size,0);
assert.equal(panels().length,0);
run('bpmn:UserTask',{testBefore:true});
assert.deepEqual(panel().children[1].children.slice(-3).map(n=>n.textContent),['While · Check before each iteration','Start','Skip']);
click(1);assert.equal(exits,2);
run('bpmn:SubProcess',{loopMaximum:2});assert.ok(panel().children[1].children.some(n=>n.textContent.includes("Opnieuw")));assert.equal(panel().children[1].children.at(-3).textContent,'Should the subprocess be repeated?');
assert.ok(panel().children[1].children.some(n=>n.textContent==='Do While · Check after each iteration'));
const group=layer.children.at(-1),token=group.children[0];
assert.equal(token.transform,'translate(590 90)');
click(0);assert.equal(exits,2);
assert.match(group.children[1].d,/M 600 100.*V 100$/);
bus.fire('tokenSimulation.pauseSimulation');advance(500);assert.equal(token.transform,'translate(590 90)');
bus.fire('tokenSimulation.playSimulation');advance(1100);assert.equal(exits,2);
advance(2500);assert.equal(token.transform,'translate(90 90)');assert.ok(group.removed);assert.equal(exits,3);
run('bpmn:SubProcess');click(1);assert.equal(exits,4);assert.ok(layer.children.at(-1).removed);
run('bpmn:SubProcess');click(0);assert.equal(frames.size,1);
bus.fire('tokenSimulation.resetSimulation');assert.equal(panels().length,0);assert.equal(frames.size,0);assert.ok(layer.children.at(-1).removed);
console.log('OK');
const mi={$type:'bpmn:MultiInstanceLoopCharacteristics',loopCardinality:{body:'3'}};
const card=()=>panel().children[1];
const buttons=()=>card().children.filter(n=>n.textContent==='Complete one');
const summary=()=>card().children[2].textContent;
for(const kind of ['bpmn:Task']){
  for(const isSequential of [true,false]){
    const before=exits;
    run(kind,{...mi,isSequential});
    assert.equal(card().children.find(n=>n.type==='number').value,'3');
    const change=s=>card().children.find(n=>n.textContent===s).onclick();
    change('+');assert.equal(card().children.find(n=>n.type==='number').value,'4');
    change('−');assert.equal(card().children.find(n=>n.type==='number').value,'3');
    change('Start');
    assert.equal([...badges][0].html.children[0].textContent,'0 / 3 complete'+(isSequential?'':' · 3 active'));
    assert.equal(buttons().length,1);
    if(!isSequential) assert.equal(buttons()[0].style.cssFloat,'right');
    const old=buttons().at(-1);
    old.onclick();old.onclick();
    assert.equal([...badges][0].html.children[0].textContent,'1 / 3 complete'+(isSequential?'':' · 2 active'));
    assert.match([...badges][0].html.children[1].children[0].style.cssText,/width:33/);
    assert.equal(summary(),'Completed 1 / 3'+(isSequential?'':' · 2 active'));
    buttons()[0].onclick();assert.equal(exits,before);
    if(!isSequential) assert.equal(buttons()[0].style.cssFloat,'right');
    buttons()[0].onclick();assert.equal(exits,before+1);
    assert.equal(panels().length,0);
  }
}
let count=exits;
run('bpmn:Task',{...mi,loopCardinality:{body:'0'}});
card().children.find(n=>n.textContent==='Start').onclick();
assert.equal(exits,count+1);
run('bpmn:Task',{...mi,loopCardinality:{body:'= reviewers'}});
const input=card().children.find(n=>n.type==='number');
const start=card().children.find(n=>n.textContent==='Start');
input.value='-2';start.onclick();assert.equal(buttons().length,0);
input.value='2';start.onclick();assert.equal(buttons().length,1);
const stale=buttons()[0];bus.fire('tokenSimulation.resetSimulation');stale.onclick();
assert.equal(exits,count+1);
assert.equal(badges.size,0);
console.log('Multi-instance tests passed');
const startGroup=(isSequential,n)=>{
 run('bpmn:Task',{...mi,isSequential});
 const box=card();
 box.children.find(x=>x.type==='number').value=String(n);
 box.children.find(x=>x.textContent==='Start').onclick();
 return ()=>box.children.filter(x=>x.textContent==='Complete one');
};
const beforeBoth=exits;
const sequential=startGroup(true,2),parallel=startGroup(false,4);
assert.equal(panels().length,2);
const [first,second]=panels();
assert.notEqual(first.style.top,second.style.top);
const oldLeft=first.style.left;
deps.testCanvas.viewbox=()=>({x:50,y:0,scale:1});
bus.fire('canvas.viewbox.changed');
assert.notEqual(first.style.left,oldLeft);
for(let n=4;n>0;n--){assert.equal(parallel().length,1);parallel().at(-1).onclick()}
assert.equal(exits,beforeBoth+1);
assert.ok(second.removed);assert.equal(panel(),first);
assert.equal(summary(),'Completed 0 / 2');
assert.equal(sequential().length,1);
sequential()[0].onclick();sequential()[0].onclick();
assert.equal(exits,beforeBoth+2);
assert.equal(panels().length,0);
assert.ok(root.children.every(n=>n.removed));
console.log('Independent execution counts and completion order passed');

for(const mode of [true,false]){
 const initial=exits,advanceOne=startGroup(mode,100);
 for(let i=0;i<100;i++){
   assert.equal(summary(),'Completed '+i+' / 100'+(mode?'':' · '+(100-i)+' active'));
   assert.ok(card().children.length<=6);
   assert.equal(advanceOne().length,1);
   assert.equal(exits,initial);
   advanceOne()[0].onclick();
 }
 assert.equal(exits,initial+1);
 assert.equal(panels().length,0);
 assert.equal(badges.size,0);
}
console.log('Fixed-size popup passed for 100 sequential and 100 parallel executions');

for(const kind of ['bpmn:Task']){
 const before=exits;
 run(kind,{...mi,loopCardinality:{body:'100'}});
 card().children.find(n=>n.textContent==='Start').onclick();
 assert.equal(summary(),'Completed 0 / 100 · 100 active');
 const all=card().children.find(n=>n.textContent==='Complete all (100)');
 all.onclick();all.onclick();
 assert.equal(exits,before+1);
 assert.equal(panels().length,0);
 assert.equal(badges.size,0);
}
console.log('Parallel bulk completion passed for 100 tasks');
const endBehavior=deps.endEventBehavior;
const normalEnd=endBehavior.enter;
for(const isSequential of [true,false]){
 const arrivals=[];
 endBehavior.enter=ctx=>arrivals.push(ctx);
 const before=exits;
 run('bpmn:SubProcess',{...mi,isSequential});
 card().children.find(n=>n.textContent==='Start').onclick();
 assert.equal(arrivals.length,0);
 assert.equal(buttons().length,1);
 assert.equal([...badges].at(-1).html.textContent,isSequential?'1':'3');
 for(let i=1;i<=3;i++){
   const release=buttons()[0];
   if(!isSequential) assert.equal(release.style.cssFloat,'right');
   release.onclick();release.onclick();
   assert.equal(arrivals.length,1);
   assert.ok(summary().startsWith('Completed '+(i-1)+' / 3'));
   const arrived=arrivals.pop();
   sim.exit(arrived);
   assert.equal(exits,before+(i===3?1:0));
   if(i<3){
     const suffix=isSequential?'':' · '+(3-i)+' active';
     assert.equal(summary(),'Completed '+i+' / 3'+suffix);
     assert.equal([...badges][0].html.children[0].textContent,i+' / 3 complete'+suffix);
     assert.equal(arrivals.length,0);
     assert.equal(buttons().length,1);
   }
 }
 assert.equal(panels().length,0);
 assert.equal(badges.size,0);
 endBehavior.enter=normalEnd;
 run('bpmn:SubProcess',{...mi,isSequential,loopCardinality:{body:'100'}});
 card().children.find(n=>n.textContent==='Start').onclick();
 if(isSequential) for(let j=0;j<100;j++) buttons()[0].onclick();
 else card().children.find(n=>n.textContent==='Complete all (100)').onclick();
 assert.equal(exits,before+2);
 assert.equal(panels().length,0);
}
console.log('Automatic subprocess counts passed for sequential and parallel end events');
const branches=[];
endBehavior.enter=ctx=>branches.push(ctx);
run('bpmn:SubProcess',{...mi,isSequential:true,loopCardinality:{body:'2'}});
const single=sub._findStarts;
sub._findStarts=()=>[...single(),...single()];
const beforeSplit=exits;
card().children.find(n=>n.textContent==='Start').onclick();
buttons()[0].onclick();assert.equal(branches.length,2);
sim.exit(branches.shift());assert.equal(summary(),'Completed 0 / 2');
sim.exit(branches.shift());assert.equal(summary(),'Completed 1 / 2');
buttons()[0].onclick();sim.exit(branches.shift());assert.equal(summary(),'Completed 1 / 2');
sim.exit(branches.shift());assert.equal(exits,beforeSplit+1);
assert.equal(panels().length,0);
endBehavior.enter=normalEnd;
sub._findStarts=single;
console.log('Two inner branches counted once per subprocess');
const delayed=[];
activity.waitAtElement=()=>({});activity.signalOnEvent=ctx=>delayed.push(ctx);
const beforeDelay=exits;
startGroup(false,3);
assert.equal(delayed.length,3);
assert.equal(summary(),'Completed 0 / 3 · 3 active');
sim.exit(delayed[2]);sim.exit(delayed[0]);
card().children.find(n=>n.textContent==='Complete ready (2)').onclick();
assert.equal(exits,beforeDelay);
assert.equal(summary(),'Completed 2 / 3 · 1 active');
sim.exit(delayed[1]);buttons()[0].onclick();
assert.equal(exits,beforeDelay+1);
sim.registerBehavior('bpmn:Task',activity);
console.log('Out-of-order parallel arrivals and single outgoing token passed');
delete activity.waitAtElement;
delete activity.signalOnEvent;
delete sub._findStarts;
build('StartEventBehavior',activity);
build('SequenceFlowBehavior',scope);
let passed=0,finished=0;
sim.registerBehavior('test:Exit',{enter(){finished++}});
const signal=deps.startEventBehavior.signal;
deps.startEventBehavior.signal=function(ctx){passed++;return signal.call(this,ctx)};
for(const isSequential of [true,false]){
 const host=el('bpmn:SubProcess',{loopCharacteristics:{...mi,isSequential}});
 Object.assign(host,{x:10,y:30,width:600,height:200});
 const nodes=['StartEvent','Task','Task','EndEvent'].map(k=>el('bpmn:'+k));
 host.children=nodes;
 function link(a,b){
   const f=el('bpmn:SequenceFlow');f.source=a;f.target=b;a.outgoing.push(f);b.incoming.push(f);
 }
 nodes.forEach((n,i)=>{n.parent=host;if(i)link(nodes[i-1],n)});
 link(host,el('test:Exit'));
 const prior=passed,doneBefore=finished;
 sim.enter({scope:parent,element:host});
 card().children.find(n=>n.textContent==='Start').onclick();
 assert.equal(passed,prior);
 for(let i=1;i<=3;i++){
   buttons()[0].onclick();
   assert.equal(passed,prior+i);
   assert.equal(finished,doneBefore+(i===3?1:0));
   if(i<3) assert.ok(summary().startsWith('Completed '+i+' / 3'));
 }
 assert.equal(panels().length,0);
 assert.equal(badges.size,0);
}
console.log('Inner start → two tasks → end passed in both modes');

for(const type of ['ReceiveTask','SubProcess','StartEvent','IntermediateCatchEvent','BoundaryEvent']){
 const target=el('bpmn:'+type);
 subscriptions=[{scope:{id:'one'},event:{type:'message',ref:{name:'Order <123>'}}}];
 const pad=trigger.createTriggerContextPad(target);
 assert.match(pad.html,/Receive message/);
 assert.ok(!pad.html.includes('<123>'));
 assert.match(pad.title,/Order <123>/);
 pad.action(pad.contexts());
 assert.equal(delivered.event,subscriptions[0].event);
 assert.equal(delivered.scope,subscriptions[0].scope);
}
for(const type of ['none','timer','continue','signal']){
 subscriptions=[{scope:{},event:{type}}];
 const pad=trigger.createTriggerContextPad(el('bpmn:StartEvent'));
 assert.equal(pad.title,'Trigger Event');
 assert.ok(!pad.html.includes('Receive message'));
}
console.log('Message controls and original trigger behavior passed');
function pool(){
 const host=el('bpmn:Participant');
 const instance=sim.createScope({element:host});instance.start();
 return instance;
}
const p1=pool(),p2=pool();
function task(type,p){
 const e=el('bpmn:'+type);e.parent=p.element;e.x=0;e.y=100;
 e.businessObject.get=k=>e.businessObject[k];return e;
}
function connect(a,b,message=false){
 const f=el(message?'bpmn:MessageFlow':'bpmn:SequenceFlow');
 Object.assign(f,{source:a,target:b,waypoints:[{x:0,y:0},{x:0,y:100}]});
 a.outgoing.push(f);b.incoming.push(f);if(message)flows.push(f);return f;
}
const send=task('SendTask',p1),reply=task('ReceiveTask',p1);
const receive=task('ReceiveTask',p2),answer=task('SendTask',p2);
const request=connect(send,receive,true);
connect(answer,reply,true);
connect(send,reply);connect(receive,answer);
connect(reply,el('test:Exit'));connect(answer,el('test:Exit'));
bus.fire('tokenSimulation.toggleMode',{active:true});
const modeButton=toolbar.children.at(-1);
assert.match(modeButton["aria-label"],/Buffered/);
const begin1=()=>sim.enter({scope:p1,element:send});
const begin2=()=>sim.enter({scope:p2,element:receive});
const base=finished;
request.waypoints=[{x:360,y:280},{x:360,y:530}];
begin1();
assert.equal([...badges][0].element,request);
assert.deepEqual([...badges][0].position,{left:0,top:125});
assert.deepEqual([...badges][0].visibility,['display','block','important']);
assert.equal([...badges][0].html.textContent,'✉ In buffer');
assert.equal(finished,base);
begin2();
assert.equal(frames.size,1);
advance(800);
assert.equal(finished,base+2);
assert.equal(badges.size,0);
begin2();
subscriptions=sim.findSubscriptions({element:receive});
const waitingPad=trigger.createTriggerContextPad(receive);
assert.match(waitingPad.html,/disabled.*aria-disabled/);
assert.match(waitingPad.html,/Waiting for message/);
delivered=null;waitingPad.action(subscriptions);
assert.equal(delivered,null);
assert.equal(finished,base+2);
assert.equal(badges.size,0);
begin1();
assert.equal(finished,base+4);
assert.equal(badges.size,0);
begin1();begin1();
assert.equal([...badges][0].html.textContent,'✉ In buffer × 2');
begin2();advance(800);
assert.equal([...badges][0].html.textContent,'✉ In buffer');
begin2();advance(800);
assert.equal(finished,base+8);
assert.equal(badges.size,0);
begin1();begin2();
bus.fire('tokenSimulation.resetSimulation');
assert.equal(frames.size,0);assert.equal(badges.size,0);
modeButton.onclick({stopPropagation(){}});
assert.match(modeButton["aria-label"],/Original/);
assert.match(trigger.createTriggerContextPad(receive).html,/Receive message/);
const unmatched=task('ReceiveTask',p2);
sim.signal({element:connect(send,unmatched,true)});
assert.equal(badges.size,0);
console.log('Two pools passed both orders, reply, queue depth, reset and original mode');
modeButton.onclick({stopPropagation(){}});
const catcher=task('IntermediateCatchEvent',p2);
catcher.businessObject.$instanceOf=k=>['bpmn:IntermediateCatchEvent','bpmn:CatchEvent'].includes(k);
catcher.businessObject.eventDefinitions=[{$type:'bpmn:MessageEventDefinition',$instanceOf:k=>k==='bpmn:MessageEventDefinition'}];
connect(catcher,el('test:Exit'));
const beforeCatch=finished;
sim.signal({element:connect(send,catcher,true)});
sim.enter({scope:p2,element:catcher});
assert.equal([...badges][0].html.textContent,'✉ In transit');
bus.fire('tokenSimulation.pauseSimulation');advance(800);
assert.equal(finished,beforeCatch);
bus.fire('tokenSimulation.playSimulation');advance(1600);
assert.equal(finished,beforeCatch+1);
assert.equal(badges.size,0);
console.log('Buffered message catch event, pause and resume passed');

delayFlight=true;
const fresh=task('ReceiveTask',p2);
const flow=connect(send,fresh,true);
connect(fresh,el('test:Exit'));
const priorDelivery=finished;
sim.signal({element:flow});
assert.equal([...badges][0].html.textContent,'✉ In transit');
flightCallbacks.shift()();
assert.equal([...badges][0].html.textContent,'✉ In buffer');
sim.enter({scope:p2,element:fresh});
assert.equal([...badges][0].html.textContent,'✉ In transit');
advance(800);
assert.equal(finished,priorDelivery+1);
assert.equal(badges.size,0);
console.log('Animated message flow: transit, buffer, delivery and cleanup passed');
// One receiving process, three messages, and only one reply after Finish.
const upper=pool(),lower=pool();
const tx=task('SendTask',upper),rx=task('ReceiveTask',lower);
const respond=task('SendTask',lower),ack=task('ReceiveTask',upper);
for(const t of [tx,rx]){
 t.businessObject.loopCharacteristics={$type:'bpmn:StandardLoopCharacteristics'};
 Object.assign(t,{width:100,height:80});
}
const down=connect(tx,rx,true),up=connect(respond,ack,true);
connect(tx,ack);connect(rx,respond);
connect(ack,el('test:Exit'));connect(respond,el('test:Exit'));
const beforeExchange=finished;
const control=(e,label)=>{
 const w=panels().find(p=>p.children[1].children[0].textContent.endsWith(e.id));
 assert.ok(w,'missing loop controls for '+e.type);
 return w.children[1].children.find(n=>n.textContent===label);
};
const stamp=flow=>[...badges].find(b=>b.element===flow)?.html.textContent;
sim.enter({scope:lower,element:rx});
assert.ok(!control(rx,'Repeat'));
sim.enter({scope:upper,element:tx});
assert.equal(stamp(down),'✉ In transit');
flightCallbacks.shift()();
assert.equal(stamp(down),undefined);
assert.ok(control(rx,'Repeat'));
assert.equal(stamp(up),undefined);
for(let i=0;i<2;i++){
 control(tx,'Repeat').onclick(); advance(3000);
 assert.equal(flightCallbacks.length,1);
 flightCallbacks.shift()();
}
assert.equal(stamp(down),'✉ In buffer × 2');
control(tx,'Finish').onclick();
for(let i=0;i<2;i++){
 control(rx,'Repeat').onclick();advance(3000);
 assert.equal(stamp(down),'✉ In transit');
 advance(1000);
 assert.ok(control(rx,'Repeat'));
 assert.equal(stamp(down),i===0?'✉ In buffer':undefined);
 assert.equal(stamp(up),undefined);
}
assert.match(summary(),/Completed 3/);
control(rx,'Finish').onclick();
assert.equal(stamp(up),'✉ In transit');
flightCallbacks.shift()();
assert.equal(finished,beforeExchange+2);
assert.equal(badges.size,0);
assert.equal(panels().length,0);
console.log('Three messages, one receiving process and one final reply passed');
const beforeSecond=finished;
sim.enter({scope:upper,element:tx});
assert.equal(stamp(down),'✉ In transit');
flightCallbacks.shift()();
assert.equal(stamp(down),'✉ In buffer');
sim.enter({scope:lower,element:rx});
advance(900);
assert.ok(control(rx,'Repeat'));
control(rx,'Repeat').onclick();advance(3000);
assert.ok(control(rx,'Repeat').disabled);
const expiredFinish=control(rx,'Finish');
assert.equal(stamp(down),undefined);
assert.equal(stamp(up),undefined);
control(tx,'Repeat').onclick();advance(3000);
flightCallbacks.shift()();
assert.equal(stamp(down),undefined);
control(tx,'Finish').onclick();
expiredFinish.onclick();
assert.match(summary(),/Completed 2/);
control(rx,'Finish').onclick();
flightCallbacks.shift()();
assert.equal(finished,beforeSecond+2);
assert.equal(badges.size,0);
console.log('Sender first, receiver repeats on an empty buffer and waits for next send passed');
const beforeDirectFinish=finished;
sim.enter({scope:lower,element:rx});
assert.equal(control(rx,'Finish'),undefined);
sim.enter({scope:upper,element:tx});
for(let i=1;i<=3;i++){
 flightCallbacks.shift()();
 control(rx,'Repeat').onclick();advance(3000);
 if(i<3){control(tx,'Repeat').onclick();advance(3000)}
}
control(tx,'Finish').onclick();
assert.equal(sim.findSubscriptions({element:rx}).length,1);
assert.deepEqual(card().children.slice(-3).map(n=>n.textContent),['Should the task be repeated?','Repeat','Finish']);
assert.equal(control(rx,'Repeat').disabled,true);
assert.match(summary(),/Completed 3.*Repeats 2/);
assert.equal(stamp(up),undefined);
const directFinish=control(rx,'Finish');
directFinish.onclick();directFinish.onclick();
assert.equal(sim.findSubscriptions({element:rx}).length,0);
assert.equal(stamp(up),'✉ In transit');
flightCallbacks.shift()();
assert.equal(finished,beforeDirectFinish+2);
assert.equal(badges.size,0);
assert.equal(panels().length,0);
console.log('Fourth receive cancelled after three messages, one reply and both pools finished');
