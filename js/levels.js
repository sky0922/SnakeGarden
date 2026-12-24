// 顯示世界與關卡編號，存檔仍使用連續關卡序號。
function stageNumber(world,local){
    return (S.worlds.indexOf(world)+1)+'-'+(local+1)
}

// 開啟選關時定位到當前世界。
function choose(){
    panel(t('levels'))
    modal.classList.add('levelPicker')
    el('content').append(el('levelMenu').content.cloneNode(true))
    showWorld(S.worlds.indexOf(g.world))
}

// 切換世界只更新預覽，不影響正在玩的遊戲。
function showWorld(index){
    const world=S.worlds[index]
    const first=worlds.indexOf(world)+1
    const grid=el('stageGrid')
    modal.style.setProperty('--land',world.banner ?? world.grass[0])
    // 預覽由 CSS 載入，不把每個瀏覽過的世界加入遊戲圖集快取。
    modal.style.setProperty('--art','url("'+new URL(world.image ?? S.garden.image,document.baseURI).href+'")')
    el('worldName').textContent=t(world.name)
    el('worldCount').textContent=(index+1)+' / '+S.worlds.length
    el('prevWorld').disabled=index===0
    el('nextWorld').disabled=index===S.worlds.length-1
    el('prevWorld').setAttribute('aria-label',t('prevWorld'))
    el('nextWorld').setAttribute('aria-label',t('nextWorld'))
    el('prevWorld').onclick=()=>showWorld(index-1)
    el('nextWorld').onclick=()=>showWorld(index+1)
    grid.replaceChildren()
    for(let local=0;local<world.count;local++){
        grid.append(stageCard(world,first+local,local))
    }
    const last=worlds[first-2]
    el('stageHint').textContent=first>save.unlocked
        ? t('lockedAfter',{n:stageNumber(last,last.count-1)})
        : stageNumber(world,0)+' – '+stageNumber(world,world.count-1)
}

// 各卡片固定放置編號、目標與狀態，避免長數字擠動排列。
function stageCard(world,level,local){
    const card=document.createElement('button')
    const title=document.createElement('b')
    const goal=document.createElement('span')
    const status=document.createElement('small')
    title.textContent=stageNumber(world,local)
    goal.textContent=t('points',{n:S.initialGoal*S.goalFactor**local})
    card.disabled=level>save.unlocked
    const current=level===g.level
    if(current) card.setAttribute('aria-current','step')
    if(card.disabled) status.textContent=t('locked')
    else if(current) status.textContent=t('currentLevel')
    else if(level<save.unlocked || (level===worlds.length && save.finished)) status.textContent='✓ '+t('cleared')
    else status.textContent='▶'
    card.append(title,goal,status)
    card.onclick=()=>launch(level)
    return card
}

