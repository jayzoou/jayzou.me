import type { DailyMood } from '../../shared/activity'
import type { CatAction } from '../../shared/deskCat'

export type WorkMood = 'night' | 'rain' | 'weekend' | 'codingMusic'
export type CatMood = DailyMood | WorkMood
export type CatHint = CatAction | 'yawn' | 'window' | 'tilt'
export type CatLine = { text: string } & Record<CatAction, string>

export const catMoods = {
  work2: {
    action: 'pet',
    lines: [
      {
        text: '陪 Jay 忙了 2 小时，借你的手枕一下～',
        pet: '呼噜……这个枕头刚刚好～',
        feed: '先垫垫肚子，再枕你的手～',
      },
      {
        text: '敲了 2 小时键盘，想蹭蹭你的手～',
        pet: '这边蹭好了，换另一边～',
        feed: '咦，蹭一蹭还能掉小鱼干？',
      },
      {
        text: '今天上了 2 小时班，脑袋给你，揉揉？',
        pet: '嗯嗯，耳朵后面也揉揉～',
        feed: '啊呜～嘴巴替脑袋谢谢你！',
      },
    ],
  },
  work5: {
    action: 'feed',
    lines: [
      {
        text: '陪 Jay 忙了 5 小时，好累好累喵……',
        pet: '嗯……再蹭一下就满血啦～',
        feed: '好累……咦？小鱼干！我来啦！',
      },
      {
        text: '今天干了 5 小时活，爪爪都要睡着了～',
        pet: '轻一点，别吵醒我的爪爪～',
        feed: '啊呜～爪爪歇着，嘴巴开工！',
      },
      {
        text: '上了 5 小时班，能给小鱼干吗？',
        pet: '咦，你手上有小鱼干的香味～',
        feed: '真给我呀？啊呜～好香！',
      },
    ],
  },
  music5: {
    action: 'pet',
    lines: [
      {
        text: '今天听了 5 首歌，心情好到冒泡泡～',
        pet: '嘿嘿，泡泡都蹭到你手上啦～',
        feed: '咔嚓！咦，泡泡破了一个～',
      },
      {
        text: '一眨眼就听了 5 首，尾巴还在打拍子呢～',
        pet: '脑袋给你摸，尾巴还忙着呢～',
        feed: '嚼嚼嚼……咦，跟尾巴一个拍子！',
      },
      {
        text: '今天听了 5 首歌，想听我唱一首吗？',
        pet: '喵～喵呜～这首送给你！',
        feed: '啊呜，等我咽下去就开唱！',
      },
    ],
  },
  music15: {
    action: 'feed',
    lines: [
      {
        text: '听了 15 首歌，副歌我都会喵啦！',
        pet: '喵喵喵～哎呀，摸得我忘词了……',
        feed: '喵喵……啊呜！这句是临时加的～',
      },
      {
        text: '今天听了 15 首，尾巴跳累啦～',
        pet: '呼噜……尾巴也想让你摸摸～',
        feed: '一闻到鱼干，尾巴又翘起来啦！',
      },
      {
        text: '听了 15 首啦，下一首轮到我唱！',
        pet: '喵～喵呜～谢谢你来听我的演唱会！',
        feed: '开唱前先来一口，润润嗓子～',
      },
    ],
  },
  night: {
    action: 'pet',
    lines: [
      {
        text: 'Jay 怎么还不睡呀，我都困了……',
        pet: '呼噜……再摸下去真要睡着啦～',
        feed: '夜宵！我两只眼睛都醒啦！',
      },
      {
        text: '嘘……我只闭一只眼，另一只陪 Jay～',
        pet: '糟了，另一只也闭上了……',
        feed: '不用睁眼，鼻子找得到～',
      },
      {
        text: 'Jay 还在忙，借我靠着你眯一会儿？',
        pet: '就靠这儿啦，先别走哦……',
        feed: '吃完这口，还能靠着你眯会儿吗？',
      },
      {
        text: '我没睡呀，刚刚那个眨眼有点长……',
        pet: '那我再眨一小会儿……',
        feed: '看吧！鱼干一来我就睁眼了！',
      },
    ],
  },
  rain: {
    action: 'pet',
    lines: [
      {
        text: '外面下雨了，好适合窝着发呆呀～',
        pet: '你听，雨声里多了一点呼噜声～',
        feed: '窝着吃鱼干，好像更香了～',
      },
      {
        text: '雨点在敲窗，谁在外面找我呀？',
        pet: '原来你在这边呀～',
        feed: '咔嚓咔嚓……雨点也跟着我嚼呢！',
      },
      {
        text: '窗上两滴雨在赛跑，左边那滴加油！',
        pet: '哎呀，一蹭就看丢了！',
        feed: '啊呜……刚才哪滴赢啦？',
      },
    ],
  },
  weekend: {
    action: 'pet',
    lines: [
      {
        text: '说好的周末呢，喵？',
        pet: '嘿嘿，有你陪我玩就像过周末啦～',
        feed: '周末加餐！给 Jay 留一条吧～',
      },
      {
        text: '周末嘛，键盘换成毛线球好不好？',
        pet: '你的手也好玩，我抱住啦～',
        feed: '换成小鱼干也行！',
      },
      {
        text: '周末我只想敲两个字，放假！',
        pet: '呼噜～那我就当你准假啦！',
        feed: '再敲两个字，加餐！',
      },
    ],
  },
  codingMusic: {
    action: 'pet',
    lines: [
      {
        text: '阿橘负责敲代码，jay 负责打拍子～',
        pet: '呼噜呼噜～这下连伴奏都有啦！',
        feed: '咔嚓，咔嚓……这两拍归我啦～',
      },
      {
        text: '跟着歌敲代码，差点多敲个分号～',
        pet: '手一摸，爪一抖……又多了一个！',
        feed: '啊呜～这次两只爪都用来捧鱼干！',
      },
      {
        text: '听，间奏这段是我用键盘弹的～',
        pet: '呼噜～这段和声算咱俩的！',
        feed: '咔嚓！刚好赶上最后一拍～',
      },
    ],
  },
} satisfies Record<CatMood, { action: CatAction; lines: CatLine[] }>

export function moodHint(mood: CatMood): CatHint {
  if (mood === 'night') return 'yawn'
  if (mood === 'rain') return 'window'
  if (mood === 'weekend') return 'tilt'
  return catMoods[mood].action
}
