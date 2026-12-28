const languageKey = 'snake-garden-language'
let locale = 'zh-Hant'

// 缺少翻譯時回退至繁體中文。
function t(key, values = {}){
    const text = languages[locale][key] ?? languages['zh-Hant'][key] ?? key
    return text.replace(/\{(\w+)\}/g, (token, name)=>values[name] ?? token)
}

// 更新主畫面或剛建立的工坊範本。
function translate(root){
    for(const element of root.querySelectorAll('[data-text]')){
        element.textContent = t(element.dataset.text)
    }
}

// 語言偏好獨立儲存，切換時保留地圖、分數和遊戲狀態。
function applyLanguage(){
    document.documentElement.lang = locale
    document.title = t('title')
    translate(document)
    el('language').setAttribute('aria-label',t('language'))
    el('soundToggle').setAttribute('aria-label',t('sound'))
    el('soundToggle').title=t('sound')
    updatePageLock()
    el('pad').setAttribute('aria-label',t('controls'))
    canvas.setAttribute('aria-label',t('swipe'))
    if(g) refresh()
}

// 建立語言選單，無法存取本機儲存時仍可切換。
function initLanguages(){
    const select = el('language')
    for(const [code, pack] of Object.entries(languages)){
        const option = new Option(pack.label, code)
        option.lang = code
        select.add(option)
    }
    try {
        const saved = localStorage.getItem(languageKey)
        if(Object.hasOwn(languages,saved)) locale = saved
    } catch { /* 保留預設語言 */ }
    select.value = locale
    applyLanguage()
    select.onchange = ()=>{
        locale = select.value
        applyLanguage()
        select.blur()
        try { localStorage.setItem(languageKey, locale) }
        catch { /* 只套用到目前頁面 */ }
    }
}
