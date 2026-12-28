// 取得介面元素。
function el(id){return document.getElementById(id)}
const modal=document.querySelector('dialog')
const IDLE_MS=60_000
let lastFrame=null, gameFrame=null, held=0
let lastActivity=performance.now()
let pageFocused=document.hasFocus()
let statusVersion=''

// 背景分頁、失焦或開啟選單時不繪製遊戲畫布。
function pageActive(){
    return !document.hidden && pageFocused
}

function gameVisible(){
    return pageActive() && !modal.open
}

function renderIfVisible(){
    if(g && !document.hidden && !modal.open) render()
}

// 只有真正需要繪圖的狀態才排入下一個動畫影格。
function needsAnimation(now){
    if(!g || !gameVisible() || now-lastActivity>=IDLE_MS) return false
    return g.phase==='play' || (g.phase==='ready' && !reducedMotion.matches)
}

function stopAnimation(){
    if(gameFrame!==null) cancelAnimationFrame(gameFrame)
    gameFrame=null
    lastFrame=null
}

function syncAnimation(now=performance.now()){
    if(!needsAnimation(now)){
        stopAnimation()
        return
    }
    if(gameFrame===null) gameFrame=requestAnimationFrame(animate)
}

function noteActivity(){
    lastActivity=performance.now()
    syncAnimation(lastActivity)
}

// 顯示分數、效果與提示。
function refresh(){
    renderIfVisible()
    el('wallet').textContent=t('coins',{n:save.coins})
    el('levels').textContent=t('level',{n:stageNumber(g.world,g.local)})+' ▾'
    el('score').textContent=g.score+' / '+g.goal
    el('bar').value=Math.max(0,g.score/g.goal)
    el('pause').textContent=g.phase==='paused'?t('resume'):t('pause')
    const status=el('status')
    const effects=S.items.filter(item=>g.effects[item.id])
    const doubled=g.coinMultiplier===2
    const hint=g.phase==='play' && !effects.length && !warning
        ? (neighbors(g.head).includes(g.head+g.dir)?'hint':'blocked') : ''
    const version=JSON.stringify([locale,warning,g.phase,hint,doubled,g.collectedCoins,save.skin,g.rebirthUsed,
        Math.ceil((g.effects.rebirth || 0)/100),
        effects.map(item=>[item.id,Math.ceil(g.effects[item.id]/1000)])])
    // 倒數顯示或狀態真的改變時才重建含 Canvas 的圖示。
    if(statusVersion!==version){
        statusVersion=version
        if(warning || g.phase!=='play'){
            status.textContent=t(warning || g.phase)
        }else if(effects.length || g.collectedCoins){
            status.replaceChildren()
            for(const item of effects){
                // 復活保護不足一秒，顯示到小數第一位。
                const seconds=item.id==='star' && g.effects.rebirth && g.effects.star===g.effects.rebirth
                    ? Math.ceil(g.effects.star/100)/10
                    : Math.ceil(g.effects[item.id]/1000)
                const text=item.id==='goldRush'
                    ? t('goldTimer',{s:seconds,n:g.collectedCoins})
                    : t('seconds',{n:seconds})
                status.append(pickupLabel(item,text,pickupDescription(item)))
            }
            if(g.collectedCoins && !g.effects.goldRush){
                status.append(pickupLabel({sheet:'gold',icon:1},t('goldCount',{n:g.collectedCoins})))
            }
        }else{
            status.textContent=t(hint)
        }
        if(!warning && (g.phase==='play' || g.phase==='ready')){
            if(g.effects.rebirth || S.skins[save.skin].rebirthMs){
                const label=document.createElement('span')
                label.className='rebirthStatus'
                const key=g.effects.rebirth ? 'reborn' : g.rebirthUsed ? 'rebirthSpent' : 'rebirthReady'
                label.textContent=t(key)
                status.append(label)
            }
        }
        status.classList.toggle('goldActive',doubled && g.phase==='play' && !warning)
        if(doubled && g.phase==='play' && !warning){
            if(!effects.length && !g.collectedCoins && !S.skins[save.skin].rebirthMs) status.replaceChildren()
            status.prepend(pickupLabel(S.items.find(item=>item.id==='crownCoin'),t('coinActive')))
        }
    }
    updateGuide()

}

// 設定對話框並暫停遊戲。
function panel(title,back=true){
    resetPad()
    if(g.phase==='play') g.phase='paused'
    stopAnimation()
    stopVictory()
    clearPanelArt()
    modal.classList.remove('store','levelPicker')
    document.querySelector('h2').textContent=title
    el('content').replaceChildren()
    el('close').hidden=!back
    if(!modal.open) modal.showModal()
    refresh()
}

// 選單關閉或切換後不再持有上一張世界預覽圖。
function clearPanelArt(){
    modal.style.removeProperty('--art')
    modal.style.removeProperty('--land')
}

// 建立選單按鈕。
function button(parent,text,action,disabled=false){
    const b=document.createElement('button')
    b.textContent=text
    b.disabled=disabled
    b.onclick=action
    parent.append(b)
}

// 切換關卡與遊戲更新週期。
function launch(level){
    resetPad()
    stopAnimation()
    stopVictory()
    modal.close()
    clearPanelArt()
    start(level)
    lastActivity=performance.now()
    refresh()
    syncAnimation()
}

// 以螢幕更新節奏繪圖，只有走完一格時才結算碰撞。
function animate(now){
    gameFrame=null
    // 遊戲進行中長時間無操作也暫停，保留分數及進度。
    if(g.phase==='play' && gameVisible() && now-lastActivity>=IDLE_MS){
        g.phase='paused'
        refresh()
    }
    if(!needsAnimation(now)){
        stopAnimation()
        return
    }
    const delta=lastFrame===null?0:Math.max(0,Math.min(now-lastFrame,100))
    lastFrame=now
    if(g.hatchRemaining){
        advanceHatch(delta)
        if(!g.hatchRemaining) refresh()
        else if(!reducedMotion.matches) render()
        syncAnimation(now)
        return
    }
    const previous=g.glowTime
    g.glowTime+=delta
    if(g.phase==='ready'){
        // 準備畫面閒置 60 秒後完全停止動畫，並保留最後一幀。
        if(Math.floor(previous/42)!==Math.floor(g.glowTime/42)) render()
    }else{
        g.elapsed+=delta
        if(g.elapsed>=g.ms){
            g.elapsed-=g.ms
            update()
        }else if(g.effects.rebirth && g.elapsed>=g.effects.rebirth){
            // 在兩格之間準時收回保護，保留破殼後另外吃到的無敵星星。
            if(g.effects.star===g.effects.rebirth) g.effects.star=0
            g.effects.rebirth=0
            refresh()
        }else if(g.effects.goldRush && g.elapsed>=g.effects.goldRush){
            // 最後不足一格的時間也準時結束，暫停時不推進。
            restoreGoldDrops()
            refresh()
        }else{
            render()
        }
    }
    syncAnimation(now)
}

// 推進遊戲並處理一次性結算。
function update(){
    if(g.phase!=='play') return
    for(const o of g.objects) delete o.previous
    step()
    if(g.phase==='play'){
        planMove()
    }else{
        g.travel=0
        g.elapsed=0
    }
    refresh()
    if(g.phase==='lost'||g.phase==='won'){
        const won=g.phase==='won'
        panel(t(won?'win':'lose',{n:g.earned}),false)
        if(won) celebrate()
        if(g.coinMultiplier===2 || g.collectedCoins){
            const base=won ? S.reward : S.lossReward
            const bonus=g.coinMultiplier===2 ? ' × 2' : ''
            const message=g.collectedCoins
                ? t('goldPaid',{base,n:g.collectedCoins,value:g.goldValue,bonus,total:g.earned})
                : t('coinPaid',{n:base,total:g.earned})
            const icon=g.coinMultiplier===2
                ? S.items.find(item=>item.id==='crownCoin')
                : {sheet:'gold',icon:1}
            const receipt=pickupLabel(icon,message)
            receipt.classList.add('coinReceipt')
            el('content').append(receipt)
        }
        if(won && g.level<worlds.length) button(el('content'),t('next'),()=>launch(g.level+1))
        button(el('content'),t('retry'),()=>launch(g.level))
        button(el('content'),t('choose'),choose)
        button(el('content'),t('shop'),shop)
    }
}

// 暫停或繼續。
function toggle(){
    resetPad()
    if(g.phase==='play') g.phase='paused'
    else if(g.phase==='paused'){
        g.phase='play'
        lastActivity=performance.now()
    }
    refresh()
    syncAnimation()
}

el('pause').onclick=toggle
el('shop').onclick=shop
el('levels').onclick=choose
el('close').onclick=()=>modal.close()
modal.onclose=()=>{
    if(modal.open) return
    stopVictory()
    clearPanelArt()
    modal.classList.remove('store','levelPicker')
    el('content').replaceChildren()
    if(['won','lost'].includes(g.phase)) launch(g.level)
    else{
        noteActivity()
        refresh()
    }
}

// 失焦及切換分頁時取消所有動畫，回來後不補跑離開期間的時間。
function suspendPage(){
    resetPad()
    stopAnimation()
    pauseVictory()
    if(g.phase==='play'){
        g.phase='paused'
        refresh()
    }
}
function resumePage(){
    if(!pageActive()) return
    noteActivity()
    if(!modal.open) refresh()
    else if(modal.classList.contains('store')) drawShop()
    resumeVictory()
}
window.addEventListener('blur',()=>{
    pageFocused=false
    suspendPage()
})
window.addEventListener('focus',()=>{
    pageFocused=true
    resumePage()
})
document.addEventListener('visibilitychange',()=>{
    if(document.hidden) suspendPage()
    else{
        pageFocused=document.hasFocus()
        resumePage()
    }
})
// pointermove 也算有操作，但不重建 UI，且永遠只會有一個遊戲動畫。
window.addEventListener('pointerdown',noteActivity,{passive:true})
window.addEventListener('pointermove',noteActivity,{passive:true})
window.onkeydown=e=>{
    noteActivity()
    if(e.target===el('language')) return
    if(modal.open) return
    const i=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key)
    if(i>=0){
        e.preventDefault()
        if(!e.repeat){
            steer(directions[i])
            syncAnimation()
        }
    }else if(e.key==='Escape') toggle()
}
const pad=el('pad')
let controlPointer=null

// 只攔截地圖與搖桿的長按選單與選取，不影響說明區捲動。
function preventPadDefault(event){
    if(event.cancelable) event.preventDefault()
}

// 以第一指的起點決定操作方式，跨出原本的區域也不切換。
function beginPad(event){
    if(event.button!==0) return
    preventPadDefault(event)
    if(controlPointer || modal.open || !['ready','play'].includes(g.phase)) return
    const surface=event.currentTarget
    surface.setPointerCapture(event.pointerId)
    controlPointer={id:event.pointerId,surface,x:event.clientX,y:event.clientY}
    if(surface===pad) drag(event)
}

// 每次辨識方向後重設起點，長滑後只需短滑就能再次轉彎。
function swipeMap(event){
    const dx=event.clientX-controlPointer.x
    const dy=event.clientY-controlPointer.y
    const x=Math.abs(dx), y=Math.abs(dy)
    if(Math.max(x,y)<S.swipe.distance) return
    if(Math.max(x,y)<Math.min(x,y)*S.swipe.axisRatio) return
    const direction=x>y ? Math.sign(dx) : Math.sign(dy)*W
    controlPointer.x=event.clientX
    controlPointer.y=event.clientY
    if(held===direction) return
    held=direction
    steer(direction)
    noteActivity()
}

// 依起手區域分流，搖桿以圓心為原點，地圖以最近一次滑動位置為原點。
function drag(e){
    if(e.pointerId!==controlPointer?.id || !controlPointer.surface.hasPointerCapture(e.pointerId)) return
    if(controlPointer.surface===canvas) return swipeMap(e)
    const r=pad.getBoundingClientRect()
    const x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2
    const distance=Math.hypot(x,y)
    const scale=Math.min(1,r.width*.25/Math.max(distance,1))
    el('stick').style.transform='translate('+x*scale+'px,'+y*scale+'px)'
    held=distance<9?0:Math.abs(x)>Math.abs(y)?Math.sign(x):Math.sign(y)*W
    if(held){
        steer(held)
        noteActivity()
    }
}

// 放手、觸控中斷或視窗失焦時讓搖桿回中，小蛇仍沿原方向前進。
function resetPad(){
    controlPointer=null
    held=0
    el('stick').style.transform=''
}

// 忽略其他手指的放開事件，避免正在拖曳的搖桿跳回中心。
function endPad(event){
    if(event.pointerId!==controlPointer?.id) return
    // 快速短滑可能只收到起點與終點，取消事件則不採用終點。
    if(event.type==='pointerup' && controlPointer.surface===canvas) swipeMap(event)
    resetPad()
}

for(const surface of [pad,canvas]){
    surface.onselectstart=preventPadDefault
    surface.oncontextmenu=preventPadDefault
    surface.onpointerdown=beginPad
    surface.onpointermove=drag
    surface.onpointerup=endPad
    surface.onpointercancel=endPad
    surface.onlostpointercapture=endPad
}


// 鎖定狀態只套用於目前頁面，切換語言或換關時保留。
function updatePageLock(){
    const locked=document.documentElement.classList?.contains('pageLocked') ?? false
    const button=el('pageLock')
    button.textContent=locked?'🔒':'🔓'
    button.setAttribute('aria-pressed',String(locked))
    button.setAttribute('aria-label',t('pageLock'))
    button.title=t(locked?'pageUnlock':'pageLock')
}

// 僅鎖定外層頁面，選關、工坊和道具指南仍可捲動。
el('pageLock').onclick=function togglePageLock(){
    const locked=document.documentElement.classList.toggle('pageLocked')
    if(locked) window.scrollTo(0,0)
    updatePageLock()
}

atlas.onload=()=>{
    refresh()
    if(pageActive() && modal.open && modal.classList.contains('store')) drawShop()
}
reducedMotion.addEventListener('change',()=>{
    refresh()
    syncAnimation()
    if(reducedMotion.matches) resumeVictory()
})
// 切換本頁音效，換關與重玩時保留目前選擇。
el('soundToggle').onclick=function toggleSound(){
    soundEnabled=!soundEnabled
    this.textContent=soundEnabled?'🔊':'🔇'
    this.setAttribute('aria-pressed',String(soundEnabled))
    if(soundEnabled) enableSound()
}

initLanguages()
launch(save.unlocked)

