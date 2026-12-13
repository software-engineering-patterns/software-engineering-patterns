---
title: डेथ मार्च
slug: डेथ-मार्च
category: anti-patterns
kind: anti-pattern
summary: एक project जिसे सब बर्बाद देख सकते हैं एक असंभव समय-सीमा की ओर चलता रहता है, एक योजना के बजाय overtime से जुड़ा हुआ।
aliases:
  - डेथ मार्च
  - मृत्यु यात्रा
  - मिशन इम्पॉसिबल प्रोजेक्ट
  - क्रंच
  - Death March
  - Mission Impossible Project
  - Crunch
tags:
  - project-management
  - estimation
  - sustainable-pace
  - team-health
  - scheduling
related:
  - टिकाऊ-गति
  - देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना
  - हीरो-डेवलपर
  - टाइमबॉक्सिंग
  - मिनिमम-वायबल-प्रोडक्ट
  - वर्क-इन-प्रोग्रेस-सीमा
  - बिग-बैंग-रीराइट
  - मशरूम-मैनेजमेंट
---
# डेथ मार्च

## सारांश

एक death march एक project है जिसकी समय-सारणी, budget, staffing, या दायरा वास्तविकता से इतना बाहर है कि इस पर काम करने वाले लोग जानते हैं कि यह विफल होगा, फिर भी यह जारी रहता है। योजना पर फिर से बातचीत करने के बजाय, संगठन अधिक घंटे माँगता है: शामें, सप्ताहांत, रद्द छुट्टियाँ। project या तो देर से और टूटा हुआ ship होता है या ढह जाता है, और यह आमतौर पर टीम के एक अच्छे हिस्से को अपने साथ ले जाता है।

## अन्य नाम

Edward Yourdon ने *Death March* (1997) में इस शब्द को नाम दिया और लोकप्रिय बनाया, जो मानक विवेचन बना हुआ है। games उद्योग उसी गतिशीलता को “क्रंच” (crunch) या [crunch time](https://en.wikipedia.org/wiki/Crunch_(video_games)) कहता है। आप “मिशन इम्पॉसिबल प्रोजेक्ट” (mission impossible project), “समुद्र की ओर यात्रा”, या बस “वह project जिसने पिछला साल खा लिया” भी सुनेंगे।

## लक्षण

death marches शायद ही कभी स्वयं की घोषणा करते हैं। ये संकेत, संयोजन में, चेतावनी हैं:

- **समय-सीमा योजना से पहले आई।** एक तिथि एक बिक्री वादे, एक trade show, एक नियामक, या एक कार्यकारी द्वारा तय की गई, और अनुमान को फिर इसमें फ़िट करने के लिए पीछे की ओर काम किया गया। कोई ऐसे पूर्वानुमान की ओर इशारा नहीं कर सकता जिसने तिथि उत्पन्न की।
- **संख्याएँ बेतहाशा ग़लत हैं।** Yourdon की कार्यकारी परिभाषा एक project है जिसके मापदंड सामान्य से 50 प्रतिशत या अधिक से अधिक हैं: एक समझदार अनुमान की ज़रूरत का आधा समय, आधा staff, आधा budget, या दोगुनी features या प्रदर्शन लक्ष्य।
- **overtime योजना है, अपवाद नहीं।** साठ-घंटे के सप्ताह staffing spreadsheet में दिखते हैं। “हम सप्ताहांत पर पूरा कर लेंगे” योजना बैठकों में बिना व्यंग्य के कहा जाता है।
- **तिथि जमे रहते हुए दायरा जमा है।** [project management triangle](https://en.wikipedia.org/wiki/Project_management_triangle) की हर बाधा निश्चित है, इसलिए एकमात्र शेष चर टीम का स्वास्थ्य और product की गुणवत्ता है।
- **स्थिति reports हरी हैं जब तक लाल न हों।** milestones महीनों तक “पटरी पर” reported होते हैं, फिर project सीधे “गंभीर” पर कूदता है। यह अक्सर [मशरूम मैनेजमेंट](../मशरूम-मैनेजमेंट/) से बढ़ता है, जहाँ काम करने वाले लोग और प्रतिबद्धताएँ करने वाले लोग बात नहीं करते।
- **परीक्षण और डिज़ाइन पहले काटे जाते हैं।** code review एक रबर stamp बन जाता है, स्वचालित परीक्षण “launch के बाद के लिए” हैं, और दोष backlog features सूची के सिकुड़ने से तेज़ बढ़ता है।
- **लोग चुपचाप चले जाते हैं।** इस्तीफ़े, बीमारी के दिन, और स्थानांतरण अनुरोध बढ़ते हैं। जो रहते हैं वे अक्सर [हीरो डेवलपर](../हीरो-डेवलपर/) हैं जिन पर project अब निर्भर है।

## कारण

- **अंकगणित पर राजनीति।** प्रतिबद्धता एक अनुबंध जीतने, एक board को संतुष्ट करने, या एक प्रतिस्पर्धी से अधिक बोली लगाने के लिए की गई। Yourdon राजनीति को सबसे सामान्य मूल कारण के रूप में सूचीबद्ध करते हैं: project का वास्तविक लक्ष्य हमेशा घोषित वाला नहीं होता।
- **भोला आशावाद।** टीमें और managers व्यवस्थित रूप से कम आँकते हैं। [planning fallacy](https://en.wikipedia.org/wiki/Planning_fallacy) अच्छी तरह प्रलेखित है, और नई तकनीक, नए domains, और नई टीमें सभी अंतर को चौड़ा करती हैं।
- **विश्वास कि दबाव आउटपुट उत्पन्न करता है।** जिन managers ने एक छोटे प्रयास को एक release बचाते देखा है वे इसे छह महीनों तक सामान्यीकृत करते हैं। DeMarco और Lister *Peopleware* में तर्क देते हैं कि समय दबाव में लोग तेज़ नहीं सोचते; वे कोने काटते हैं।
- **डूबी लागत।** एक वर्ष के निवेश के बाद, रुकना विफलता स्वीकार करने जैसा लगता है, इसलिए संगठन भुगतान करता रहता है। यह project पैमाने पर [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost) जाल है।
- **बुरी ख़बर के लिए कोई तंत्र नहीं।** अगर एक फिसलन की रिपोर्ट करना दंडित होता है, तो फिसलनें तब तक छिपाई जाती हैं जब तक छिपाई न जा सकें। project गुप्त रूप से समय-सारणी ऋण जमा करता है।
- **big-bang दायरा।** एक [बिग बैंग रीराइट](../बिग-बैंग-रीराइट/) या एक “Q4 तक सब कुछ बदलें” program के कोई मध्यवर्ती releases नहीं, इसलिए कोई प्रारंभिक प्रतिक्रिया नहीं कि योजना ग़लत है।
- **staff को अदला-बदली योग्य मानना।** जो नेता मानते हैं कि देर से अधिक लोगों को भर्ती करना समय वापस लाएगा वे सीधे [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law) से टकराते हैं, जो [देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/) में वर्णित है।

## परिणाम

- **गुणवत्ता ढहती है।** थके लोग अधिक ग़लतियाँ करते हैं, और ग़लतियाँ पकड़ने वाले सुरक्षा उपाय (परीक्षण, समीक्षा, डिज़ाइन) पहली चीज़ें थीं जो काटी गईं। launch के बाद दोष गिनती अक्सर बचाए गए समय से अधिक खर्च करती है।
- **उत्पादकता गिरती है, बढ़ती नहीं।** निरंतर overtime हफ़्तों के भीतर आउटपुट जोड़ना बंद कर देता है और फिर rework, त्रुटियों, और थकान के ज़रिए इसे घटाता है। अतिरिक्त घंटे timesheets पर दिखते हैं, product में नहीं।
- **ज्ञान दरवाज़े से बाहर चला जाता है।** जो engineers सिस्टम को सबसे अच्छा समझते हैं वे आमतौर पर वही होते हैं जो पहले burn out होते हैं या छोड़ते हैं, जो एक देर से project को एक अरक्षणीय में बदल देता है।
- **विश्वास दोनों दिशाओं में घटता है।** टीम सीखती है कि अनुमानों को अनदेखा किया जाता है; प्रबंधन सीखता है कि टीम के अनुमान “हमेशा ग़लत” हैं। भविष्य की योजना बदतर होती है क्योंकि कोई संख्याओं पर विश्वास नहीं करता।
- **संगठन इसे दोहराता है।** अगर एक death march ship होता है, चाहे कितनी भी बुरी तरह, नेतृत्व अक्सर निष्कर्ष निकालता है कि विधि ने काम किया। Yourdon नोट करते हैं कि कुछ संगठन death marches को अपने सामान्य संचालन मोड के रूप में चलाते हैं।
- **मानवीय लागत।** स्वास्थ्य समस्याएँ, तनावग्रस्त परिवार, और burnout वास्तविक परिणाम हैं, दुष्प्रभाव नहीं। एक बड़े game studio में crunch के बारे में 2004 के “EA Spouse” खुले पत्र ने ठीक इस पर सार्वजनिक ध्यान खींचा।

## उदाहरण

एक death march शुरू करने वाला निर्णय आमतौर पर एक spreadsheet है। यहाँ एक के पीछे का तर्क है, उस TypeScript के रूप में लिखा जिसका एक योजना उपकरण उपयोग कर सकता है। यह एक निश्चित launch तिथि से शुरू होता है और पूछता है कि इसे पाने के लिए लोगों को कितने घंटे काम करना होगा।

```typescript
interface Epic { name: string; estimatedDays: number }
interface Team { engineers: number; workdaysUntil(date: Date): number }

// "Plan" that fits the work to the date by inflating hours.
export function planToDeadline(epics: Epic[], team: Team, launch: Date) {
  const totalDays = epics.reduce((sum, e) => sum + e.estimatedDays, 0);
  const capacityAtEightHours = team.engineers * team.workdaysUntil(launch);
  const requiredHoursPerDay = (totalDays / capacityAtEightHours) * 8;

  return {
    launch,
    scope: epics.map((e) => e.name), // all of it, non-negotiable
    requiredHoursPerDay: Math.round(requiredHoursPerDay * 10) / 10,
    status: "on track" as const, // by definition
  };
}

const plan = planToDeadline(
  [
    { name: "Checkout rewrite", estimatedDays: 220 },
    { name: "New payment provider", estimatedDays: 140 },
    { name: "Loyalty program", estimatedDays: 160 },
    { name: "Mobile parity", estimatedDays: 180 },
  ],
  { engineers: 6, workdaysUntil: () => 90 },
  new Date("2027-03-15"),
);
console.log(plan.requiredHoursPerDay); // 10.4, so the plan says "work 10.4 hours a day"
```

इस function में हर संख्या एक अकेला बिंदु है। अनुमानों को निश्चित माना जाता है, समय-सीमा निश्चित है, दायरा निश्चित है, और एकमात्र आउटपुट जो हिल सकता है `requiredHoursPerDay` है। function “यह फ़िट नहीं होगा” लौटा नहीं सकता, इसलिए यह कभी नहीं लौटाता। वास्तविक योजना ने यह भी पहले ही मान लिया है कि लोग साढ़े चार महीने तक दिन में 10 घंटे उत्पादक रहते हैं, बिना बीमारी, बिना छँटनी, और बिना rework के, जिनमें से कुछ भी सच नहीं।

## रीफ़ैक्टर किया गया समाधान

एक death march से बाहर निकलने का तरीका चरों को वापस रखना है। समय, दायरा, लोग, और गुणवत्ता सभी निश्चित नहीं हो सकते, और काम किए घंटे एक मुफ़्त चौथा लीवर नहीं हैं। एक स्वस्थ योजना साक्ष्य से पूर्वानुमान करती है, एक [टिकाऊ गति](../टिकाऊ-गति/) रखती है, और दायरे को वह चीज़ बनाती है जो लचीली हो।

ठोस रूप से:

1. **इतिहास से पूर्वानुमान करें, आशा से नहीं।** टीम के मापे throughput (प्रति सप्ताह समाप्त items) का उपयोग करें और एक अकेली तिथि के बजाय परिणामों की सीमा का अनुकरण करें।
2. **दायरे को चर बनाएँ।** काम को मूल्य द्वारा रैंक करें और पूछें कि व्यवसाय द्वारा स्वीकार किए गए विश्वास पर तिथि तक कौन सी slice फ़िट होती है। पहले एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) ship करें।
3. **timeboxes का उपयोग करें।** [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) समय को निश्चित करता है और दायरे को झुकने देता है, जो death-march समीकरण का विपरीत है।
4. **प्रगति में काम को सीमित करें।** एक [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) कम चीज़ें जल्दी समाप्त करती है, इसलिए अगर तिथि जल्दी आती है तो व्यवसाय के पास कुछ ship करने योग्य है।
5. **प्रायिकता रिपोर्ट करें, स्थिति रंग नहीं।** “15 मार्च तक सभी चार epics की हमारी 30 प्रतिशत संभावना है, और पहले दो की 85 प्रतिशत संभावना” एक बातचीत है; “हरा” नहीं।

```typescript
interface BacklogItem { name: string; priority: number; sizeInItems: number }

interface Forecast {
  item: string;
  cumulativeItems: number;
  probabilityByDeadline: number;
}

// Monte Carlo forecast from the last N weeks of measured throughput.
export function forecastScope(
  backlog: BacklogItem[],
  weeklyThroughputHistory: number[],
  weeksUntilDeadline: number,
  trials = 10_000,
  random: () => number = Math.random,
): Forecast[] {
  if (weeklyThroughputHistory.length === 0) throw new Error("Need throughput history");

  const outcomes: number[] = [];
  for (let t = 0; t < trials; t++) {
    let done = 0;
    for (let w = 0; w < weeksUntilDeadline; w++) {
      const sample = weeklyThroughputHistory[Math.floor(random() * weeklyThroughputHistory.length)];
      done += sample ?? 0;
    }
    outcomes.push(done);
  }

  const ranked = [...backlog].sort((a, b) => a.priority - b.priority);
  let cumulative = 0;
  return ranked.map((item) => {
    cumulative += item.sizeInItems;
    const hits = outcomes.filter((o) => o >= cumulative).length;
    return { item: item.name, cumulativeItems: cumulative, probabilityByDeadline: hits / trials };
  });
}

// Usage: ask what fits, at a stated confidence, at a sustainable pace.
const forecast = forecastScope(
  [
    { name: "New payment provider", priority: 1, sizeInItems: 28 },
    { name: "Checkout rewrite", priority: 2, sizeInItems: 44 },
    { name: "Loyalty program", priority: 3, sizeInItems: 32 },
    { name: "Mobile parity", priority: 4, sizeInItems: 36 },
  ],
  [5, 7, 4, 6, 8, 5, 6, 3, 7, 6], // finished items per week, last ten weeks
  18,
);

const committed = forecast.filter((f) => f.probabilityByDeadline >= 0.85).map((f) => f.item);
console.table(forecast);
console.log("Commit to:", committed); // likely only the first one or two epics
```

यह कोड ना कह सकता है। यह “क्या हम 15 मार्च पा सकते हैं?” को “हम 15 मार्च तक विश्वास के साथ क्या दे सकते हैं?” में बदलता है, और उत्तर प्रायिकताओं के साथ एक रैंक की गई सूची है जिसके विरुद्ध एक product owner व्यापार कर सकता है। यह सामान्य काम के घंटे मानता है, क्योंकि throughput इतिहास सामान्य काम के घंटों पर मापा गया। अगर उत्तर अभी भी अस्वीकार्य है, तो बातचीत उन लीवरों पर जाती है जो वास्तव में काम करते हैं: दायरा काटना, तिथि खिसकाना, या काम कम करना (बनाने के बजाय ख़रीदना, एक platform छोड़ना), घंटों पर नहीं।

अगर आप पहले से एक death march के अंदर हैं, Yourdon की व्यावहारिक सलाह अभी भी लागू है: दायरे पर जल्दी और बार-बार बातचीत करें, features को निर्ममता से must, should, और could में छाँटें, टीम को अनावश्यक प्रक्रिया से बचाएँ, और व्यक्तिगत रूप से तय करें कि क्या project आपके स्वास्थ्य के लायक है। कभी-कभी सबसे पेशेवर चीज़ जो आप कर सकते हैं वह प्रायिकता को दृश्य बनाना और जोखिम के स्वामी लोगों को तय करने देना है।

## कब उपयोग करें

एक death march की योजना बनाने का कोई अच्छा कारण नहीं, लेकिन एक छोटा, सीमित प्रयास कभी-कभी एक उचित, जानबूझकर चुनाव है:

- **वास्तविक परिणामों के साथ एक कठोर बाहरी समय-सीमा।** एक नियामक अनुपालन तिथि, एक सक्रिय रूप से शोषित भेद्यता के लिए एक सुरक्षा पैच, या एक अनुबंधीय गो-लाइव जहाँ इसे चूकना कुछ थके हफ़्तों से कहीं अधिक खर्च करता है। तब भी, इसे दिनों या कुछ हफ़्तों तक रखें।
- **एक वास्तविक आपातकाल।** एक प्रोडक्शन आउटेज या डेटा-हानि घटना सभी-हाथ प्रयास को उचित ठहराती है। इसे एक घटना के रूप में मानें, रोटेशन और आराम के साथ, एक समय-सारणी के रूप में नहीं।
- **एक स्पष्ट अंत के साथ एक स्वैच्छिक प्रयास।** एक छोटी टीम जो पूरी जानकारी और वास्तविक सहमति के साथ एक लॉन्च विंडो के लिए दौड़ना चुनती है, और जिसे बाद में छुट्टी मिलती है।
- **स्पष्ट रूप से एक लंबे दाँव के रूप में ढाला गया एक प्रोजेक्ट।** योरडन “कामिकाज़े” प्रोजेक्टों का वर्णन करते हैं जिनमें टीमें यह जानते हुए जुड़ती हैं कि संभावनाएँ ख़राब हैं, अनुभव या उद्देश्य के लिए। अगर सब जानते और सहमत हैं, तो यह एक जुआ है, एक धोखा नहीं।

## कब उपयोग न करें

- **जब समय-सीमा मनमानी है।** अगर तिथि एक slide, एक तिमाही सीमा, या एक इच्छा से आई, तो इस पर बातचीत करें; इसके लिए staff न करें।
- **जब प्रयास कुछ हफ़्तों से अधिक चलेगा।** निरंतर overtime से आउटपुट सामान्य आउटपुट से नीचे गिरता है, इसलिए लंबे crunches धीमे और साथ ही अधिक क्रूर हैं।
- **जब launch के बाद गुणवत्ता मायने रखती है।** एक death march में बने सिस्टम वर्षों तक अपने दोष और shortcuts ढोते हैं। अगर आपको इसे बनाए रखना है, तो आप crunch के लिए ब्याज के साथ भुगतान करेंगे।
- **जब टीम की कोई आवाज़ नहीं।** overtime जो सहमत के बजाय मान लिया जाता है वह तरीका है जिससे संगठन अपने सर्वश्रेष्ठ लोगों को खोते हैं।
- **जब लोगों को जोड़ना प्रस्तावित सुधार है।** देर से staffing आमतौर पर चीज़ों को और देर करती है; [देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/) देखें।
- **जब संगठन यह हर वर्ष करता है।** एक आवर्ती death march एक योजना और संस्कृति समस्या है, और सुधार इसमें है कि प्रतिबद्धताएँ कैसे की जाती हैं, इसमें नहीं कि लोग कितनी मेहनत करते हैं।

## संबंधित पैटर्न

- [टिकाऊ गति](../टिकाऊ-गति/): वह अभ्यास जिसे एक death march छोड़ देता है, और वह आधार रेखा जिसे कोई भी ईमानदार पूर्वानुमान मानता है।
- [देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/): एक death march के स्पष्ट रूप से देर होने पर सबसे सामान्य ग़लत उपाय।
- [हीरो डेवलपर](../हीरो-डेवलपर/): death marches नायक बनाते हैं और उन पर निर्भर होते हैं, फिर उन्हें burn out कर देते हैं।
- [मशरूम मैनेजमेंट](../मशरूम-मैनेजमेंट/): वह जानकारी अंतर जो एक बर्बाद योजना को महीनों तक “हरा” रहने देता है।
- [बिग बैंग रीराइट](../बिग-बैंग-रीराइट/): death marches का एक बार-बार स्रोत, क्योंकि सब कुछ होने तक कोई ship करने योग्य परिणाम नहीं।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): समय निश्चित करता है और दायरे को लचीला करता है, जो एक death march का संरचनात्मक विपरीत है।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): जब पूरा दायरा फ़िट नहीं होगा तो व्यवसाय को ship करने के लिए कुछ वास्तविक देता है।
- [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/): मूल्य क्रम में काम समाप्त करता है ताकि आंशिक delivery संभव हो।

## संदर्भ और आगे पढ़ने के लिए

- Edward Yourdon, *Death March: The Complete Software Developer's Guide to Surviving "Mission Impossible" Projects*, Prentice Hall, 1997। दूसरा संस्करण *Death March* के रूप में प्रकाशित, Prentice Hall, 2003। विषय पर परिभाषित पुस्तक।
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; वर्षगाँठ संस्करण 1995। Brooks's law का स्रोत और देर से projects के और देर होने का क्लासिक विश्लेषण।
- Tom DeMarco और Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987; तीसरा संस्करण, Addison-Wesley, 2013। overtime, दबाव, और समय दबाव में लोग बेहतर काम क्यों नहीं करते पर।
- Tom DeMarco, *Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*, Broadway Books, 2001। तर्क देता है कि संगठनों को अनुकूलन के लिए आरक्षित क्षमता चाहिए।
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; Cynthia Andres के साथ दूसरा संस्करण, 2004। 40-घंटे सप्ताह अभ्यास प्रस्तुत करता है, वह विचार जिसे अधिकांश टीमें अब sustainable pace कहती हैं।
- Steve McConnell, *Software Estimation: Demystifying the Black Art*, Microsoft Press, 2006। अनुमानों, लक्ष्यों, और प्रतिबद्धताओं को कैसे अलग करें।
- Daniel S. Vacanti, *Actionable Agile Metrics for Predictability*, ActionableAgile Press, 2015। delivery तिथियों के लिए throughput-आधारित पूर्वानुमान और Monte Carlo अनुकरण।
- Wikipedia, “Death march (project management)”। <https://en.wikipedia.org/wiki/Death_march_(project_management)>
- Wikipedia, “Crunch (video games)”। <https://en.wikipedia.org/wiki/Crunch_(video_games)>
