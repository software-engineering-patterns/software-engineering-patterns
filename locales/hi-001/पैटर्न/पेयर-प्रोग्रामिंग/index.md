---
title: पेयर प्रोग्रामिंग
slug: पेयर-प्रोग्रामिंग
category: organizational
kind: pattern
summary: दो developers एक ही समय में एक ही कोड पर काम करते हैं, एक टाइप करता है और एक मार्गदर्शन करता है, अक्सर भूमिकाएँ बदलते हुए, ताकि डिज़ाइन, समीक्षा, और ज्ञान साझाकरण बाद के बजाय निरंतर हों।
aliases:
  - पेयर प्रोग्रामिंग
  - जोड़ी प्रोग्रामिंग
  - पेयरिंग
  - Pair Programming
  - Pairing
tags:
  - extreme-programming
  - collaboration
  - knowledge-sharing
  - code-quality
related:
  - मॉब-प्रोग्रामिंग
  - कोड-रिव्यू
  - टेस्ट-ड्रिवन-डेवलपमेंट
  - सामूहिक-कोड-स्वामित्व
  - हीरो-डेवलपर
  - टिकाऊ-गति
  - कंटीन्यूअस-इंटीग्रेशन
  - ट्रंक-आधारित-डेवलपमेंट
---
# पेयर प्रोग्रामिंग

## सारांश

pair programming में, दो developers एक workstation (या एक साझा editor) पर एक कार्य पर एक साथ काम करते हैं। driver टाइप करता है और सामने की पंक्ति के बारे में सोचता है; navigator देखता है, आगे सोचता है, और ग़लतियाँ पकड़ता है। वे अक्सर भूमिकाएँ बदलते हैं। जोड़ी बनाना अकेले काम करने की तुलना में प्रति कार्य अधिक व्यक्ति-घंटे खर्च करता है, और बदले में आपको निरंतर समीक्षा, ज्ञान का तेज़ प्रसार, और बाद के चरणों तक पहुँचने वाले कम दोष मिलते हैं।

## अन्य नाम

पेयरिंग (Pairing)। सामान्य शैलियों के अपने नाम हैं: ping-pong pairing (परीक्षणों के साथ बारी-बारी), strong-style pairing (विचार को दूसरे व्यक्ति के हाथों से गुज़रना चाहिए), और driver-navigator pairing (शास्त्रीय रूप)।

## उद्देश्य

हर समस्या को वास्तविक समय में दो लोगों द्वारा एक साथ हल करवाकर कोड और डिज़ाइन की गुणवत्ता सुधारें, और टीम में ज्ञान फैलाएँ, ताकि समीक्षा, डिज़ाइन चर्चा, और शिक्षण कोड लिखते समय हों।

## समस्या

एक logistics कंपनी के पास एक route-optimization सर्विस है। इसका अधिकांश हिस्सा एक वरिष्ठ developer, Grace, ने लिखा। जब इसमें कुछ भी बदलता है, Grace pull request की समीक्षा करती हैं, अक्सर दिनों बाद क्योंकि वे उस क्षेत्र में हर चीज़ की समीक्षक हैं। समीक्षाएँ उन दृष्टिकोणों के बारे में लंबे comment threads के रूप में आती हैं जिन्हें कोड लिखे जाने के बाद बदलना महँगा है। नए टीम सदस्यों को आत्मविश्वास से बदलाव करने में महीने लगते हैं। जब Grace तीन सप्ताह की छुट्टी लेती हैं, route scheduling में एक production मुद्दा चार दिन खुला रहता है क्योंकि कोई और time-window तर्क नहीं समझता।

अतुल्यकालिक code review कुछ समस्याएँ पकड़ता है, लेकिन उन्हें देर से पकड़ता है, और ज्ञान को धीरे-धीरे ले जाता है: एक diff पढ़ना आपको सिखाता है कि क्या बदला, यह नहीं कि लेखक ने तीन विकल्पों को क्यों अस्वीकार किया। टीम का अपनी सबसे महत्वपूर्ण सर्विस के लिए एक का [bus factor](https://en.wikipedia.org/wiki/Bus_factor) है, और Grace समीक्षाओं और मदद दोनों के लिए अड़चन हैं।

## संदर्भ और प्रभावी कारक

- **समीक्षा शुरू में सबसे मूल्यवान है।** टाइप करते समय पकड़ी एक डिज़ाइन समस्या सेकंड खर्च करती है; वही समस्या एक pull request में पकड़ी जाए तो एक पुनर्लेखन खर्च करती है।
- **ज्ञान करने से फैलता है, पढ़ने से नहीं।** लोग एक codebase को किसी ऐसे व्यक्ति के साथ बदलकर सीखते हैं जो इसे समझता है।
- **दो लोग एक से अधिक खर्च करते हैं।** जोड़ी बनाना keyboard पर व्यक्ति-घंटों को मोटे तौर पर दोगुना करता है, और managers पहले वह लागत देखते हैं।
- **ध्यान नाज़ुक है।** एक अकेला developer email और chat में बहता है; एक जोड़ी एक-दूसरे को कार्य पर रखती है, लेकिन पूरे दिन जोड़ी बनाना थकाऊ है।
- **लोग भिन्न हैं।** कुछ developers निरंतर सहयोग को थकाऊ पाते हैं, और बेमेल जोड़े निराशाजनक हो सकते हैं।
- **कुछ कार्य तुच्छ हैं।** एक config key का नाम बदलना दो दिमाग़ों से लाभान्वित नहीं होता।

## समाधान

दो लोग एक machine पर बैठते हैं (या remote रूप से एक editor साझा करते हैं) और एक कार्य पर काम करते हैं। भूमिकाएँ सौंपें और घुमाएँ:

- **Driver**: keyboard रखता है, कोड लिखता है, जो कर रहा है उसे बोलता है, और तात्कालिक चरण पर ध्यान केंद्रित करता है।
- **Navigator**: हर पंक्ति के दिखने पर उसकी समीक्षा करता है, बड़ी तस्वीर (अगला परीक्षण, डिज़ाइन, किनारे के मामले) मन में रखता है, और दिशा सुझाता है। navigator keystrokes निर्देशित नहीं करता जब तक जानबूझकर strong style उपयोग न करे।

कम से कम हर 15 से 30 मिनट में, या एक पास होते परीक्षण जैसे स्वाभाविक बिंदुओं पर भूमिकाएँ बदलें। जोड़ों को हर दिन या दो में टीम में घुमाएँ ताकि ज्ञान एक जोड़ी से आगे फैले। विराम लें। कई शैलियाँ अच्छी तरह काम करती हैं:

- **Ping-pong pairing**: [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) के साथ संयुक्त। एक व्यक्ति एक विफल परीक्षण लिखता है, दूसरा इसे पास कराता है और अगला विफल परीक्षण लिखता है, और इसी तरह।
- **Strong-style pairing**: Llewellyn Falco द्वारा वर्णित। विचारों को दूसरे व्यक्ति के हाथों से गुज़रना चाहिए, इसलिए विचार वाला व्यक्ति navigate करता है और दूसरा drive करता है। यह शिक्षण के लिए विशेष रूप से अच्छा है, क्योंकि विशेषज्ञ टाइप करने के बजाय समझाता है।
- **Tour guide**: एक असंरचित मोड जहाँ एक व्यक्ति दूसरे को घुमाता है; onboarding के लिए संक्षेप में उपयोगी, लेकिन यह एक व्यक्ति के देखते रहने में फिसलता है।

pair programming [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) (XP) की मुख्य प्रथाओं में से एक है, जहाँ Kent Beck ने इसे सभी production कोड को लिखते समय समीक्षित कराने के एक तरीके के रूप में वर्णित किया। यह [कोड रिव्यू](../कोड-रिव्यू/) से समय में (बाद में नहीं, दौरान) और [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/) से आकार में (पूरी टीम नहीं, दो लोग) भिन्न है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> AliceDrives
    AliceDrives --> BobDrives: switch (timer or green test)
    BobDrives --> AliceDrives: switch
    AliceDrives --> Break: after about an hour
    BobDrives --> Break: after about an hour
    Break --> RotatePairs: end of day or story
    Break --> AliceDrives: continue
    RotatePairs --> [*]
```

एक session के भीतर, भूमिकाएँ एक छोटे चक्र पर बदलती हैं: एक timer, या एक हरे होते परीक्षण जैसा एक स्वाभाविक handoff। विराम नियमित रूप से session को बाधित करते हैं, क्योंकि जोड़ी बनाना तीव्र है। एक लंबी लय पर, जोड़े घूमते हैं ताकि एक व्यक्ति एक story का context आगे ले जाए जबकि एक नया साथी ताज़ी आँखें लाए और क्षेत्र सीखे।

## उदाहरण

रोज़मर्रा के tooling के दो टुकड़े जोड़ी बनाने को सहज बनाते हैं: एक rotation planner जो story context संरक्षित करते हुए टीम में जोड़ी बनाना फैलाता है, और commit metadata जो दोनों लेखकों को श्रेय देता है। नीचे का TypeScript कल के जोड़ों की योजना बनाता है। यह हर चालू story पर एक व्यक्ति (“anchor”) रखता है ताकि context न खोए, उन्हें उसके साथ जोड़ता है जिसके साथ उन्होंने सबसे कम हाल में जोड़ी बनाई, और एक क्षेत्र के नवागंतुक को उसमें अनुभवी किसी के साथ जोड़ना पसंद करता है।

```typescript
interface Developer {
  name: string;
  available: boolean;
  knownAreas: ReadonlySet<string>;
}

interface Story {
  id: string;
  area: string;
  currentPair: readonly [string, string] | null;
}

interface Pairing {
  storyId: string;
  anchor: string;
  partner: string;
}

type History = Map<string, number>; // "a|b" -> days since last paired

const key = (a: string, b: string) => [a, b].sort().join("|");

export function planPairs(
  developers: readonly Developer[],
  stories: readonly Story[],
  history: History,
): { pairings: Pairing[]; unpaired: string[] } {
  const free = new Set(developers.filter((d) => d.available).map((d) => d.name));
  const byName = new Map(developers.map((d) => [d.name, d]));
  const pairings: Pairing[] = [];

  for (const story of stories) {
    // Keep one person from the current pair as anchor, if available.
    const anchor = story.currentPair?.find((n) => free.has(n));
    if (!anchor) continue;
    free.delete(anchor);

    const candidates = [...free].filter((n) => !story.currentPair?.includes(n));
    if (candidates.length === 0) {
      free.add(anchor);
      continue;
    }

    const score = (name: string): number => {
      const daysApart = history.get(key(anchor, name)) ?? 30; // never paired counts as long ago
      const learnsArea = byName.get(name)?.knownAreas.has(story.area) ? 0 : 5;
      return daysApart + learnsArea;
    };
    const partner = candidates.reduce((best, n) => (score(n) > score(best) ? n : best));
    free.delete(partner);
    pairings.push({ storyId: story.id, anchor, partner });
  }
  return { pairings, unpaired: [...free] };
}

export function coAuthorTrailers(pair: Pairing, emails: ReadonlyMap<string, string>): string {
  // Git hosts such as GitHub and GitLab credit every "Co-authored-by" trailer.
  return [pair.anchor, pair.partner]
    .map((n) => `Co-authored-by: ${n} <${emails.get(n) ?? `${n.toLowerCase()}@example.com`}>`)
    .join("\n");
}
```

route-optimization टीम के अगले दिन की योजना:

```typescript
const team: Developer[] = [
  { name: "Grace", available: true, knownAreas: new Set(["routing", "time-windows", "billing"]) },
  { name: "Omar", available: true, knownAreas: new Set(["billing"]) },
  { name: "Lena", available: true, knownAreas: new Set(["routing"]) },
  { name: "Tariq", available: true, knownAreas: new Set<string>() }, // joined last week
  { name: "Mei", available: false, knownAreas: new Set(["routing", "billing"]) },
];

const inProgress: Story[] = [
  { id: "RT-212", area: "time-windows", currentPair: ["Grace", "Lena"] },
  { id: "BL-88", area: "billing", currentPair: ["Omar", "Mei"] },
];

const history: History = new Map([
  [key("Grace", "Tariq"), 30],
  [key("Grace", "Omar"), 2],
  [key("Omar", "Tariq"), 1],
  [key("Omar", "Lena"), 9],
]);

const plan = planPairs(team, inProgress, history);
console.log(plan);
// { pairings: [ { storyId: "RT-212", anchor: "Grace", partner: "Tariq" },
//               { storyId: "BL-88", anchor: "Omar", partner: "Lena" } ],
//   unpaired: [] }
```

Grace उस time-window story पर रहती हैं जिसे वे सबसे अच्छी तरह जानती हैं, और Tariq, जिन्होंने कभी उनके साथ जोड़ी नहीं बनाई और क्षेत्र नहीं जानते, उनसे जुड़ते हैं। वह ज्ञान स्थानांतरण है जिसकी टीम को सबसे ज़्यादा ज़रूरत है। Mei के दूर रहते Omar billing story रखते हैं और Lena को लेते हैं, जिनके साथ उन्होंने एक सप्ताह से अधिक में जोड़ी नहीं बनाई। अगर आप इसे strong-style pairing के साथ जोड़ते हैं, तो Tariq drive करते हैं जबकि Grace navigate करती हैं, इसलिए time-window तर्क Tariq के हाथों से होकर उनके दिमाग़ में बहता है।

## कब उपयोग करें

- कोड जटिल, जोखिम भरा, या कम समझा हुआ है, जैसे concurrency, पैसे का संचालन, सुरक्षा, या कम परीक्षणों वाला एक legacy module।
- ज्ञान एक या दो लोगों में केंद्रित है और आप bus factor बढ़ाना चाहते हैं।
- नए टीम सदस्यों की onboarding, विशेष रूप से एक अनुभवी navigator के साथ strong style में।
- कोड करते समय डिज़ाइन निर्णय लिए जा रहे हैं, और उन्हें ग़लत करना पलटने में महँगा होगा।
- अतुल्यकालिक समीक्षा एक अड़चन है, और आप इसके कुछ हिस्से को लिखते समय समीक्षा से बदलना चाहते हैं।
- एक कठिन production समस्या debug करना, जहाँ एक दूसरे व्यक्ति के प्रश्न अक्सर एक जड़ता तोड़ते हैं ([rubber duck debugging](https://en.wikipedia.org/wiki/Rubber_duck_debugging) जैसा ही प्रभाव, एक ऐसी बत्तख के साथ जो उत्तर देती है)।

## कब उपयोग न करें

- कार्य नियमित और अच्छी तरह समझा है: dependency bumps, copy बदलाव, यांत्रिक नाम-बदलाव।
- काम खुले अंत वाला अनुसंधान या पढ़ना है जहाँ दो लोग उपयोगी रूप से एक screen साझा नहीं कर सकते; इसके बजाय परिणाम पर जोड़ी बनाएँ।
- लोगों को एक प्रबंधन आदेश के रूप में उनकी इच्छा के विरुद्ध जोड़ा जाता है। मजबूर, बिना rotation, पूरे दिन की जोड़ी आक्रोश और थकान बनाती है। [टिकाऊ गति](../टिकाऊ-गति/) का सम्मान करें।
- समय क्षेत्र या tooling real-time सहयोग को कष्टदायक बनाते हैं और कोई अच्छा साझा editor या screen sharing सेटअप नहीं।
- पूरी टीम को एक डिज़ाइन पर संरेखित होना या एक साथ एक तकनीक सीखनी है। [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/) इसे जोड़ों की एक श्रृंखला से तेज़ फैलाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निरंतर समीक्षा दोषों और डिज़ाइन खामियों को जल्दी पकड़ती है | अकेले काम करने की तुलना में प्रति कार्य अधिक व्यक्ति-घंटे |
| ज्ञान जल्दी फैलता है; विफलता के कम अकेले बिंदु | थकाऊ; पूरे दिन जोड़ी बनाना अधिकांश लोगों के लिए स्थायी नहीं |
| जोड़े केंद्रित रहते हैं और कम shortcuts लेते हैं | व्यक्तित्व और कौशल बेमेल घर्षण कारित करते हैं |
| नए टीम सदस्यों की तेज़ onboarding | व्यक्तिगत योगदान मापना कठिन, जो कुछ पुरस्कार प्रणालियाँ माँगती हैं |
| अतुल्यकालिक समीक्षा queue के अधिकांश हिस्से को बदल सकता है | remote जोड़ी को अच्छे tooling और अतिव्यापी घंटों की ज़रूरत है |

केंद्रीय तनाव प्रति कार्य लागत और पूरे सिस्टम की लागत के बीच है। जोड़ी बनाना दृश्य रूप से एक कार्य पर दो लोगों को खर्च करता है। प्रतिफल कम दृश्य है: दोष जो कभी समीक्षा या production तक नहीं पहुँचते, डिज़ाइन जिन्हें फिर से काम की ज़रूरत नहीं, और एक टीम जो अब एक व्यक्ति के दूर होने पर नहीं रुकती। अनुसंधान इस मिश्रित तस्वीर को दर्शाता है। Cockburn और Williams ने कम दोषों के साथ व्यक्ति-घंटों में एक मामूली वृद्धि की रिपोर्ट की, और Hannay और सहयोगियों के 2009 के meta-analysis ने छोटे से मध्यम प्रभाव पाए जिनकी दिशा कार्य जटिलता और programmer विशेषज्ञता पर निर्भर थी। जहाँ जटिलता या ज्ञान एकाग्रता ऊँची है वहाँ जोड़ी बनाएँ, जहाँ कार्य नियमित है वहाँ अकेले काम करें, और जोड़ी बनाने का मूल्यांकन बिताए घंटों के बजाय lead time और बच निकले दोषों से करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **भूमिकाएँ अक्सर बदलें।** अगर एक व्यक्ति एक घंटे टाइप करता है, तो दूसरा एक दर्शक बन गया है। एक timer या परीक्षणों के साथ ping-pong उपयोग करें।
- **जोड़े घुमाएँ।** दैनिक या हर कुछ दिनों में। हर story पर एक anchor रखें ताकि context आगे बढ़े, और दूसरी सीट घुमाएँ।
- **विराम लें।** लगभग हर घंटे एक छोटा विराम सामान्य है। email, पढ़ने, और सोचने के लिए हर दिन कुछ अकेले समय की योजना बनाएँ।
- **लगातार बात करें।** driver वर्णन करता है; navigator प्रश्न पूछता है। मौन का आमतौर पर मतलब है कि एक व्यक्ति अलग हो गया है।
- **शक्ति गतिशीलता का ध्यान रखें।** एक वरिष्ठ developer जो keyboard पकड़ लेता है वह navigate करने वाले से कम सिखाता है। strong style मदद करती है।
- **remote काम के लिए सेटअप करें।** एक साझा editor या त्वरित handoff तंत्र के साथ एक screen share उपयोग करें; mob.sh जैसे mob उपकरण जोड़ों के लिए भी काम करते हैं। अगर जोड़ी को मदद लगे तो cameras चालू रखें।
- **दोनों लेखकों को श्रेय दें।** commits में co-author trailers जोड़ें ताकि इतिहास और metrics जोड़ी को दर्शाएँ।
- **समीक्षा नीति समायोजित करें।** एक जोड़ी में किया बदलाव पहले से एक दूसरे व्यक्ति द्वारा समीक्षित है। कई टीमें जोड़ी वाले काम के लिए औपचारिक [कोड रिव्यू](../कोड-रिव्यू/) को ढीला करती या छोड़ती हैं, जो [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) को व्यावहारिक बनाता है।

## ज्ञात उपयोग

- एक्सट्रीम प्रोग्रामिंग ने 1990 के दशक के अंत में Chrysler Comprehensive Compensation (C3) project से शुरू करके जोड़ी बनाने को एक मुख्य प्रथा बनाया।
- पिवोटल लैब्स (बाद में VMware Tanzu Labs) अपने ग्राहकों के साथ लगभग सभी production कोड पर जोड़ी बनाने के लिए प्रसिद्ध थी।
- थॉटवर्क्स consultants जोड़ी बनाने के बारे में विस्तार से लिखते और बोलते हैं; martinfowler.com पर Birgitta Böckeler और Nina Siessegger का लेख एक व्यापक रूप से उद्धृत व्यावहारिक मार्गदर्शक है।
- 1990 के दशक के अंत में University of Utah में लॉरी विलियम्स के प्रयोग जोड़ी बनाने के पहले अनुभवजन्य अध्ययनों में से थे।

## संबंधित पैटर्न

- [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/): वही विचार एक keyboard पर पूरी टीम तक बढ़ाया गया।
- [कोड रिव्यू](../कोड-रिव्यू/): घटना के बाद अतुल्यकालिक समीक्षा; जोड़ी बनाना लिखते समय समीक्षा करता है।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): ping-pong शैली में जोड़ी बनाने के साथ स्वाभाविक रूप से जुड़ता है।
- [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/): जोड़ी बनाना और rotation वह तरीका है जिससे एक टीम वह साझा ज्ञान प्राप्त करती है जो सामूहिक स्वामित्व माँगता है।
- [हीरो डेवलपर](../हीरो-डेवलपर/): वह anti-pattern जिसे जोड़ी बनाना ज्ञान फैलाकर घोलने में मदद करता है।
- [टिकाऊ गति](../टिकाऊ-गति/): जोड़ी बनाना तीव्र है; इसे स्थायी कार्य घंटों के भीतर रखें।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): जोड़ी में किया काम, पहले से समीक्षित, बार-बार integrate किया जा सकता है।
- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): जोड़ी बनाना लंबे समय तक चलने वाली समीक्षा branches की ज़रूरत घटाता है।

## संदर्भ और आगे पढ़ने के लिए

- Kent Beck, Cynthia Andres के साथ, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Laurie Williams और Robert Kessler, *Pair Programming Illuminated*, Addison-Wesley, 2002।
- Laurie Williams, Robert R. Kessler, Ward Cunningham, और Ron Jeffries, “Strengthening the Case for Pair Programming”, *IEEE Software*, खंड 17, अंक 4, 2000।
- Alistair Cockburn और Laurie Williams, “The Costs and Benefits of Pair Programming”, *Extreme Programming Examined* में, Addison-Wesley, 2001।
- Jo E. Hannay, Tore Dybå, Erik Arisholm, और Dag I. K. Sjøberg, “The effectiveness of pair programming: A meta-analysis”, *Information and Software Technology*, खंड 51, अंक 7, 2009।
- Birgitta Böckeler और Nina Siessegger, “On Pair Programming”, martinfowler.com, 2020। <https://martinfowler.com/articles/on-pair-programming.html>
- Wikipedia, “Pair programming”। <https://en.wikipedia.org/wiki/Pair_programming>
