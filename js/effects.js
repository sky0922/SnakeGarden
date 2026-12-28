// 專屬能力取自當前角色最高已解鎖星級，單位依 settings.js 的欄位定義。
function ability(key){
    return g.outfit[5]?.[key] ?? 0
}

// 在勝敗結算前原地復活，沿用無敵星星的安全判定與光效。
function tryRebirth(){
    const skin=S.skins[save.skin]
    const duration=skin.rebirthMs
    if(!duration || g.rebirthUsed) return
    g.rebirthUsed=true
    g.score=Math.ceil(g.outfit[3]*g.unit*skin.rebirthRatio)
    g.hatchRemaining=S.player.hatchMs
    g.elapsed=0
    g.effects.star=duration
    g.effects.rebirth=duration
}

// 演出期間只推進孵化時間，暫停與失焦時保留當前畫面。
function advanceHatch(delta){
    if(g.phase!=='play' || !g.hatchRemaining) return
    g.hatchRemaining=Math.max(0,g.hatchRemaining-delta)
}

// 在兩格之間準時結束角色保護，保留另行吃到的無敵星星。
function expireProtection(){
    const fx=g.effects
    const key=fx.opening ? 'opening' : 'rebirth'
    if(!fx[key] || g.elapsed<fx[key]) return false
    if(fx.star===fx[key]) fx.star=0
    fx[key]=0
    return true
}

// 頭頂標記與實際碰撞共用相同的吞噬門檻。
function canEatEnemy(value){
    return Boolean(g.effects.star) || value*100<=g.score*(100+ability('reach'))
}

// 新的即時效果在此註冊，持續效果的計時統一由 applyPickup 管理。
const pickupActions = {
    // 啟動時記住每枚價值供結算使用，持續時間不套用外型加成。
    startGoldRush(item){
        g.goldValue=item.coinValue
        g.effects.goldRush=item.durationMs
    },
    // 金幣獎勵僅本局有效，與分數翻倍各自獨立。
    doubleCoins(){
        g.coinMultiplier=2
    },
    // 按比例扣分，向下取整。
    poison(){
        const loss=g.score*(1-S.poisonRatio)
        g.score-=Math.ceil(loss*(100-ability('resist'))/100)
    },
    // 額外加分依關卡倍率成長。
    bonus(item){
        g.score+=item.points*g.unit*(g.effects.double?2:1)
    }
}

// 統一處理無敵、護盾及道具啟動，負面效果被抵擋時不啟動計時。
function applyPickup(o){
    const item=S.items.find(entry=>entry.id===o.kind)
    const fx=g.effects
    const danger=item?.harmful || (o.kind==='enemy' && !canEatEnemy(o.value))
    playSound(danger && !fx.star ? 'danger' : 'eat')
    // 完全免疫時保留護盾，無敵期間仍可吃毒藥加分。
    if(item?.action==='poison' && !fx.star && ability('resist')>=100) return
    if(danger && !fx.star && fx.shield){
        fx.shield=0
        return
    }
    if(!item || (fx.star && item.id!=='goldRush')){
        if(danger && !fx.star){
            g.score-=Math.ceil(o.value*S.damageRatio*(100-ability('guard'))/100)
        }else{
            const bonus=o.kind==='enemy'?ability('bonus'):0
            g.score+=Math.ceil(o.value*(100+bonus)/100)*(fx.double?2:1)
        }
    }
    if(item && !(item.harmful && fx.star)){
        if(item.action) pickupActions[item.action](item)
        if(item.seconds) fx[item.id]=(item.seconds+g.outfit[4])*1000
    }
}

