// What wheelchair users themselves say to check, word for word, from pages I opened on 2026-12-24.
// `npm run check:quotes` opens the three pages again and fails if any words are no longer there.
export const SOURCES = {
  tips: { who: 'A wheelchair user, in a list of over 100 tips, May 2026', short: 'A wheelchair user, 2026', url: 'https://adaptdefy.com/blogs/wheelchair/we-asked-100-people-answered-heres-their-hacks-for-wheelchair-clothing' },
  panel: { who: 'A wheelchair user who tested clothes for a shop, January 2025', short: 'A wheelchair user, 2025', url: 'https://businessdisabilityforum.org.uk/primark-adaptive-clothing-range/' },
  forum: { who: 'A wheelchair user at a University of Washington forum, January 2000', short: 'A wheelchair user, 2000', url: 'https://sci.washington.edu/info/forums/reports/fashion_solutions.asp' },
  forumReport: { who: 'About a wheelchair user, in a University of Washington forum report, January 2000', short: 'About a wheelchair user, 2000', url: 'https://sci.washington.edu/info/forums/reports/fashion_solutions.asp', reported: true },
};
// `spot` is where to look on the seated picture, as shares of its width and height.
// A quote with two parts had other words between them.
export const NOTES = {
  'striped-shirt': [
    { check: 'Check the sleeves', spot: [0.6, 0.5], said: ["I love wearing 3/4 sleeve shirts. If they end at the elbow it's much less likely to interfere with the wheels."], from: 'tips' },
    { check: 'Check the cuffs', spot: [0.35, 0.51], said: ['Soft snagless hair elastics take care of your long sleeves. I fold my cuffs over them so I can keep my sleeves exactly where I want them.'], from: 'tips' }],
  'velvet-coat': [
    { check: 'Check where the hem ends', spot: [0.55, 0.8], said: ['the much-envied cropped trench coat – designed for seated wheelchair users – the perfect length'], from: 'panel' },
    { check: 'Check for loose cuffs', spot: [0.57, 0.5], said: ['No loose sweaters for women, I always get them caught on the side of my chair.'], from: 'tips' }],
  'denim-jacket': [
    { check: 'Check the waist', spot: [0.6, 0.55], said: ["I like crop tops or shorter length shirts because I don't like the bunching around my waist."], from: 'tips' },
    { check: 'Check the bulk', spot: [0.56, 0.4], said: ['I never found a jacket that was comfortable for me,', "They're all too bulky."], from: 'forum' }],
  'yellow-dress': [
    { check: 'Check the skirt', spot: [0.4, 0.75], said: ["For women and anyone who wants to wear a skirt, don't wear anything below the knee, not too floaty"], from: 'tips' },
    { check: 'Check the hips', spot: [0.6, 0.56], said: ['With skirts, fitted around hips then fuller to stop them riding up round your thighs.'], from: 'tips' }],
  'striped-vest': [
    { check: 'Check what sits at your back', spot: [0.66, 0.46], said: ['Tops without zips on the back, sharp on your back.'], from: 'tips' },
    { check: 'Check how it goes on', spot: [0.52, 0.38], said: ['Soft cotton stretch material with soft openings, easy to get on and off without losing balance and no pressure points.'], from: 'tips' }],
  'green-trousers': [
    { check: 'Check the leg length', spot: [0.33, 0.8], said: ['Buy one size larger in inseam because otherwise the pants ride up your ankles when sitting.'], from: 'tips' },
    { check: 'Check the back pockets', spot: [0.62, 0.56], said: ['Remove the pockets of the backside of the jeans. Makes them smoother and reduces risk of pressure sores.'], from: 'tips' }],
  'patchwork-coat': [
    { check: 'Check where the hem ends', spot: [0.63, 0.74], said: ['the much-envied cropped trench coat – designed for seated wheelchair users – the perfect length'], from: 'panel' },
    { check: 'Check how it opens', spot: [0.5, 0.42], said: ['Two way zipper jackets and cross body bags worn across the chest, not the back, are reachable quickly.'], from: 'tips' }],
  'suit-jacket': [
    { check: 'Check the sleeves', spot: [0.55, 0.53], said: ["Gauntlets to protect sleeves when they can't be tight, that jacket to a meeting etc."], from: 'tips' },
    { check: 'Check how short it is', spot: [0.62, 0.58], said: ["he found that a shorter jacket, with three rather than two buttons, stayed neat and didn't gap open in front."], from: 'forumReport' }],
};
