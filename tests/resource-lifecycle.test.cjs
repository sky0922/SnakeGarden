// Run with: node --test tests/resource-lifecycle.test.cjs
// A deterministic browser-API test double executes the actual game scripts.
// Canvas calls are counted, not rasterized; this does not measure browser GPU/RAM.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')
const root=path.join(__dirname,'..')
const scripts=['languages','i18n','settings','effects','game','garden','pickups','render','shop','levels','victory','ui']

function boot({reduced=false,focused=true}={}){
    let now=0, id=0, rafRuns=0, renderCalls=0, drawingCalls=0, canvases=0, focus=focused
    const pending=new Map(), nodes=new Map(), images=[]
    function events(target={}){
        const listeners=new Map()
        target.addEventListener=(name,cb)=>{
            const list=listeners.get(name)||[]
            list.push(cb);listeners.set(name,list)
        }
        target.emit=(name,event={})=>{
            for(const cb of listeners.get(name)||[]) cb(event)
            target['on'+name]?.(event)
        }
        return target
    }
    function pen(){
        let depth=0
        return new Proxy({}, {get(o,k){
            if(k in o) return o[k]
            if(k==='save')return ()=>depth++
            if(k==='restore')return ()=>{assert(depth>0);depth--}
            if(k==='measureText')return x=>({width:String(x).length*12})
            if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop(){}})
            return ()=>drawingCalls++
        }})
    }
    const closeEvents=[]
    function node(tag='div'){
        const c=tag==='canvas'?pen():null
        if(c)canvases++
        const classes=new Set(), props=new Map()
        return events({tag, width:0,height:0,textContent:'',children:[],dataset:{},open:false,hidden:false,
            style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k),getPropertyValue:k=>props.get(k)},
            classList:{add:(...a)=>a.forEach(x=>classes.add(x)),remove:(...a)=>a.forEach(x=>classes.delete(x)),
                contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
            content:{cloneNode:()=>node()},getContext:()=>c,
            replaceChildren(...a){this.children=a},append(...a){this.children.push(...a)},prepend(...a){this.children.unshift(...a)},
            add(a){this.children.push(a)},setAttribute(){},querySelectorAll(){return []},blur(){},
            close(){if(this.open){this.open=false;closeEvents.push(()=>this.onclose?.())}},
            showModal(){this.open=true},getBoundingClientRect(){return {left:0,top:0,width:160,height:160}},
            hasPointerCapture(){return true},setPointerCapture(){}
        })
    }
    const elem=k=>{if(!nodes.has(k))nodes.set(k,node(['victory','portrait','main-canvas'].includes(k)?'canvas':'div'));return nodes.get(k)}
    const device=events({matches:reduced})
    const document=events({hidden:false,baseURI:'https://example.com/SnakeGarden/index.html',hasFocus:()=>focus,
        createElement:node,getElementById:elem,querySelector:x=>x==='canvas'?elem('main-canvas'):x==='dialog'?elem('dialog'):elem(x),
        querySelectorAll:()=>[],documentElement:{},activeElement:elem('active')})
    const window=events()
    const sandbox={console,URL,document,window,performance:{now:()=>now},localStorage:{getItem(){return null},setItem(){}},
        Image:class{constructor(){this.width=this.naturalWidth=1254;this.height=this.naturalHeight=1254;images.push(this)}
            removeAttribute(k){if(k==='src'){this.src='';this.naturalWidth=0;this.naturalHeight=0}}},
        matchMedia:()=>device,Option:class{},
        requestAnimationFrame:cb=>{pending.set(++id,cb);return id},cancelAnimationFrame:k=>pending.delete(k),
        recordRender:()=>renderCalls++}
    vm.createContext(sandbox)
    const run=code=>vm.runInContext(code,sandbox)
    for(const f of scripts)run(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'))
    run('const trackedRender=render; render=function(){recordRender();trackedRender()}')
    function flushClose(){while(closeEvents.length)closeEvents.shift()()}
    function tick(ms){
        now+=ms;flushClose()
        for(const [key,cb] of [...pending]){
            if(!pending.delete(key))continue
            rafRuns++;cb(now)
        }
        assert(pending.size<=1,'game and victory animation must never stack')
    }
    function advance(ms){
        const end=now+ms
        while(now<end && pending.size)tick(Math.min(1000/60,end-now))
        if(now<end){now=end;flushClose()}
    }
    function key(k){window.emit('keydown',{key:k,target:elem('active'),repeat:false,preventDefault(){}})}
    function hide(){document.hidden=true;document.emit('visibilitychange')}
    function show(){document.hidden=false;document.emit('visibilitychange')}
    function blur(){focus=false;window.emit('blur')}
    function refocus(){focus=true;window.emit('focus')}
    function motion(matches){device.matches=matches;device.emit('change')}
    return {run,advance,tick,key,hide,show,blur,refocus,motion,window,document,images,elem,flushClose,
        count:()=>({pending:pending.size,rafRuns,renderCalls,drawingCalls,canvases}),
        phase:()=>run('g.phase')}
}

test('ready: 60 seconds idle stops all RAF and full-map rendering for eight simulated hours; input wakes',()=>{
    const h=boot()
    assert.equal(h.phase(),'ready')
    h.advance(59_000)
    assert.equal(h.count().pending,1)
    assert(h.count().renderCalls>1300)
    h.advance(1001)
    assert.equal(h.count().pending,0)
    const before=h.count()
    h.advance(8*60*60*1000)
    assert.deepEqual(h.count(),before)
    assert.equal(h.phase(),'ready')
    h.window.emit('pointermove')
    assert.equal(h.count().pending,1)
    h.advance(150)
    assert(h.count().renderCalls>before.renderCalls)
    h.key('ArrowRight')
    assert.equal(h.phase(),'play')
    assert.equal(h.count().pending,1)
})

test('repeated activity never duplicates RAF; pause and resume schedule exactly one',()=>{
    const h=boot()
    for(let i=0;i<200;i++)h.window.emit('pointermove')
    assert.equal(h.count().pending,1)
    h.key('ArrowRight')
    h.run('toggle()')
    assert.equal(h.phase(),'paused')
    assert.equal(h.count().pending,0)
    const before=h.count()
    h.advance(60*60*1000)
    assert.deepEqual(h.count(),before)
    h.run('toggle()')
    assert.equal(h.phase(),'play')
    assert.equal(h.count().pending,1)
})

test('playing without input for 60 seconds pauses without losing state',()=>{
    const h=boot()
    h.key('ArrowRight')
    // Jump straight to the idle deadline before any collision can finish this round.
    const score=h.run('g.score'),head=h.run('g.head')
    h.tick(60_001)
    assert.equal(h.phase(),'paused')
    assert.equal(h.run('g.score'),score)
    assert.equal(h.run('g.head'),head)
    assert.equal(h.count().pending,0)
    h.run('toggle()')
    h.tick(16)
    assert.equal(h.run('g.head'),head)
})

test('hidden/blurred ready and play states: callbacks stop, play stays paused until user resumes',()=>{
    const h=boot()
    h.hide()
    assert.equal(h.count().pending,0)
    const before=h.count()
    h.advance(8*60*60*1000)
    assert.deepEqual(h.count(),before)
    h.show()
    assert.equal(h.phase(),'ready')
    assert.equal(h.count().pending,1)
    h.key('ArrowRight')
    const score=h.run('g.score')
    h.blur()
    assert.equal(h.phase(),'paused')
    assert.equal(h.count().pending,0)
    h.advance(8*60*60*1000)
    h.refocus()
    assert.equal(h.phase(),'paused')
    assert.equal(h.run('g.score'),score)
    assert.equal(h.count().pending,0)
    h.run('toggle()')
    assert.equal(h.count().pending,1)
})

test('shop and level menu stop ready/play rendering; closing releases previews and wakes ready only',()=>{
    const h=boot()
    h.run('choose()')
    assert.equal(h.phase(),'ready')
    assert.equal(h.count().pending,0)
    assert(h.elem('dialog').style.getPropertyValue('--art'))
    const before=h.count()
    h.advance(8*60*60*1000)
    assert.deepEqual(h.count(),before)
    h.run('modal.close()')
    h.flushClose()
    assert.equal(h.elem('dialog').style.getPropertyValue('--art'),undefined)
    assert.equal(h.count().pending,1)
    h.key('ArrowRight')
    h.run('shop()')
    assert.equal(h.phase(),'paused')
    assert.equal(h.count().pending,0)
    h.run('modal.close()')
    h.flushClose()
    assert.equal(h.phase(),'paused')
    assert.equal(h.count().pending,0)
})

test('reduced motion and initial unfocused window: ready stays static, gameplay still starts',()=>{
    const h=boot({reduced:true,focused:false})
    assert.equal(h.count().pending,0)
    h.refocus()
    assert.equal(h.count().pending,0)
    h.motion(false)
    assert.equal(h.count().pending,1)
    h.motion(true)
    assert.equal(h.count().pending,0)
    h.key('ArrowRight')
    assert.equal(h.phase(),'play')
    assert.equal(h.count().pending,1)
})

test('preview does not grow game image cache; gameplay LRU retains at most three and cancels stale loads',()=>{
    const h=boot()
    const initial=h.run('worldSheets.get(g.world)')
    h.run('choose(); for(let i=0;i<S.worlds.length;i++) showWorld(i)')
    assert.equal(h.run('worldSheets.size'),1)
    assert.equal(h.run('worldSheets.get(g.world)'),initial)
    h.run('modal.close()');h.flushClose()
    h.run('for(const world of S.worlds) launch(worlds.indexOf(world)+1)')
    assert.equal(h.run('worldSheets.size'),3)
    assert(h.run('worldSheets.has(g.world)'))
    assert.equal(initial.onload,null)
    assert.equal(initial.src,'')
    assert.equal(h.count().pending,1)
    const final=h.run('worldSheets.get(g.world)')
    h.run('launch(worlds.indexOf(g.world)+1)')
    assert.equal(h.run('worldSheets.get(g.world)'),final)
})

test('victory animation pauses hidden, resumes without elapsed-time jump and stops after completion',()=>{
    const h=boot()
    h.run("g.phase='won'; panel(t('win'),false); celebrate()")
    assert.equal(h.count().pending,1)
    h.advance(1000)
    const elapsed=h.run('victoryElapsed')
    h.hide()
    assert.equal(h.count().pending,0)
    const before=h.count()
    h.advance(8*60*60*1000)
    assert.deepEqual(h.count(),before)
    h.show()
    assert.equal(h.count().pending,1)
    h.tick(16)
    assert.equal(h.run('victoryElapsed'),elapsed)
    h.advance(5000)
    assert.equal(h.count().pending,0)
    assert.equal(h.run('victoryDraw'),null)
    h.run('launch(1)');h.flushClose()
    assert.equal(h.count().pending,1)
    assert.equal(h.phase(),'ready')
})

test('dynamic status only allocates new canvas icons when visible status changes',()=>{
    const h=boot()
    h.run("g.phase='play'; g.effects.star=4500; refresh()")
    const before=h.count().canvases
    h.run('for(let i=0;i<30;i++) refresh()')
    assert.equal(h.count().canvases,before)
    h.run('g.effects.star=3500; refresh()')
    assert.equal(h.count().canvases,before+1)
})
