const english=[
  /^(?:mother)?f(?:u?ck|uk)(?:s|ed|er|ers|ing|in|off|you|up|face|head|wit)?$/,
  /^(?:bull|dog|horse|dip|holy|bat)?sh(?:i|y)?t(?:s|ty|ting|ted|head|face|show)?$/,
  /^(?:sonofa)?b(?:i|y)?tch(?:es|y|ing)?$/,
  /^(?:dick|prick|cock|cunt|twat|wank|whor|slut)(?:s|es|e|y|ish|er|ers|ing|head|face|bag|boy|sucker)?$/,
  /^(?:(?:ass|arse)hole|jackass|dumbass|bastard|piss|damn|goddamn)(?:s|ed|ing)?$/,
  /^(?:fagg?(?:ot)?|nigg(?:er|a))(?:s)?$/,
];
const russian=[
  /^(?:(?:на|по|до|за|о|от|про|пере|ни|не|под|вы|с|хуе|об|нах|при|рас|раз){0,3})(?:ху[йеяюиё]|хер|хрен|хуй)(?:[а-я]{0,15})$/,
  /^(?:(?:на|по|до|за|о|от|про|пере|вы|с|у|под|при|над|об|без|рас|раз){0,3})[её](?:б[ауиоыьлнуе]|бан|бат|буч)(?:[а-я]{0,15})$/,
  /^(?:(?:на|по|за|о|от|про|пере|при|вы|с|под|у|рас|раз){0,3})(?:п[ие]зд|бл[яе]|пид[оае]р|пед[ие]к|муда|манда|залуп)(?:[а-я]{0,15})$/,
  /^(?:сука|суки|суку|суке|сукой|сукин|суч(?:ка|ки|ку|ье|ара|ий)|сволоч[ьи]|гандон(?:ы|а|ом)?|(?:говн|дерьм)[а-я]{0,10})$/,
];
const transliterated=/^(?:(?:na|po|za|vy|pro|ot|do|pere|pod|ne){0,2})(?:kh?u(?:i|y|j|e|ya|ju|yu)|(?:y|j)?eb(?:a|u|i|l)|p[ie]zd|bl(?:ya|ja|ia)|pidor|mudak|suka|suki|suchka|gandon|govno)[a-z]{0,11}$/;
const toLatin={а:'a',в:'b',с:'c',е:'e',к:'k',м:'m',н:'h',о:'o',р:'p',т:'t',у:'y',х:'x',і:'i',ѕ:'s',ӏ:'l','0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','8':'b','@':'a','$':'s'};
const toCyrillic={a:'а',b:'в',c:'с',e:'е',k:'к',m:'м',h:'н',o:'о',p:'р',t:'т',y:'у',x:'х',u:'у',i:'и','0':'о','3':'з','4':'ч','6':'б','@':'а'};
const replace=(word,map)=>Array.from(word,char=>map[char]??char).join('');
const safeRussian=/^(?:бляха|бляхи|бляшка|бляшки|бляшек|педикюр[а-я]*|мандат[а-я]*|мандарин[а-я]*|херсон[а-я]*|херес[а-я]*|хреновин[а-я]*|сукон[а-я]*|ебенов[а-я]*|суккулент[а-я]*)$/;
const safeEnglish=/^(?:cocktail|cockpit|cockerel|dickens|dickinson)s?$/;
const squeezed=word=>word.replace(/(.)\1{2,}/gu,'$1');

function isBlockedWord(word) {
  const approximateLatin=replace(word,toLatin);
  if(!safeEnglish.test(approximateLatin)&&english.some(pattern=>pattern.test(approximateLatin)||pattern.test(squeezed(approximateLatin)))) return true;
  if(transliterated.test(approximateLatin)) return true;
  if(!/\p{Script=Cyrillic}/u.test(word)) return false;
  const approximateRussian=replace(word,toCyrillic);
  return !safeRussian.test(approximateRussian)&&russian.some(pattern=>pattern.test(approximateRussian)||pattern.test(squeezed(approximateRussian)));
}

export function containsProfanity(value) {
  const normalized=value.normalize('NFKC').toLowerCase().normalize('NFD')
    .replace(/е\u0308/gu,'ё').replace(/и\u0306/gu,'й')
    .replace(/[\p{M}\p{Cf}]/gu,'');
  const words=normalized.match(/[\p{L}\p{N}@$]+/gu)??[];
  return words.some((word,index)=>{
    if(isBlockedWord(word)) return true;
    if(word.length>2) return false;
    let combined=word;
    for(let i=index+1;i<Math.min(index+9,words.length);i++){
      if(words[i].length>5) break;
      combined+=words[i];
      if(isBlockedWord(combined)) return true;
      if(words[i].length>2) break;
    }
    return false;
  });
}
