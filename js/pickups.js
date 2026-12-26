const pickupSheets = new Map()
let guideVersion = ''

// 圖集只載入一次，載入完成後重畫靜止畫面和指南。
function loadPickupSheets(){
    for(const [name,config] of Object.entries(S.pickups.sheets)){
        if(pickupSheets.has(name)) continue
        const image=new Image()
        pickupSheets.set(name,image)
        image.onload=()=>{
            guideVersion=''
            if(g){
                statusVersion=''
                refresh()
            }
        }
        image.src=config.image
    }
}

// 支援不同列數、欄數的圖集，維持原圖長寬比。
function drawPickup(c,index,x,y,size,sheet='orchard'){
    const image=pickupSheets.get(sheet)
    if(!image?.naturalWidth || index===undefined) return
    const {columns,rows}=S.pickups.sheets[sheet]
    const w=image.naturalWidth/columns
    const h=image.naturalHeight/rows
    const scale=size/Math.max(w,h)
    c.drawImage(image,index%columns*w,Math.floor(index/columns)*h,w,h,
        x-w*scale/2,y-h*scale/2,w*scale,h*scale)
}

// 地圖、指南和倒數共用同一張素材。
function pickupLabel(item,text,description=''){
    const label=document.createElement('span')
    label.className='pickupLabel'
    const icon=document.createElement('canvas')
    icon.width=icon.height=64
    drawPickup(icon.getContext('2d'),item.icon,32,32,64,item.sheet)
    if(description) label.setAttribute('aria-label',description+' '+text)
    label.append(icon,text)
    return label
}

// 指南和倒數的無障礙說明共用道具設定。
function pickupDescription(item){
    if(item.id!=='goldRush') return t(item.id)
    return t(item.id,{s:item.durationMs/1000,value:item.coinValue})
}

// 只在語言、關卡或圖集更新時重建指南。
function updateGuide(){
    const version=[locale,g.level,g.outfit[1],ability('reach'),ability('guard')].join('-')
    if(guideVersion===version) return
    guideVersion=version
    document.querySelector('[data-text="guide"]').textContent=t(g.world.image?'field':'guide')
    document.querySelector('[data-text="safe"]').textContent=ability('reach')
        ? t('dragonGuide',{n:ability('reach')}) : t('safe')
    document.querySelector('[data-text="danger"]').textContent=ability('guard')
        ? t('eelGuide',{n:ability('guard')}) : t('danger')
    el('foodGuide').replaceChildren(pickupLabel({icon:S.pickups.fruits[0]},t('food')))
    el('items').replaceChildren()
    for(const item of S.items){
        if(g.level>=item.level) el('items').append(pickupLabel(item,pickupDescription(item)))
    }
}

loadPickupSheets()

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const auraCache=new Map()

// 每個色彩只建立一次柔光貼圖，避免每幀重新計算漸層。
function auraTexture(color){
    if(auraCache.has(color)) return auraCache.get(color)
    const layer=document.createElement('canvas')
    layer.width=layer.height=128
    const c=layer.getContext('2d')
    const gradient=c.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0,'white')
    gradient.addColorStop(0.39,'#fffef3')
    gradient.addColorStop(0.58,color)
    gradient.addColorStop(1,color+'00')
    c.fillStyle=gradient
    c.fillRect(0,0,128,128)
    auraCache.set(color,layer)
    return layer
}

// 畫一顆四角星芒，中心留白提升草地上的辨識度。
function glint(x,y,r,color){
    ctx.beginPath()
    for(let i=0;i<8;i++){
        const angle=i*Math.PI/4
        const length=i%2?r*0.32:r
        ctx.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length)
    }
    ctx.closePath()
    ctx.lineWidth=2
    ctx.strokeStyle=color
    ctx.stroke()
    ctx.fillStyle='white'
    ctx.fill()
}

// 依格子錯開呼吸節奏，光暈在底層，圖案保持不透明。
function drawAura(object,x,y){
    const config=S.pickups.glow
    const item=S.items.find(entry=>entry.id===object.kind)
    const color=item?.glow??config.color
    if(!color || !config.intensity) return
    const phase=g.glowTime*2*Math.PI/config.periodMs+object.p*2.4
    const pulse=reducedMotion.matches?0.55:(1+Math.sin(phase))/2
    const radius=config.radius*(0.78+0.22*pulse)
    ctx.save()
    ctx.globalAlpha=config.intensity*(0.42+0.58*pulse)
    ctx.drawImage(auraTexture(color),x-radius,y-radius,radius*2,radius*2)
    glint(x+22,y-21,3+6*pulse,color)
    glint(x-23,y+15,2+4*pulse,color)
    ctx.restore()
}

// 系統切換減少動態效果時立即更新靜止畫面。
reducedMotion.addEventListener('change',()=>{
    if(g) render()
})

// 繞垂直軸旋轉的金幣，最後三秒只加快星芒，避免整張地圖同步閃動。
function drawGoldCoin(object,x,y){
    const config=S.pickups.gold
    const time=reducedMotion.matches ? 0 : g.glowTime
    const offset=reducedMotion.matches ? 0 : object.p*2.4
    const fast=g.effects.goldRush-g.elapsed<=config.warningMs
    const period=fast ? config.fastMs : config.flashMs
    const shine=(1+Math.sin(time*2*Math.PI/period+offset))/2
    const face=Math.abs(Math.cos(time*2*Math.PI/config.spinMs+offset))
    ctx.save()
    ctx.translate(x,y)
    ctx.globalAlpha=0.35+shine*0.45
    ctx.drawImage(auraTexture('#ffbb11'),-34,-34,68,68)
    ctx.globalAlpha=1
    ctx.save()
    ctx.scale(0.18+0.82*face,1)
    drawPickup(ctx,1,0,0,config.size,'gold')
    ctx.restore()
    glint(12+5*face,-17,2+7*shine,'#ef9000')
    ctx.restore()
}

// 皇冠金幣使用專屬放射光、浮動和星芒，縮減動態時保持靜止。
function drawCrownCoin(object,x,y){
    const item=S.items.find(entry=>entry.id===object.kind)
    const phase=reducedMotion.matches?0:g.glowTime*2*Math.PI/item.periodMs
    const pulse=(1+Math.sin(phase))/2
    const width=item.size*(0.94+0.08*pulse)
    ctx.save()
    ctx.translate(x,y-3*Math.sin(phase))
    ctx.drawImage(auraTexture(item.glow),-46,-46,92,92)
    ctx.save()
    ctx.rotate(phase/6)
    ctx.fillStyle='#fffcc3d9'
    for(let i=0;i<12;i++){
        ctx.beginPath()
        ctx.moveTo(-6,17)
        ctx.lineTo(0,38+5*pulse)
        ctx.lineTo(6,17)
        ctx.fill()
        ctx.rotate(Math.PI/6)
    }
    ctx.restore()
    drawPickup(ctx,object.sprite,0,0,width,object.sheet)
    glint(-24,-21,5+5*pulse,'#ff9800')
    glint(25,18,10-5*pulse,'#ff9800')
    ctx.restore()
}
