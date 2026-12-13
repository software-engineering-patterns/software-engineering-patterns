---
title: इनवर्स कॉनवे मैन्यूवर
slug: इनवर्स-कॉनवे-मैन्यूवर
category: organizational
kind: pattern
summary: अपनी टीम संरचना को उस software architecture से मेल खाने के लिए डिज़ाइन करें जो आप चाहते हैं, ताकि Conway's Law सिस्टम को उस architecture से दूर के बजाय उसकी ओर खींचे।
aliases:
  - इनवर्स कॉनवे मैन्यूवर
  - उलटा कॉनवे युक्ति
  - विपरीत कॉनवे युक्ति
  - Inverse Conway Maneuver
  - Reverse Conway Maneuver
  - Inverse Conway
tags:
  - organization
  - architecture
  - team-topology
  - socio-technical
related:
  - कॉनवे-का-नियम
  - स्ट्रीम-अलाइन्ड-टीम
  - सर्विस-पर-टीम
  - बाउंडेड-कॉन्टेक्स्ट
  - सबडोमेन-के-अनुसार-विभाजन
  - माइक्रोसर्विस-आर्किटेक्चर
  - आर्किटेक्चर-फ़िटनेस-फ़ंक्शन
  - डिस्ट्रिब्यूटेड-मोनोलिथ
---
# इनवर्स कॉनवे मैन्यूवर

## सारांश

Inverse Conway Maneuver [कॉनवे का नियम](../कॉनवे-का-नियम/) को एक अवलोकन से एक उपकरण में बदलता है। अपनी वर्तमान टीमों को architecture तय करने देने के बजाय, आप तय करते हैं कि आप कौन सा architecture चाहते हैं, फिर उससे मेल खाने के लिए टीमों, स्वामित्व, और संचार पथों को आकार देते हैं। संगठन डिज़ाइन का पहला मसौदा बन जाता है।

## अन्य नाम

विपरीत कॉनवे युक्ति (Reverse Conway Maneuver), या केवल “inverse Conway”। Thoughtworks Technology Radar ने इसे जनवरी 2015 में Trial ring में रखा, और Matthew Skelton और Manuel Pais की *Team Topologies* ने इसे टीम डिज़ाइन का एक केंद्रीय विचार बनाया।

## उद्देश्य

पहले वह टीम संरचना बनाकर एक लक्ष्य architecture प्राप्त करें जो स्वाभाविक रूप से इसे उत्पन्न करेगी, और फिर जैसे-जैसे दोनों विकसित होते हैं टीम सीमाओं और सिस्टम सीमाओं को संरेखित रखें।

## समस्या

एक logistics कंपनी एक अकेला shipping platform चलाती है। इसका engineering विभाग तकनीकी परत द्वारा संगठित है: एक frontend टीम, एक API टीम, एक data टीम, और एक operations टीम। नेतृत्व platform को quoting, booking, tracking, और billing के लिए सर्विसों में बाँटना चाहता है, ताकि व्यवसाय का हर हिस्सा अपनी गति से चल सके।

architects चार सर्विसों के साथ एक सुंदर लक्ष्य आरेख प्रकाशित करते हैं, हर एक अपने डेटा की स्वामी। फिर ज़्यादा कुछ नहीं होता। API टीम अपने कोड को चार folders में बाँटती है, लेकिन फिर भी उन्हें एक साथ release करती है क्योंकि यह एक backlog वाली एक टीम है। data टीम एक साझा schema रखती है, क्योंकि यह एक टीम है और इसी तरह यह काम संभाल सकती है। frontend टीम एक अकेला app रखती है जो एक साझा client के ज़रिए सभी चार “सर्विसों” को बुलाता है। हर सुविधा को अभी भी हर टीम चाहिए। अठारह महीनों के बाद, चार deployables हैं जिन्हें एक साथ ship होना और एक database साझा करना है: एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/)।

architecture विफल हुआ क्योंकि संगठन अभी भी पुराने जैसा आकार लिए था। Conway's Law हर दिन, हर योजना बैठक और हर handoff में योजना के विरुद्ध काम कर रहा था, और कोई आरेख इसे वोट में हरा नहीं सका।

## संदर्भ और प्रभावी कारक

- **संचार डिज़ाइन को आकार देता है।** टीमें वहाँ interfaces बनाती हैं जहाँ उन्हें समन्वय करना है और जहाँ नहीं करना वहाँ कोड merge करती हैं।
- **architecture योजनाएँ कमज़ोर हैं, टीम संरचनाएँ मज़बूत।** लोग अपने backlog, अपने manager, और अपने on-call rotation का पालन करते हैं, एक wiki पर एक आरेख का नहीं।
- **पुनर्गठन महँगा है।** यह संबंधों, करियर, और वितरण को बाधित करता है। पहला प्रयास ग़लत होने के कारण इसे दो बार करना बदतर है।
- **मौजूदा कोड नई टीमों का विरोध करता है।** नई टीमें एक ऐसा codebase विरासत में पाती हैं जिसकी सिलाइयाँ पुरानी टीमों ने खींचीं, इसलिए कुछ समय के लिए स्वामित्व गड़बड़ होगा।
- **संज्ञानात्मक भार सीमित है।** गुणवत्ता गिरने से पहले एक टीम केवल इतने domain और technology की स्वामी हो सकती है। लक्ष्य सीमाओं को उसमें फ़िट होना है जो एक टीम अपने दिमाग़ में रख सके।
- **व्यवसाय चलता रहता है।** संरचना बदलते समय आपको सुविधाएँ वितरित करते रहना होगा।

## समाधान

जो architecture आप चाहते हैं उससे पीछे की ओर उन टीमों तक काम करें जो इसे उत्पन्न करेंगी।

1. **लक्ष्य सीमाएँ चुनें।** उन्हें व्यावसायिक क्षमताओं या subdomains पर आधारित करें ([सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) और [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) देखें), इस आकार की कि एक टीम हर एक की स्वामी हो सके।
2. **उन सीमाओं के आसपास टीमें डिज़ाइन करें।** दीर्घजीवी, cross-functional टीमें बनाएँ, आमतौर पर [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/), हर एक एक सीमा की शुरू से अंत तक स्वामी: user interface, तर्क, डेटा, और संचालन।
3. **स्पष्ट स्वामित्व सौंपें।** हर module, सर्विस, pipeline, और database को ठीक एक स्वामी टीम मिलती है। एक घटक का साझा स्वामित्व चुपचाप पुराने संचार पथों को फिर से बनाता है।
4. **संचार पथों को आकार दें।** तय करें कि किन टीमों को अक्सर बात करनी चाहिए (वे एक उभरते interface पर सहयोग करती हैं) और किन्हें केवल एक स्थिर API के ज़रिए परस्पर क्रिया करनी चाहिए। दूसरे प्रकार को default बनाएँ।
5. **कोड को टीमों की ओर ले जाएँ।** धीरे-धीरे refactor करें, अक्सर एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) के साथ, ताकि हर टीम का कोड अलग से build और deploy योग्य बने।
6. **सीमाओं की रक्षा करें।** [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/) उपयोग करें जो build विफल करें जब कोड अपने प्रकाशित interface के अलावा किसी अन्य तरीके से एक टीम सीमा पार करे।

प्रतिभागी हैं:

- **लक्ष्य architecture**: वे सीमाएँ जो आप चाहते हैं, domains या सर्विसों के रूप में व्यक्त।
- **टीमें**: दीर्घजीवी समूह जो हर एक एक या अधिक सीमाओं के स्वामी हैं।
- **स्वामित्व map**: कौन सी टीम किसकी स्वामी है इसका आधिकारिक record।
- **परस्पर क्रिया मोड**: टीमों से एक-दूसरे के साथ कैसे काम करने की अपेक्षा है (*Team Topologies* के शब्दों में सहयोग, एक सर्विस का उपभोग, सुविधा)।
- **रेलिंग**: स्वचालित जाँचें जो कोड को स्वामित्व map से संरेखित रखती हैं।

## संरचना

```mermaid
flowchart TB
    T[Target architecture: quoting, booking, tracking, billing] --> O[Design teams around target boundaries]
    O --> Q[Quoting team]
    O --> B[Booking team]
    O --> K[Tracking team]
    O --> L[Billing team]
    Q --> QS[Quoting service and data]
    B --> BS[Booking service and data]
    K --> KS[Tracking service and data]
    L --> LS[Billing service and data]
    QS -- published API --> BS
    BS -- events --> KS
    BS -- events --> LS
    G[Fitness functions] -. enforce .-> QS
    G -. enforce .-> BS
    G -. enforce .-> KS
    G -. enforce .-> LS
```

क्रम ऊपर से नीचे चलता है। लक्ष्य architecture पहले आता है, टीमें उससे डिज़ाइन होती हैं, और हर टीम फिर एक हिस्सा बनाती है और उसकी स्वामी होती है। सर्विसों के बीच interfaces टीमों के बीच नियोजित परस्पर क्रिया पथों के अनुरूप हैं। fitness functions कोड को ईमानदार रखते हैं जब समय-सीमाएँ किसी को एक सीमा के पार एक shortcut लेने को ललचाती हैं।

## उदाहरण

युक्ति ज़्यादातर संगठनात्मक है, लेकिन रेलिंग कोड हैं। यह TypeScript जाँच एक monorepo पर continuous integration में चलती है। यह स्वामित्व map पढ़ती है जो लक्ष्य टीम संरचना encode करता है और तब विफल होती है जब एक टीम का कोड दूसरी टीम के सार्वजनिक प्रवेश बिंदु के बजाय उसके internals import करता है। अलग deployment pipelines और database अनुमतियों जैसा infrastructure runtime पर वही नियम लागू करता है।

```typescript
type Team = "quoting" | "booking" | "tracking" | "billing" | "platform";

interface Boundary {
  team: Team;
  root: string;      // directory the team owns
  publicApi: string; // the only file other teams may import
}

interface ImportEdge {
  file: string;      // importing file
  specifier: string; // resolved path of the imported module
}

interface Violation {
  file: string;
  imported: string;
  fromTeam: Team;
  toTeam: Team;
  reason: string;
}

// The target organization, expressed as code. Changing a team boundary is a reviewed change here.
const boundaries: readonly Boundary[] = [
  { team: "quoting", root: "domains/quoting/", publicApi: "domains/quoting/index.ts" },
  { team: "booking", root: "domains/booking/", publicApi: "domains/booking/index.ts" },
  { team: "tracking", root: "domains/tracking/", publicApi: "domains/tracking/index.ts" },
  { team: "billing", root: "domains/billing/", publicApi: "domains/billing/index.ts" },
  { team: "platform", root: "platform/", publicApi: "platform/index.ts" },
];

// Allowed team-to-team dependencies. Anything else needs a conversation, not just a pull request.
const allowed: ReadonlyMap<Team, ReadonlySet<Team>> = new Map([
  ["quoting", new Set<Team>(["platform"])],
  ["booking", new Set<Team>(["quoting", "platform"])],
  ["tracking", new Set<Team>(["platform"])], // learns about bookings through events only
  ["billing", new Set<Team>(["platform"])],
  ["platform", new Set<Team>()],
]);

function boundaryOf(path: string): Boundary | undefined {
  return boundaries.find((b) => path.startsWith(b.root));
}

export function checkTeamBoundaries(edges: readonly ImportEdge[]): Violation[] {
  const violations: Violation[] = [];

  for (const { file, specifier } of edges) {
    const from = boundaryOf(file);
    const to = boundaryOf(specifier);
    if (!from || !to || from.team === to.team) continue;

    if (!allowed.get(from.team)?.has(to.team)) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `${from.team} may not depend on ${to.team}; agree an interaction mode first`,
      });
    } else if (specifier !== to.publicApi) {
      violations.push({
        file, imported: specifier, fromTeam: from.team, toTeam: to.team,
        reason: `import ${to.publicApi} instead of ${to.team} internals`,
      });
    }
  }
  return violations;
}
```

एक CI चरण इसे हल किया import graph (TypeScript compiler API या dependency-cruiser जैसे एक उपकरण से) खिलाता है और किसी भी उल्लंघन पर विफल होता है:

```typescript
const edges: ImportEdge[] = [
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/index.ts" },
  { file: "domains/booking/createBooking.ts", specifier: "domains/quoting/pricing/surcharges.ts" },
  { file: "domains/tracking/eta.ts", specifier: "domains/booking/repository.ts" },
  { file: "domains/billing/invoice.ts", specifier: "platform/index.ts" },
];

const violations = checkTeamBoundaries(edges);
for (const v of violations) {
  console.error(`${v.file} -> ${v.imported}: ${v.reason}`);
}
if (violations.length > 0) {
  throw new Error(`${violations.length} team boundary violation(s)`);
}
// booking reaches into quoting internals; tracking reads booking's repository directly.
```

दिलचस्प हिस्सा `allowed` map है। यह नियोजित संचार संरचना encode करता है। जब tracking टीम booking डेटा सीधे पढ़ना चाहती है, तो जाँच विफल होती है, और सुधार एक मौन shortcut के बजाय टीमों के बीच एक निर्णय है (एक event प्रकाशित करें, एक API जोड़ें)। रेलिंग Conway's Law को एक समीक्षा योग्य, versioned artifact में बदलती है।

## कब उपयोग करें

- आपके पास एक लक्ष्य architecture है जिसे वर्तमान टीम संरचना उत्पन्न नहीं कर सकती, उदाहरण के लिए परत-आधारित टीमें और क्षमता-आधारित सर्विसों का एक लक्ष्य।
- आप एक बड़ा नया उत्पाद शुरू कर रहे हैं और कोड के मौजूद होने से पहले टीमें डिज़ाइन कर सकते हैं, जो सबसे सस्ता क्षण है।
- microservices या एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) पर migration रुकता रहता है क्योंकि हर बदलाव को कई टीमें चाहिए।
- टीमें लगातार एक-दूसरे की प्रतीक्षा करती हैं, और विश्लेषण दिखाता है कि प्रतीक्षाएँ domain सीमाओं के बजाय टीम सीमाओं का अनुसरण करती हैं।
- आप उस बिंदु से आगे बढ़ रहे हैं जहाँ हर कोई अनौपचारिक रूप से समन्वय कर सकता है, मोटे तौर पर दो या तीन टीमों से आगे।

## कब उपयोग न करें

- आप अभी domain को इतनी अच्छी तरह नहीं समझते कि स्थिर सीमाएँ चुन सकें। अनुमानों के आसपास पुनर्गठन अनुमानों को पका देता है; एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) से शुरू करें और सीखें।
- संगठन एक अकेली टीम है। बदलने के लिए कोई अंतर-टीम संचार संरचना नहीं।
- वास्तविक बाधा कहीं और है, जैसे धीमा मैन्युअल परीक्षण या एक release अनुमोदन बोर्ड। नई टीमें उसे ठीक नहीं करेंगी।
- आप वास्तव में टीम संरचनाएँ, reporting lines, या स्वामित्व नहीं बदल सकते। इसे करने के अधिकार के बिना युक्ति की घोषणा केवल काग़ज़ पर एक पुनर्गठन उत्पन्न करती है।
- एक वार्षिक अनुष्ठान के रूप में। बार-बार के पुनर्गठन उस भरोसे और domain ज्ञान को नष्ट करते हैं जो दीर्घजीवी टीमों को प्रभावी बनाते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| Conway's Law को architecture के विरुद्ध के बजाय उसके पक्ष में एक बल के रूप में उपयोग करता है | केवल architectural प्रभाव नहीं, वास्तविक संगठनात्मक अधिकार चाहिए |
| जब टीमें पूरी क्षमताओं की स्वामी हों तो अधिकांश बदलावों के लिए समन्वय घटाता है | संक्रमण के दौरान लोगों, संबंधों, और वितरण को बाधित करता है |
| स्वामित्व स्पष्ट बनाता है, जो संचालन और जवाबदेही सुधारता है | ग़लत सीमाएँ पलटने में महँगी हैं, क्योंकि वे अब कोड के साथ लोग भी हैं |
| architects और managers को एक साझा शब्दावली देता है | कुछ विशेषज्ञ कौशल कई टीमों में पतले फैल जाते हैं |
| स्वचालित सीमा जाँचों के साथ अच्छी तरह जुड़ता है | मौजूदा साझा घटक और databases लंबे समय तक गड़बड़ रहते हैं |

केंद्रीय तनाव प्रतिबद्धता और सीखने के बीच है। युक्ति इसलिए काम करती है क्योंकि टीम सीमाएँ चिपचिपी हैं, और वही चिपचिपापन ग़लतियों को महँगा बनाता है। ऐसी सीमाएँ चुनें जिनके बारे में आप आश्वस्त हैं, स्थिर व्यावसायिक क्षमताओं के आसपास, और अनिश्चित क्षेत्रों को तब तक एक टीम के अंदर छोड़ें जब तक आप उन्हें समझ न लें। स्वामित्व map को एक जीवित दस्तावेज़ मानें जो एक आश्चर्यजनक पुनर्गठन के ज़रिए नहीं, एक जानबूझकर, समीक्षित प्रक्रिया के ज़रिए बदलता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **org charts से नहीं, स्वामित्व से शुरू करें।** reporting lines बदलने से पहले टीमों को नई सीमाओं की ओर फिर से इंगित किया जा सकता है। कोड और सर्विसों का स्पष्ट स्वामित्व वह हिस्सा है जो संचार संरचना बदलता है।
- **टीम संज्ञानात्मक भार का budget बनाएँ।** *Team Topologies* एक टीम की ज़िम्मेदारियों को उतने आकार का रखने की अनुशंसा करती है जितना यह समझ और संचालित कर सके। अगर एक सीमा एक टीम के लिए बहुत बड़ी है, तो domain को बाँटें या अविभेदित काम को एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) को ले जाएँ।
- **कठिन विशेषज्ञ क्षेत्रों को अलग से संभालें।** गहरी विशेषज्ञता चाहने वाला एक domain (pricing अनुकूलन, video encoding) एक stream-aligned टीम में मजबूर किए जाने के बजाय एक [कॉम्प्लिकेटेड-सबसिस्टम टीम](../कॉम्प्लिकेटेड-सबसिस्टम-टीम/) के लिए उपयुक्त हो सकता है।
- **संक्रमण की योजना बनाएँ।** कोड को नए स्वामियों तक ले जाने में महीने लगते हैं। एक स्पष्ट migration बोर्ड उपयोग करें जो हर घटक, इसके वर्तमान स्वामी, और इसके लक्ष्य स्वामी को सूचीबद्ध करे।
- **नए कौशलों में टीमों की मदद करें।** एक टीम जो अचानक अपने database और on-call की स्वामी है उसे coaching चाहिए। एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) कुछ समय के लिए उस अंतर को पाट सकती है।
- **प्रभाव मापें।** पहले और बाद में ट्रैक करें कि कितने बदलाव एक से अधिक टीम को छूते हैं, बदलावों के लिए lead time, और deployment आवृत्ति। अगर cross-team बदलाव नहीं गिरते, तो सीमाएँ ग़लत हैं।
- **अनौपचारिक network के पिछड़ने की अपेक्षा करें।** लोग अपने पुराने साथियों से मदद माँगते रहते हैं। यह कुछ समय के लिए ठीक है, लेकिन पुराने पथों के छिपी निर्भरताओं में बदलने पर नज़र रखें।

## ज्ञात उपयोग

- थॉटवर्क्स Technology Radar ने जनवरी 2015 में Inverse Conway Maneuver को आज़माने की तकनीक के रूप में अनुशंसित किया।
- जेम्स लुईस और मार्टिन फ़ाउलर का 2014 का “Microservices” लेख व्यावसायिक क्षमताओं के आसपास टीमों को संगठित करने का वर्णन करता है ताकि परिणामी सर्विसें उन क्षमताओं का अनुसरण करें।
- अमेज़न की छोटी, सर्विस-स्वामी टीमों की प्रथा, जिसे अक्सर “आप इसे बनाते हैं, आप इसे चलाते हैं” के रूप में सारांशित किया जाता है, सर्विस सीमाएँ उत्पन्न करने के लिए टीमें डिज़ाइन करने का एक व्यापक रूप से उद्धृत उदाहरण है।
- *टीम टोपोलॉजीज़* (2019) अपने टीम प्रकारों और परस्पर क्रिया मोडों को युक्ति के जानबूझकर अनुप्रयोग के आसपास बनाती है।

## संबंधित पैटर्न

- [कॉनवे का नियम](../कॉनवे-का-नियम/): वह अवलोकन जिसका यह युक्ति लाभ उठाती है।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): युक्ति द्वारा सबसे अधिक बनाया जाने वाला टीम प्रकार।
- [सर्विस पर टीम](../सर्विस-पर-टीम/): स्वामित्व नियम जो तब परिणाम होता है जब युक्ति microservices को लक्षित करती है।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): एक टीम सीमा के लिए एक अच्छा उम्मीदवार।
- [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): लक्ष्य सीमाएँ चुनने की एक विधि।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): एक बार-बार का लक्ष्य architecture।
- [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/): स्वचालित जाँचें जो कोड को टीम सीमाओं से संरेखित रखती हैं।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): जो आपको मिलता है जब आप कोड बाँटते हैं लेकिन टीमें नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Thoughtworks, “Inverse Conway Maneuver”, Technology Radar, जनवरी 2015। <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Melvin E. Conway, “How Do Committees Invent?”, *Datamation*, अप्रैल 1968। <https://www.melconway.com/Home/Committees_Paper.html>
- Martin Fowler, “Conway's Law”, martinfowler.com। <https://martinfowler.com/bliki/ConwaysLaw.html>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, “Team Topologies”, martinfowler.com, 2023। <https://martinfowler.com/bliki/TeamTopologies.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021।
- Neal Ford, Rebecca Parsons, और Patrick Kua, *Building Evolutionary Architectures*, O'Reilly, 2017।
- Wikipedia, “Conway's law”। <https://en.wikipedia.org/wiki/Conway%27s_law>
