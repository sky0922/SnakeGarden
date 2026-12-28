// 每個世界以十關為一輪，第四、六關降低牆數，讓玩家適應新增的敵人。
// 每筆依序為牆格數、敵人數、每格毫秒、追擊機率。速度下限沿用 minMs。
function createIslandStages(tier){
    const stages=[]
    const walls=[56,60,63,58,65,59,62,66,64,69]
    const interval=[170,168,166,168,165,168,166,165,165,165]
    for(let i=0;i<walls.length;i++){
        const enemies=19+Math.floor(i/3)+Math.floor(tier/2)
        const chase=(30+tier*2+i)/100
        stages.push([walls[i]+tier,enemies,interval[i],chase])
    }
    return stages
}

// 依地形配置牆形，沿用既有迷宮連通性檢查。
const islandTerrain = {
    grove:['short','fork','corner','short'],
    lanes:['line','short','line','corner'],
    blocks:['square','corner','square','short'],
    bends:['zigzag','corner','line','zigzag'],
    ruins:['fork','square','line','corner','zigzag']
}

// 依序設定圖集名稱、兩種底色、漸層色及牆形。只在末尾追加，保留舊關卡編號。
const islandThemes = [
    ['magicforest','#b7e9bd','#a2dbac','#dfbaff','grove'],
    ['pirate','#f6dfaa','#eed199','#65ddeb','lanes'],
    ['toy','#ffdfaa','#ffd197','#95cffa','blocks'],
    ['circus','#ffd4dd','#ffc5ce','#fff19a','bends'],
    ['goldtemple','#ffe9ac','#f9db92','#ffb760','ruins'],
    ['sakura','#ffe0ea','#ffcddd','#d8baff','grove'],
    ['sushi','#fce4bf','#f5d4a8','#fd9285','lanes'],
    ['ninja','#b1c5d8','#a0b5cd','#bba4f4','bends'],
    ['panda','#cdeba3','#bbde91','#83dcc1','grove'],
    ['eastdragon','#a6e5e7','#93d5e2','#ffde85','ruins'],
    ['halloween','#d6b7ed','#c7a4df','#ffad65','blocks'],
    ['ghost','#b4cecf','#a2bfc5','#b4ffed','grove'],
    ['vampire','#e6b5ca','#d5a5be','#b9a2f4','lanes'],
    ['witch','#cab9f5','#b8a7e6','#86ecc7','bends'],
    ['demon','#e9a397','#db918d','#a477ce','ruins'],
    ['christmas','#ccebdc','#b6dfd3','#ffaaaa','blocks'],
    ['aurora','#b2e4fa','#a0d5f5','#87ffcf','bends'],
    ['penguin','#cdecff','#b8dffd','#a1beff','lanes'],
    ['crystal','#c9cafa','#b6bbec','#7bf5ef','grove'],
    ['icepalace','#e3f5ff','#cceafe','#cfa6fa','ruins'],
    ['burger','#f8d59e','#f1c488','#bde78c','blocks'],
    ['pizza','#ffe4a2','#ffd38f','#ff946f','bends'],
    ['fruitfarm','#d6efad','#c4e89b','#ffb790','grove'],
    ['bubbletea','#f4d9c2','#eac7af','#e6acdf','lanes'],
    ['icecream','#ffddeb','#fbcce5','#99f7df','ruins'],
    ['western','#eac195','#dfaf82','#ffdd85','lanes'],
    ['steam','#d2c7b8','#c2b7ab','#e5a368','blocks'],
    ['music','#cfbef9','#bfaeee','#ff98cc','bends'],
    ['rainbow','#b2e5ff','#a7d9f5','#ffa5dd','grove'],
    ['academy','#d7c5ed','#c5b4e2','#ffe689','ruins'],
    ['egypt','#f5dd9b','#ebcb85','#72dcd6','blocks'],
    ['greek','#dce9f6','#cadcf1','#75baff','lanes'],
    ['heaven','#dbeefe','#c8e4ff','#ffe3a0','grove'],
    ['portal','#b0b4ee','#a0a2dd','#93f4ed','bends'],
    ['eternity','#d5c8fd','#c3b5eb','#ffdf80','ruins']
]

// 挑戰世界沿用圖集，依地形調整牆數、敵人數與追擊百分點。
const challengeIslands = [
    ['petalMaze','sakura','#ffedcf','#ffdbbf','#e898d9','bends', 3,-2, 1],
    ['smugglerPort','pirate','#b2ebe4','#9fdad6','#ffb465','blocks',-4, 2, 0],
    ['gearRun','steam','#f1d5ae','#e6c293','#66cddd','lanes', 1,-1, 4],
    ['prismGrove','crystal','#d3f7ed','#bfe6ed','#d391ff','grove', 4, 0, 2],
    ['polarRuins','aurora','#bdd6fa','#adbef3','#64ffdc','ruins', 2, 1, 5],
    ['moonBamboo','panda','#c5eadb','#addbcb','#aaa4ff','lanes', 2,-1, 6],
    ['sandSpiral','egypt','#ffe7bd','#f6d5a1','#ed9178','bends', 5, 0, 3],
    ['echoPlaza','music','#ffdef1','#f4caee','#83d6ff','blocks',-3, 3, 4],
    ['mistKeep','vampire','#c9ccea','#b9bade','#e69acf','grove', 4, 1, 5],
    ['dragonGate','eastdragon','#fce5ad','#f0d493','#65d4bc','ruins', 3, 2, 7],
    ['firefly','magicforest','#c7f1cd','#ace2bf','#fbe890','bends',4,-1,5],
    ['spores','mushroom','#c7f1cd','#ace2bf','#80eadc','lanes',-4,3,5],
    ['bamboo','panda','#c7f1cd','#ace2bf','#ef9991','grove',1,0,8],
    ['petals','sakura','#c7f1cd','#ace2bf','#91dbee','blocks',5,-1,5],
    ['orchard','fruitfarm','#c7f1cd','#ace2bf','#ff9874','ruins',2,2,6],
    ['windup','toy','#f6d4ee','#eabfe4','#80eadc','lanes',-4,3,4],
    ['bigTop','circus','#f6d4ee','#eabfe4','#ef9991','grove',1,0,9],
    ['parade','music','#f6d4ee','#eabfe4','#91dbee','blocks',5,-1,4],
    ['paint','rainbow','#f6d4ee','#eabfe4','#ff9874','ruins',2,2,7],
    ['kite','sky','#f6d4ee','#eabfe4','#90f1df','bends',4,-1,5],
    ['bento','sushi','#ffe7bc','#f5d6ac','#ef9991','grove',1,0,9],
    ['tapioca','bubbletea','#ffe7bc','#f5d6ac','#91dbee','blocks',5,-1,6],
    ['grill','burger','#ffe7bc','#f5d6ac','#ff9874','ruins',2,2,7],
    ['oven','pizza','#ffe7bc','#f5d6ac','#90f1df','bends',4,-1,7],
    ['sundae','icecream','#ffe7bc','#f5d6ac','#d998fe','lanes',-4,3,5],
    ['outlaw','western','#fad6ab','#eec699','#91dbee','blocks',6,-1,5],
    ['boiler','steam','#fad6ab','#eec699','#ff9874','ruins',3,2,8],
    ['anchor','pirate','#fad6ab','#eec699','#90f1df','bends',5,-1,6],
    ['dunes','egypt','#fad6ab','#eec699','#d998fe','lanes',-3,3,6],
    ['idol','goldtemple','#fad6ab','#eec699','#ffd969','grove',2,0,9],
    ['lantern','halloween','#dbbeed','#cbade1','#ff9874','ruins',3,3,8],
    ['phantom','ghost','#dbbeed','#cbade1','#90f1df','bends',5,0,8],
    ['elixir','witch','#dbbeed','#cbade1','#d998fe','lanes',-3,4,6],
    ['bat','vampire','#dbbeed','#cbade1','#ffd969','grove',2,1,11],
    ['ember','demon','#dbbeed','#cbade1','#fbe890','blocks',6,0,6],
    ['sleigh','christmas','#d1eafa','#bfd9f1','#90f1df','bends',5,0,7],
    ['floe','penguin','#d1eafa','#bfd9f1','#d998fe','lanes',-3,4,7],
    ['blizzard','snow','#d1eafa','#bfd9f1','#ffd969','grove',2,1,10],
    ['mirror','icepalace','#d1eafa','#bfd9f1','#fbe890','blocks',6,0,7],
    ['borealis','aurora','#d1eafa','#bfd9f1','#80eadc','ruins',3,3,8],
    ['scroll','ninja','#c0d9e9','#abc5df','#d998fe','lanes',-2,4,7],
    ['rune','academy','#c0d9e9','#abc5df','#ffd969','grove',3,1,12],
    ['amethyst','crystal','#c0d9e9','#abc5df','#fbe890','blocks',7,0,7],
    ['magma','lava','#c0d9e9','#abc5df','#80eadc','ruins',4,3,10],
    ['scale','eastdragon','#c0d9e9','#abc5df','#ef9991','bends',6,0,8],
    ['oracle','greek','#e1defe','#cfc9fa','#ffd969','grove',3,1,11],
    ['cloud','heaven','#e1defe','#cfc9fa','#fbe890','blocks',7,0,8],
    ['rift','portal','#e1defe','#cfc9fa','#80eadc','ruins',4,3,9],
    ['loop','crystal','#e1defe','#cfc9fa','#ef9991','bends',6,0,9],
    ['infinity','eternity','#e1defe','#cfc9fa','#91dbee','lanes',-2,4,7]
]

// 使用八階的十關節奏，保留每個世界第四、六關的緩衝。
function createChallengeWorld([id,image,light,dark,accent,terrain,walls,enemies,chase]){
    const world=createIslandWorld([image,light,dark,accent,terrain],8)
    world.name='world_'+id
    for(const stage of world.stages){
        stage[0]+=walls
        stage[1]+=enemies
        stage[3]=Math.round(stage[3]*100+chase)/100
    }
    return world
}

// 一般世界每七個世界提升一階，最高八階。
function createRegularWorld(theme,index){
    return createIslandWorld(theme,Math.min(8,4+Math.floor(index/7)))
}

// 各世界建立獨立設定，避免共用圖集時互相影響。
function createIslandWorld(theme,tier){
    const [id,light,dark,accent,terrain]=theme
    const stages=createIslandStages(tier)
    return {
        name:'world_'+id,
        count:stages.length,
        image:'images/'+id+'.png',
        grass:[light,dark],
        tint:accent+'91',
        shadow:'#49386144',
        density:0.25,
        enemies:[6,7,8],
        shapes:islandTerrain[terrain],
        palettes:[
            {walls:[0,0,1,2,3],ground:[4,5]},
            {walls:[0,1,1,2,3],ground:[4,4,5]},
            {walls:[0,1,2,2,3,3],ground:[4,5,5]}
        ],
        stages
    }
}

const settings = {
    // 地圖滑動門檻以 CSS 像素計算，斜向時等主要方向明確再轉彎。
    swipe:{distance:12, axisRatio:1.18},
    width: 17, height: 13, reward: 10, lossReward: 2, cost: 30, growth: 7,
    // 蛇頭圖框及蛇身直徑以畫布像素為單位，每格 68 像素。
    player: {
        headSize:82, bodySize:44, scoreFont:25,
        hatchMs:1200, // 火焰蛋演出毫秒數，不占用復活後的無敵時間
        // 無敵光暈的顏色、週期（毫秒）與每節延遲（毫秒）。
        starGlow:{color:'#ffaf00',rim:'#fffde0',periodMs:980,delayMs:85},
        // 各外型圖案中心相對圖格中心的垂直偏移。
        centerOffsets:[43,9,25,-5,-9,3,-13]
    },
    // 慶祝時間以秒計，煙火間隔以關卡數計。
    victory:{
        every:5, duration:3.8, pieces:76,
        colors:['#ff638b','#ffce42','#52e5c4','#948aff','#ff923f','#66ceff']
    },
    initialGoal: 100, goalFactor: 2, speedMs: 245, minMs: 165,
    foodCount: 7, foodUnits: [3, 5, 8], enemyUnits: [4, 9, 16, 26, 40],
    damageRatio: 0.5, poisonRatio: 0.5, lengthUnit: 2,
    // 新增場景時可更換配色與關卡數。
    // 每關數列依序是障礙數、敵人數、移動毫秒、敵人追蹤機率。
    worlds: [
        {name:'orchard', count:10, grass:['#e2f4bb','#daefb1'], enemies:[7,8]},
        {
            name:'desert', count:10, grass:['#ffe3a3','#ffda91'], enemies:[6,7,8],
            image:'images/desert.png', columns:[0,438,819,1254], rows:[0,421,807,1254],
             density:0.24, shadow:'#aa5f2444',
            palettes:[
                {walls:[0,0,1,1,2,3],ground:[4,5]},
                {walls:[0,1,2,2,2,3],ground:[4,5,5]},
                {walls:[0,1,1,2,3,3],ground:[4,4,5]}
            ],
            stages:[
                [47,12,172,0.02],[50,12,170,0.03],[52,12,168,0.04],
                [48,13,168,0.05],[55,13,166,0.06],[50,14,165,0.07],
                [56,14,165,0.08],[58,14,165,0.09],[54,15,165,0.10],[60,15,165,0.11]
            ]
        },
        {
            name:'river', count:10, grass:['#a3ece4','#91e2e4'], enemies:[6,7,8],
            image:'images/river.png', columns:[0,414,829,1254], rows:[0,413,798,1254],
             density:0.32, shadow:'#167e9944',
            palettes:[
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,0,1,2,3,3],ground:[4,5,5]},
                {walls:[0,1,2,2,3],ground:[4,5]}
            ],
            stages:[
                [51,15,165,0.12],[55,15,165,0.13],[57,15,165,0.14],
                [53,16,165,0.14],[59,16,165,0.15],[55,16,165,0.16],
                [60,16,165,0.17],[56,17,165,0.18],[61,17,165,0.19],[63,18,165,0.20]
            ]
        },
        {
            name:'ocean', count:10, grass:['#60caed','#52bde8'], enemies:[6,7,8],
            image:'images/ocean.png', columns:[0,418,817,1254], rows:[0,438,802,1254], density:0.27, shadow:'#154e8944',
            palettes:[
                {walls:[0,0,0,1,2,3],ground:[4,5,5]},
                {walls:[0,1,1,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3,3],ground:[4,5]}
            ],
            stages:[
                [50,16,173,0.18],[54,16,170,0.19],[58,16,168,0.20],
                [52,17,170,0.21],[56,17,168,0.21],[61,17,165,0.22],
                [55,18,168,0.23],[59,18,167,0.23],[62,18,165,0.24],[64,19,165,0.25]
            ]
        },
        {
            name:'space', count:10, grass:['#272e65','#303970'], enemies:[6,7,8],
            image:'images/space.png', columns:[0,413,822,1254], rows:[0,419,782,1254], density:0.23, shadow:'#0b102f80', banner:'#dbd8ff',
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,4,4,5]},
                {walls:[0,1,1,2,2,3],ground:[4,4,5]},
                {walls:[0,0,1,2,3,3],ground:[4,5]}
            ],
            stages:[
                [52,17,172,0.22],[55,17,169,0.23],[60,17,166,0.24],
                [54,18,168,0.25],[58,18,166,0.25],[62,18,165,0.26],
                [55,19,168,0.27],[59,19,166,0.28],[63,19,165,0.29],[65,20,165,0.30]
            ]
        },
        {
            name:'snow', count:10, grass:['#ddf6ff','#cdeaff'], tint:'#83bcf078',
            image:'images/snow.png', density:0.28, shadow:'#446baf44', enemies:[6,7,8],
            shapes:['line','line','corner'],
            palettes:[
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,0,1,2,2,3],ground:[4,5]},
                {walls:[0,1,2,3,3],ground:[4,5,5]}
            ],
            stages:[
                [52,17,174,0.24],[56,17,171,0.25],[59,18,170,0.26],
                [55,18,168,0.27],[61,18,166,0.28],[54,19,170,0.26],
                [59,19,168,0.28],[63,19,166,0.29],[58,20,165,0.30],[65,20,165,0.31]
            ]
        },
        {
            name:'candy', count:10, grass:['#ffe2ec','#ffd3e1'], tint:'#ffbb6670',
            image:'images/candy.png', columns:[0,428,807,1254], rows:[0,431,810,1254],
            rowsByColumn:[[0,431,848,1254]], density:0.23, shadow:'#bb557744', enemies:[6,7,8],
            shapes:['corner','corner','square'],
            palettes:[
                {walls:[0,1,1,2,2,3],ground:[4,4,5]},
                {walls:[0,0,1,2,3,3],ground:[4,5]},
                {walls:[0,1,1,2,3,3],ground:[4,5,5]}
            ],
            stages:[
                [54,18,173,0.25],[58,18,170,0.26],[61,18,168,0.27],
                [55,19,168,0.28],[63,19,165,0.29],[57,19,169,0.28],
                [61,19,167,0.29],[58,20,166,0.30],[64,20,165,0.31],[66,20,165,0.32]
            ]
        },
        {
            name:'mushroom', count:10, grass:['#cee6b5','#beddab'], tint:'#8e64d66b',
            image:'images/mushroom.png', density:0.30, shadow:'#4c487050', enemies:[6,7,8],
            shapes:['square','fork','corner'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3],ground:[4,5,5]},
                {walls:[0,1,1,2,3,3],ground:[4,5]}
            ],
            stages:[
                [56,18,172,0.27],[59,18,170,0.28],[62,19,168,0.29],
                [57,19,167,0.30],[64,19,165,0.31],[58,20,169,0.29],
                [60,20,167,0.31],[64,20,166,0.32],[61,21,165,0.33],[67,21,165,0.34]
            ]
        },
        {
            name:'lava', count:10, grass:['#633343','#713b45'], tint:'#dd581d87', banner:'#ffcc99',
            image:'images/lava.png', density:0.22, shadow:'#30102388', enemies:[6,7,8],
            shapes:['zigzag','zigzag','fork'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,5,5]},
                {walls:[0,1,1,2,3,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3],ground:[4,5]}
            ],
            stages:[
                [54,19,172,0.28],[59,19,169,0.29],[62,19,168,0.30],
                [58,20,167,0.31],[64,20,165,0.32],[56,20,168,0.31],
                [60,21,166,0.32],[63,21,165,0.33],[65,21,165,0.34],[68,21,165,0.35]
            ]
        },
        {
            name:'sky', count:10, grass:['#9cdafa','#8dd0f8'], tint:'#edd2ffbf',
            image:'images/sky.png', density:0.32, shadow:'#5548a455', enemies:[6,7,8],
            shapes:['fork','line','corner','zigzag','square'],
            palettes:[
                {walls:[0,1,1,2,3],ground:[4,5,5]},
                {walls:[0,1,2,2,3,3],ground:[4,4,5]},
                {walls:[0,0,1,2,3],ground:[4,5]}
            ],
            stages:[
                [55,19,171,0.29],[60,19,168,0.30],[62,20,167,0.31],
                [59,20,166,0.32],[65,20,165,0.33],[58,21,168,0.32],
                [62,21,166,0.34],[65,21,165,0.35],[63,22,165,0.36],[69,22,165,0.38]
            ]
        },
        {
            name:'cake', count:10, grass:['#ffe5cb','#ffd3c0'], tint:'#fff5bf99',
            image:'images/cake.png', columns:[0,412,836,1254], rows:[0,424,818,1254],
            density:0.26, shadow:'#49386144', enemies:[6,7,8],
            shapes:['square','corner','short','square'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,5]},
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3,3],ground:[4,5,5]}
            ],
            stages:createIslandStages(0)
        },
        {
            name:'racing', count:10, grass:['#c9d5df','#b9cad6'], tint:'#fff49a99',
            image:'images/racing.png', columns:[0,405,805,1254], rows:[0,440,864,1254],
            enemyColumns:[0,405,821,1254],
            density:0.26, shadow:'#49386144', enemies:[6,7,8],
            shapes:['line','short','line','corner'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,5]},
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3,3],ground:[4,5,5]}
            ],
            stages:createIslandStages(1)
        },
        {
            name:'machines', count:10, grass:['#b3eaf4','#a0dce9'], tint:'#89fff599',
            image:'images/machines.png', columns:[0,430,818,1254], rows:[0,422,800,1254],
            enemyColumns:[0,396,835,1254],
            density:0.26, shadow:'#49386144', enemies:[6,7,8],
            shapes:['fork','square','zigzag','line'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,5]},
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3,3],ground:[4,5,5]}
            ],
            stages:createIslandStages(2)
        },
        {
            name:'dino', count:10, grass:['#cae99c','#b9dd87'], tint:'#ffdd9299',
            image:'images/dino.png', columns:[0,423,825,1254], rows:[0,404,795,1254],
            enemyColumns:[0,398,804,1254],
            // 暴龍鼻尖與三角龍尾巴在不同高度伸過格線。
            enemySplit:{y:990, lowerEdge:380},
            density:0.26, shadow:'#49386144', enemies:[6,7,8],
            shapes:['corner','fork','short','zigzag'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,5]},
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3,3],ground:[4,5,5]}
            ],
            stages:createIslandStages(3)
        },
        {
            name:'eternal', count:10, grass:['#b6b8ed','#a2a7de'], tint:'#de9cff99',
            image:'images/eternal.png', columns:[0,412,811,1254], rows:[0,418,824,1254],
            density:0.26, shadow:'#49386144', enemies:[6,7,8],
            shapes:['zigzag','fork','square','corner','line'],
            palettes:[
                {walls:[0,0,1,2,3],ground:[4,5]},
                {walls:[0,1,1,2,3],ground:[4,4,5]},
                {walls:[0,1,2,2,3,3],ground:[4,5,5]}
            ],
            stages:createIslandStages(4)
        },
        ...islandThemes.map(createRegularWorld),
        ...challengeIslands.map(createChallengeWorld)
    ],
    garden: {
        image:'images/garden.png',
        density:0.29,
        // 透明圖集各列與各欄的裁切邊界，單位為原圖像素。
        columns:[22,433,805,1230],
        rows:[35,455,850,1220],
        // 關卡輪流採用果林、山丘、櫻花園，重複的編號提高出現機率。
        palettes:[
            {walls:[0,0,1,2,3,4,5,5], ground:[6,6,7,8]},
            {walls:[1,1,1,3,3,4,4,5], ground:[6,6,6,7]},
            {walls:[0,2,2,2,3,4,5], ground:[6,7,8,8]}
        ]
    },
    // 每星依序為名稱、圖格、身體顏色、起始分數、效果延長秒數、專屬能力設定。
    skins: [
        {name:'apple', price:0, stars:[
            ['apple',0,'#73cd63',10,0],
            ['sprout',1,'#51d8ad',14,0],
            ['bloom',2,'#4cc5bc',18,1],
            ['princess',3,'#58c3de',23,2],
            ['crown',4,'#38bf99',30,3]
        ]},
        {name:'eel', price:60, stars:[
            ['eel',5,'#61bafa',15,1,{resist:10,guard:5}],
            ['coral',9,'#409bed',18,1,{resist:25,guard:10}],
            ['pearl',10,'#48d6ca',22,1,{resist:40,guard:15}],
            ['crystal',11,'#547ee0',26,1,{resist:60,guard:20}],
            ['seaKing',12,'#6356ca',30,1,{resist:100,guard:30}]
        ]},
        {name:'hatchling', price:150, stars:[
            ['hatchling',6,'#ffbc4e',20,2,{reach:5,bonus:5}],
            ['cloud',13,'#72c8e8',23,2,{reach:10,bonus:10}],
            ['thunder',14,'#ffcf39',26,2,{reach:15,bonus:15}],
            ['stellar',15,'#a17bea',30,2,{reach:20,bonus:20}],
            ['galaxy',16,'#665dd7',35,2,{reach:30,bonus:25}]
        ]},
        // 重生保護時間以毫秒計算，各星級共用，每局只觸發一次。
        {name:'phoenix', price:150, rebirthMs:500, rebirthRatio:0.5, stars:[
            ['phoenix',17,'#ff9332',20,2,{guard:1,bonus:1}],
            ['firewing',18,'#f9632e',22,2,{guard:2,bonus:2}],
            ['rosefire',19,'#ec4768',24,2,{guard:3,bonus:3}],
            ['dawnfire',20,'#ba4bd8',28,2,{guard:4,bonus:4}],
            ['sunPhoenix',21,'#ffb317',30,2,{guard:5,bonus:5}]
        ]},
        // luck 為寶物機率增加的百分點，startShield 為出發無敵秒數。
        {name:'unicorn', price:150, stars:[
            ['unicorn',22,'#fa91ba',20,2,{luck:2,startShield:0.5}],
            ['mistHorn',23,'#46cabc',22,2,{luck:4,startShield:1}],
            ['lunarHorn',24,'#a28bfa',24,2,{luck:6,startShield:1.5}],
            ['auroraHorn',25,'#498ee5',28,2,{luck:8,startShield:2}],
            ['rainbowHorn',26,'#e66fd1',30,2,{luck:10,startShield:2.5}]
        ]}
    ],
    // 所有場景共用，圖格編號由左至右、由上至下。
    pickups: {
        sheets:{
            orchard:{image:'images/pickups.svg', columns:4, rows:3},
            crown:{image:'images/crown-coin.png', columns:1, rows:1},
            gold:{image:'images/gold.svg', columns:2, rows:1}
        },
        fruitSize:42, itemSize:55,
        gold:{size:51, spinMs:1350, flashMs:1100, fastMs:440, warningMs:3000},
        // 每次呼吸的毫秒數、光暈半徑與強度。
        glow:{periodMs:1900, radius:43, intensity:0.9, color:'#ffbe32'},
        fruits:[5,6,7,8,9,10,11]
    },
    items: [
        {id:'crownCoin', sheet:'crown', icon:0, level:1, action:'doubleCoins', lucky:true,
            chance:0.5, once:true, glow:'#ffae00', size:67, periodMs:1650},
        {
            id:'goldRush', sheet:'gold', icon:0, level:1, action:'startGoldRush', lucky:true,
            once:true, glow:'#ffcf19',
            chance:0.2,       // 每局出現機率，0 為不出現，1 為必出
            durationMs:15000, // 持續時間（毫秒），1000 毫秒等於 1 秒
            coinValue:1       // 每枚金幣的獎勵金額，皇冠翻倍前計算
        },
        {id:'star', glow:'#ffb000', icon:0, level:1, seconds:5},
        {id:'poison', glow:'#bc48ff', harmful:true, action:'poison', icon:1, level:2},
        {id:'double', glow:'#00c8ec', icon:2, level:4, seconds:7},
        {id:'ice', glow:'#519bff', icon:3, level:6, seconds:6},
        {id:'shield', glow:'#ff679a', icon:4, level:8, seconds:10}
    ]
}




