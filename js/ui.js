// 取得介面元素。
function el(id){return document.getElementById(id)}
const modal=document.querySelector('dialog')
let lastFrame=0, held=0

// 顯示分數、效果與提示。
function refresh(){
    render()
    el('wallet').textContent=t('coins',{n:save.coins})
    el('levels').textContent=t('level',{n:stageNumber(g.world,g.local)})+' ▾'
    el('score').textContent=g.score+' / '+g.goal
    el('bar').value=Math.max(0,g.score/g.goal)
    el('pause').textContent=g.phase==='paused'?t('resume'):t('pause')
    const status=el('status')
    const effects=S.items.filter(item=>g.effects[item.id])
    if(warning || g.phase!=='play'){
        status.textContent=t(warning || g.phase)
    }else if(effects.length){
        status.replaceChildren()
        for(const item of effects){
            const seconds=Math.ceil(g.effects[item.id]/1000)
            status.append(pickupLabel(item,t('seconds',{n:seconds}),t(item.id)))
        }
    }else{
        status.textContent=t(neighbors(g.head).includes(g.head+g.dir)?'hint':'blocked')
    }
    const doubled=g.coinMultiplier===2
    status.classList.toggle('goldActive',doubled && g.phase==='play' && !warning)
    if(doubled && g.phase==='play' && !warning){
        if(!effects.length) status.replaceChildren()
        status.prepend(pickupLabel(S.items.find(item=>item.id==='crownCoin'),t('coinActive')))
    }
    updateGuide()

}

// 設定對話框並暫停遊戲。
function panel(title,back=true){
    if(g.phase==='play') g.phase='paused'
    stopVictory()
    modal.classList.remove('store','levelPicker')
    document.querySelector('h2').textContent=title
    el('content').replaceChildren()
    el('close').hidden=!back
    if(!modal.open) modal.showModal()
    refresh()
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
    stopVictory()
    modal.close()
    lastFrame=0
    start(level)
    refresh()
}

// 以螢幕更新節奏繪圖，只有走完一格時才結算碰撞。
function animate(now){
    requestAnimationFrame(animate)
    const delta=lastFrame?Math.min(now-lastFrame,100):0
    lastFrame=now
    if(g.phase!=='play' && g.phase!=='ready') return
    const previous=g.glowTime
    g.glowTime+=delta
    // 等待出發時只以每秒約 24 次更新光暈，不推進遊戲。
    if(g.phase==='ready'){
        if(!reducedMotion.matches && Math.floor(previous/42)!==Math.floor(g.glowTime/42)) render()
        return
    }
    g.elapsed+=delta
    if(g.elapsed>=g.ms){
        g.elapsed-=g.ms
        update()
    }else{
        render()
    }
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
        if(g.coinMultiplier===2){
            const message=t('coinPaid',{n:won?S.reward:S.lossReward,total:g.earned})
            const receipt=pickupLabel(S.items.find(item=>item.id==='crownCoin'),message)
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
    if(g.phase==='play') g.phase='paused'
    else if(g.phase==='paused') g.phase='play'
    refresh()
}

el('pause').onclick=toggle
el('shop').onclick=shop
el('levels').onclick=choose
el('close').onclick=()=>modal.close()
modal.onclose=()=>{
    if(!modal.open) stopVictory()
    if(!modal.open && ['won','lost'].includes(g.phase)) launch(g.level)
}
window.onblur=()=>{
    if(g.phase==='play') toggle()
}
window.onkeydown=e=>{
    if(e.target===el('language')) return
    if(modal.open) return
    const i=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key)
    if(i>=0){
        e.preventDefault()
        if(!e.repeat) steer(directions[i])
    }else if(e.key==='Escape') toggle()
}
const pad=el('pad')

// 依搖桿偏移量選擇最接近的方向。
function drag(e){
    if(!pad.hasPointerCapture(e.pointerId)) return
    const r=pad.getBoundingClientRect()
    const x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2
    const distance=Math.hypot(x,y)
    const scale=Math.min(1,r.width*.25/Math.max(distance,1))
    el('stick').style.transform='translate('+x*scale+'px,'+y*scale+'px)'
    held=distance<9?0:Math.abs(x)>Math.abs(y)?Math.sign(x):Math.sign(y)*W
    if(held) steer(held)
}
pad.onpointerdown=e=>{
    pad.setPointerCapture(e.pointerId)
    drag(e)
}
pad.onpointermove=drag
pad.onlostpointercapture=()=>{
    held=0
    el('stick').style.transform=''
}
atlas.onload=refresh
initLanguages()
launch(save.unlocked)
requestAnimationFrame(animate)

