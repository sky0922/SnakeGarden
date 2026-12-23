let selectedSkin = 0
let selectedTier = 0

// 開啟工坊，預設選中已穿戴的角色。
function shop(){
    panel(t('shop'))
    modal.classList.add('store')
    el('content').append(el('workshop').content.cloneNode(true))
    translate(modal)
    selectSkin(save.skin)
}

// 先預覽下一星，已滿星時顯示目前的外型。
function selectSkin(index){
    selectedSkin = index
    selectedTier = Math.min(save.ranks[index] || 0, S.skins[index].stars.length-1)
    drawShop()
}

// 建立可用鍵盤或觸控選取的圖卡。
function addCard(parent, image, label, status, active, action){
    const card = document.createElement('button')
    card.setAttribute('aria-pressed', String(active))
    const picture = document.createElement('canvas')
    picture.width = picture.height = 180
    sprite(picture.getContext('2d'), image, 90, 90, 176)
    const caption = document.createElement('span')
    caption.textContent = status
    const title = document.createElement('div')
    title.textContent = label
    card.append(picture, title, caption)
    card.onclick = action
    parent.append(card)
}

// 只切換預覽，不扣款也不更動穿戴狀態。
function previewTier(index){
    selectedTier = index
    drawShop()
}

// 依已擁有的星級計算下一筆價格。
function nextPrice(skin, rank){
    return rank ? S.cost*S.growth**(rank-1) : skin.price
}

// 顯示角色卡、各星縮圖、能力與下一步操作。
function drawShop(){
    const skin = S.skins[selectedSkin]
    const rank = save.ranks[selectedSkin] || 0
    const [name, image, color, score, seconds] = skin.stars[selectedTier]
    const price = nextPrice(skin, rank)
    const current = selectedTier === rank-1
    const available = selectedTier === rank
    const grid = el('characters')
    const strip = el('evolution')
    const focus = document.activeElement
    const group = focus.parentElement
    const position = group ? Array.from(group.children).indexOf(focus) : -1
    grid.replaceChildren()
    strip.replaceChildren()
    document.querySelector('dialog h2').textContent = t('shop')+' · '+t('coins',{n:save.coins})
    S.skins.forEach((entry, index)=>{
        const owned = save.ranks[index] || 0
        const status = owned ? '★'.repeat(owned) : t('locked')
        const title = t(entry.name) + (index===save.skin ? ' ✓' : '')
        addCard(grid, entry.stars[Math.max(0,owned-1)][1], title, status,
            index===selectedSkin, ()=>selectSkin(index))
    })
    skin.stars.forEach((star, index)=>{
        addCard(strip, star[1], t(star[0]), t('stars',{n:index+1}),
            index===selectedTier, ()=>previewTier(index))
    })
    const hero = el('portrait')
    const context = hero.getContext('2d')
    context.clearRect(0,0,320,320)
    sprite(context,image,160,160,300)
    const state = current ? t('current') : available ? (rank?t('upgradePreview'):t('unlockPreview')) : t('preview')
    el('tier').textContent = state+' '+'★'.repeat(selectedTier+1)
    el('outfit').textContent = t(name)
    const previous = available && rank ? skin.stars[rank-1] : null
    const points = previous ? previous[3]+' → '+score : score
    const duration = previous && previous[4]!==seconds ? previous[4]+' → '+seconds : seconds
    el('abilities').textContent = t('base',{n:points})+'\n'+t('duration',{n:duration})
    const skills=skin.stars[selectedTier][5] || {}
    for(const [key,value] of Object.entries(skills)){
        el('abilities').append('\n'+t(key,{n:value}))
    }
    const notice = el('notice')
    const buy = el('purchase')
    const wear = el('wear')
    const missing = price-save.coins
    buy.hidden = !available
    wear.hidden = !rank || selectedSkin===save.skin
    wear.textContent = t('wear',{name:t(skin.stars[Math.max(0,rank-1)][0])})
    wear.onclick = equipSelected
    buy.textContent = t('coins',{n:price})+' · '+t(rank?'upgrade':'unlock')
    buy.classList.toggle('short',missing>0)
    buy.onclick = purchaseSelected
    if(available){
        notice.textContent = missing>0 ? t('missing',{n:missing}) : t('auto')
    }else if(current){
        notice.textContent = (rank===skin.stars.length?t('max'):t('owned'))+(save.skin===selectedSkin?' · '+t('equipped'):'')
    }else{
        notice.textContent = selectedTier<rank ? t('evolved') : t('first',{n:rank+1})
    }
    if(group===grid || group===strip) group.children[position]?.focus({preventScroll:true})
}

// 只允許購買下一階，缺額提示不影響餘額。
function purchaseSelected(){
    const rank = save.ranks[selectedSkin] || 0
    const skin = S.skins[selectedSkin]
    if(rank!==selectedTier || rank>=skin.stars.length) return
    const price = nextPrice(skin,rank)
    if(save.coins<price){
        el('notice').textContent = t('short',{n:price-save.coins})
        return
    }
    save.coins-=price
    save.ranks[selectedSkin]=rank+1
    equipSelected()
}

// 儲存下局使用的外型，這局仍使用開局時的能力。
function equipSelected(){
    if(!save.ranks[selectedSkin]) return
    save.skin=selectedSkin
    persist()
    refresh()
    selectSkin(selectedSkin)
}


