/* 5th value: the phone's safe-area insets, as Safari reports them when the page asks for viewport-fit=cover (the game does).
   the screens this job looks at: name, CSS width, CSS height, millimetres per CSS px (from the makers' ppi: 460@3, 326@2, 416@2.625, S8 5.8in 360 px wide, desktop about 96 ppi) */
module.exports = [
  ['iPhone14 up', 390, 664, .166], ['iPhone14 up -50', 390, 614, .166],
  ['iPhoneSE1 up', 320, 568, .156], ['iPhoneSE3 up bars', 375, 553, .156], ['iPhoneSE3 up bars -50', 375, 503, .156],
  ['Pixel7 up', 412, 839, .160], ['Pixel7 up -50', 412, 789, .160],
  ['S8 up', 360, 740, .179], ['S8 up bars', 360, 612, .179], ['S8 up bars -50', 360, 562, .179],
  ['iPad up 3:4', 768, 1024, .156],
  ['iPhone14 side', 750, 340, .166], ['iPhone14 side -50', 750, 290, .166],
  ['iPhone14 side cover', 844, 340, .166, { top: 0, left: 47, right: 47, bottom: 21 }], ['iPhoneSE1 side', 568, 320, .156], ['iPhoneSE3 side', 667, 331, .156],
  ['Pixel7 side', 863, 360, .160], ['Pixel7 side -50', 863, 310, .160],
  ['S8 side', 740, 360, .179], ['S8 side bars', 740, 280, .179],
  ['iPad side 4:3', 1024, 768, .156], ['desk 16:10', 1024, 640, .26], ['desk 16:9', 1280, 720, .26], ['desk big 16:9', 1920, 1080, .26]
];
