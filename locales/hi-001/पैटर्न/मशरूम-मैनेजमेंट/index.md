---
title: मशरूम मैनेजमेंट
slug: मशरूम-मैनेजमेंट
category: anti-patterns
kind: anti-pattern
summary: developers को users, व्यावसायिक context, और निर्णयों से दूर रखा जाता है, और दूसरे हाथ की आवश्यकताएँ दी जाती हैं, इसलिए वे ठीक वही बनाते हैं जो पहुँचाया गया और वह नहीं जिसकी ज़रूरत थी।
aliases:
  - मशरूम प्रबंधन
  - अंधेरे में रखना
  - प्रबंधन का मशरूम सिद्धांत
  - Mushroom Management
  - Kept in the dark
  - Mushroom theory of management
tags:
  - management
  - communication
  - requirements
  - team-organization
related:
  - क्रॉस-फ़ंक्शनल-टीम
  - स्ट्रीम-अलाइन्ड-टीम
  - डॉगफ़ूडिंग
  - यूज़र-स्टोरी
  - गिवन-व्हेन-देन
  - रेट्रोस्पेक्टिव
  - कॉनवे-का-नियम
  - एनालिसिस-पैरालिसिस
---
# मशरूम मैनेजमेंट

## सारांश

[Mushroom management](https://en.wikipedia.org/wiki/Mushroom_management) लोगों को अंधेरे में रखने और उन्हें, कहावत के शिष्ट संस्करण का उपयोग करें तो, खाद खिलाने का अभ्यास है। software में यह आमतौर पर एक विशिष्ट रूप लेता है: developers को जानबूझकर उन लोगों से दूर रखा जाता है जो सिस्टम का उपयोग करेंगे। आवश्यकताएँ उन तक दूसरे हाथ से पहुँचती हैं, analysts, managers, account टीमों, या architects के ज़रिए, और प्रश्न उसी श्रृंखला से वापस ऊपर जाते हैं, धीरे-धीरे, अगर जाते भी हैं। developers यह भी कम सीखते हैं कि काम क्यों मायने रखता है, व्यवसाय में क्या बदला, या उनका software production में कैसा कर रहा है।

परिणाम software है जो पहुँचाए गए विवरण को निष्ठा से लागू करता है और वास्तविक ज़रूरत चूक जाता है। Brown, Malveau, McCormick, और Mowbray इसे *AntiPatterns* (1998) में शामिल करते हैं, कुछ संगठनों में developers को end users से अलग करने की एक स्पष्ट नीति का वर्णन करते हुए, इस सिद्धांत पर कि यह developers को केंद्रित रखता है और users को उनके प्रश्नों से बचाता है।

## अन्य नाम

“अंधेरे में रखना” (kept in the dark), या प्रबंधन का मशरूम सिद्धांत (mushroom theory of management)। यह सुरक्षा से बहुत आगे लागू [need to know](https://en.wikipedia.org/wiki/Need_to_know) के साथ, और एक [information silo](https://en.wikipedia.org/wiki/Information_silo) के साथ ओवरलैप करता है जहाँ silo स्वयं विकास टीम है।

इसे पड़ोसियों से अलग करें। [कॉनवे का नियम](../कॉनवे-का-नियम/) समझाता है कि एक अलग टीम एक ऐसा सिस्टम क्यों बनाती है जिसकी सीमाएँ अलगाव को प्रतिबिंबित करती हैं; mushroom management वह प्रबंधन चुनाव है जो अलगाव बनाता है। [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/) निर्माण से पहले बहुत अधिक विश्लेषण है; mushroom management किसी और द्वारा किया गया और इसके context के बिना सौंपा गया विश्लेषण है। और [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/) समस्या डिज़ाइन में बहुत सारी आवाज़ें हैं; यहाँ सिस्टम बनाने वाले लोगों की बहुत कम आवाज़ है।

## लक्षण

- **developers कभी किसी user से नहीं मिले।** टीम से पूछें कि उन्होंने आख़िरी बार कब किसी को product का उपयोग करते देखा, और उत्तर “कभी नहीं” या “launch demo पर” है।
- **आवश्यकताएँ तैयार विनिर्देशों के रूप में आती हैं।** tickets समाधान को विस्तार से वर्णित करते हैं (“इन columns के साथ एक CSV export जोड़ें”) बिना कहे कि यह कौन सी समस्या हल करता है।
- **प्रश्न एक श्रृंखला से ऊपर जाते हैं और बदलकर वापस आते हैं।** एक developer एक analyst से पूछता है, जो एक product manager से पूछता है, जो ग्राहक के account lead से पूछता है। उत्तर एक सप्ताह बाद आता है और थोड़े अलग प्रश्न का उत्तर देता है।
- **“हम यह क्यों बना रहे हैं?” का कोई उत्तर नहीं मिलता,** या उत्तर है “client ने इसे माँगा”।
- **स्वीकृति पर आश्चर्य।** features आंतरिक समीक्षा पास करती हैं और फिर users द्वारा अस्वीकृत या अनदेखी की जाती हैं, क्योंकि spec कुछ चूक गया जिसका कोई भी user पाँच मिनट में ज़िक्र कर देता।
- **production data वर्जित है।** टीम उपयोग analytics, support tickets, या त्रुटि reports नहीं देख सकती, इसलिए यह escalations से समस्याओं के बारे में सीखती है।
- **रणनीति घोषित की जाती है, साझा नहीं।** पुनर्गठन, प्राथमिकता बदलाव, और रद्द projects बिना स्पष्टीकरण के आते हैं।
- **कम जुड़ाव।** developers सुधार प्रस्तावित करना बंद कर देते हैं क्योंकि वे नहीं बता सकते कि कौन से मायने रखेंगे।

## कारण

- **ग्राहक संबंध की रक्षा।** account managers या consultants डरते हैं कि developers चीज़ों का वादा करेंगे, ग़लत बात कहेंगे, या समस्याएँ प्रकट करेंगे। उन्हें अलग रखना सुरक्षित लगता है।
- **developer समय की रक्षा।** managers मानते हैं कि users से बात करना coding से एक भटकाव है। यह विश्वास आमतौर पर उलटा पड़ता है, क्योंकि ग़लत चीज़ बनाने की लागत बचाए गए समय को बौना बना देती है।
- **भूमिका-आधारित श्रम विभाजन।** एक संगठन जो इस तरह संरचित है कि analysts विश्लेषण करते हैं, architects डिज़ाइन करते हैं, और developers लागू करते हैं, डिफ़ॉल्ट रूप से इन भूमिकाओं के बीच दस्तावेज़ सौंपेगा।
- **नियंत्रण और शक्ति।** जानकारी लाभ है। managers जो ग्राहक या रणनीति तक एकमात्र channel हैं अपरिहार्य बन जाते हैं।
- **outsourcing और अनुबंध।** जब विकास टीम एक आपूर्तिकर्ता के लिए काम करती है, आपूर्तिकर्ता और client के बीच अनुबंधीय परतें अक्सर सीधे संपर्क को रोकती हैं।
- **अविश्वास।** उन संगठनों में जिन्हें Ron Westrum रोगात्मक या नौकरशाही संस्कृतियाँ कहते हैं, जानकारी डिज़ाइन से ख़राब बहती है; लोग इसे जमा करते हैं या जिसे भी इसकी ज़रूरत है उसके साथ साझा करने के बजाय channels का पालन करते हैं।

## परिणाम

- **ग़लत चीज़ सही ढंग से बनाई जाती है।** हर हस्तांतरण context खोता है, इसलिए दी गई feature ticket को संतुष्ट करती है user को नहीं।
- **लंबे प्रतिक्रिया loops।** समझ में त्रुटियाँ केवल स्वीकृति पर या production में सामने आती हैं, जो उन्हें खोजने का सबसे महँगा समय है।
- **developers अच्छे लाभ-हानि निर्णय नहीं ले सकते।** हर डिज़ाइन निर्णय में लाभ-हानि शामिल हैं (प्रदर्शन बनाम लचीलापन, सरलता बनाम कवरेज) जो इस पर निर्भर करते हैं कि सिस्टम का उपयोग कैसे होगा। उस ज्ञान के बिना, developers अनुमान लगाते हैं।
- **उपयोगिता प्रभावित होती है।** छोटी चीज़ें जिन्हें users तुरंत पकड़ लेते (field क्रम, keyboard shortcuts, वह इकाई जिसमें एक संख्या दिखाई जाती है) अनदेखी रहती हैं।
- **मनोबल और प्रतिधारण गिरते हैं।** जो लोग अपने काम का उद्देश्य नहीं समझते वे विमुख हो जाते हैं। [psychological safety](https://en.wikipedia.org/wiki/Psychological_safety) पर Amy Edmondson का शोध दिखाता है कि टीमें सबसे अच्छा तब सीखती हैं जब लोग प्रश्न पूछने और समस्याएँ उठाने के लिए स्वतंत्र महसूस करते हैं, जिसे mushroom management हतोत्साहित करता है।
- **मध्यस्थ बाधाएँ बन जाते हैं।** सारा संचार कुछ लोगों से होकर चलता है, जो अतिभारित और अपरिहार्य बन जाते हैं।

## उदाहरण

एक वितरण कंपनी ने अपने warehouse के लिए एक handheld picking app बनाया। आवश्यकता एक क्षेत्रीय संचालन manager से, एक business analyst के ज़रिए, विकास टीम तक आई। ticket में लिखा था: “एक order के लिए pick सूची दिखाएँ, SKU (stock keeping unit) द्वारा क्रमबद्ध, प्रति पंक्ति एक checkbox के साथ। pickers pick होने पर हर item पर tick करते हैं। पूर्ण होने पर submit करें।”

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string; // e.g. "A-03-2": aisle A, bay 3, shelf 2
}

export interface PickListItem extends PickLine {
  picked: boolean;
}

// Implemented exactly as specified.
export function buildPickList(lines: PickLine[]): PickListItem[] {
  return [...lines]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map((line) => ({ ...line, picked: false }));
}

export function submit(items: PickListItem[]): { ok: boolean; missing: string[] } {
  const missing = items.filter((i) => !i.picked).map((i) => i.sku);
  return { ok: missing.length === 0, missing };
}
```

app ने समीक्षा पास की और ticket से मेल खाया। warehouse में, यह विफल हुआ। SKU द्वारा क्रमबद्ध करना pickers को इमारत में आगे-पीछे भेजता था, क्योंकि SKU क्रम का shelf क्रम से कोई संबंध नहीं। pickers दस्ताने पहनते हैं और छोटे checkboxes को विश्वसनीय रूप से tap नहीं कर सकते, इसलिए उन्होंने अंत में सब कुछ tick किया, जिसने `picked` को अर्थहीन बना दिया। और जब एक bin ख़ाली था, तो submit करने का एकमात्र तरीका एक ऐसे item को tick करना था जो कभी pick नहीं हुआ, इसलिए inventory बहक गई।

कोई भी picker गलियारों में दस मिनट की सैर में developers को तीनों बातें बता देता। उनके बीच श्रृंखला में किसी भी व्यक्ति ने इसका ज़िक्र करने का नहीं सोचा, क्योंकि उनमें से कोई orders pick नहीं करता।

## रीफ़ैक्टर किया गया समाधान

Brown और अन्य users को विकास में सीधे शामिल करने की अनुशंसा करते हैं, prototypes और बार-बार समीक्षाओं के साथ ताकि ग़लतफ़हमियाँ जल्दी सामने आएँ। आज सामान्य उपकरण हैं:

- **developers को users के संपर्क में रखें।** site visits, साथ चलकर देखना, support calls में शामिल होना, और उपयोगिता सत्र। इसका मतलब यह नहीं कि developers product management संभाल लें, केवल यह कि वे समस्या पहले हाथ से सुनें।
- **value stream के आसपास संगठित करें।** एक [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/) या [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) के पास product, डिज़ाइन, और engineering कौशल हैं जिनकी इसे ज़रूरत है और इसके users तक एक सीधी पंक्ति, इसलिए जानकारी हस्तांतरण पार नहीं करती।
- **आवश्यकताओं को समस्याओं के रूप में लिखें।** एक [यूज़र स्टोरी](../यूज़र-स्टोरी/) कहती है कि किसे क्या और क्यों चाहिए, जो बातचीत को बदलने के बजाय आमंत्रित करती है।
- **बातचीत को निष्पादन योग्य उदाहरणों में बदलें।** users के साथ लिखे [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) रूप में ठोस परिदृश्य स्वीकृति परीक्षण बन जाते हैं।
- **अपने product का उपयोग करें।** जहाँ संभव हो, [डॉगफ़ूडिंग](../डॉगफ़ूडिंग/) टीम को इसके अपने पहले users बनाता है।
- **context और data साझा करें।** टीम को उपयोग analytics, support tickets, और प्राथमिकताओं के पीछे के कारणों तक पहुँच दें, और एक नियमित [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) में उन पर बात करें।

दो developers द्वारा pickers के साथ एक सुबह बिताने के बाद, आवश्यकताओं का आकार बदल गया। नया कोड वह प्रतिबिंबित करता है जो उन्होंने देखा।

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string;
}

export type LineStatus =
  | { kind: "pending" }
  | { kind: "picked"; scannedAt: Date }
  | { kind: "short"; pickedQuantity: number; reason: "empty_bin" | "damaged" };

export interface PickTask extends PickLine {
  status: LineStatus;
}

// Bin "A-03-2" -> aisle "A", bay 3, shelf 2.
function parseBin(bin: string): { aisle: string; bay: number; shelf: number } {
  const [aisle = "", bay = "0", shelf = "0"] = bin.split("-");
  return { aisle, bay: Number(bay), shelf: Number(shelf) };
}

// Serpentine route: up the first aisle, back down the next, and so on.
export function buildPickRoute(lines: PickLine[]): PickTask[] {
  const aisleIndex = (a: string) => a.charCodeAt(0) - "A".charCodeAt(0);
  return [...lines]
    .sort((x, y) => {
      const a = parseBin(x.binLocation);
      const b = parseBin(y.binLocation);
      if (a.aisle !== b.aisle) return aisleIndex(a.aisle) - aisleIndex(b.aisle);
      const forward = aisleIndex(a.aisle) % 2 === 0;
      return (forward ? a.bay - b.bay : b.bay - a.bay) || a.shelf - b.shelf;
    })
    .map((line) => ({ ...line, status: { kind: "pending" } }));
}

// Pickers scan the item barcode instead of tapping a checkbox.
export function scan(tasks: PickTask[], scannedSku: string, at = new Date()): PickTask[] {
  const index = tasks.findIndex((t) => t.sku === scannedSku && t.status.kind === "pending");
  if (index === -1) throw new Error(`Unexpected item ${scannedSku}`);
  return tasks.map((t, i) => (i === index ? { ...t, status: { kind: "picked", scannedAt: at } } : t));
}

// An empty bin is a normal event, reported honestly, not a forced tick.
export function reportShort(tasks: PickTask[], sku: string, pickedQuantity: number, reason: "empty_bin" | "damaged"): PickTask[] {
  return tasks.map((t) => (t.sku === sku && t.status.kind === "pending" ? { ...t, status: { kind: "short", pickedQuantity, reason } } : t));
}

export function canSubmit(tasks: PickTask[]): boolean {
  return tasks.every((t) => t.status.kind !== "pending");
}

// Acceptance example agreed with the pickers:
// Given an order with items in A-05, B-02 and A-01
// When the route is built
// Then the picker visits A-01, A-05, then B-02
const route = buildPickRoute([
  { sku: "SKU-778", description: "Packing tape", quantity: 2, binLocation: "A-05-1" },
  { sku: "SKU-104", description: "Box, medium", quantity: 10, binLocation: "B-02-3" },
  { sku: "SKU-990", description: "Labels", quantity: 1, binLocation: "A-01-2" },
]);
console.assert(route.map((t) => t.binLocation).join(",") === "A-01-2,A-05-1,B-02-3");
```

कोड पहले से बहुत अधिक जटिल नहीं है। जो बदला वह जानकारी है जिसने इसे आकार दिया: SKU क्रम के बजाय मार्ग क्रम, tap करने के बजाय scan करना, और एक झूठ के बजाय एक स्पष्ट “short pick”। इनमें से किसी के लिए चतुर engineering की ज़रूरत नहीं थी। इसके लिए ऐसे developers चाहिए थे जिन्हें काम देखने की अनुमति थी।

संगठनात्मक बदलाव कोड से अधिक मायने रखता है। एक व्यावहारिक क्रम:

1. **छोटे से शुरू करें।** प्रति sprint एक user सत्र में एक developer को आमंत्रित करें। लाभ आमतौर पर हफ़्तों के भीतर स्पष्ट होता है।
2. **कुछ tickets को समस्याओं के रूप में फिर से लिखें,** user और कारण के साथ, और टीम से समाधान प्रस्तावित करने को कहें।
3. **data खोलें।** टीम को product analytics और support tickets तक पढ़ने की पहुँच दें।
4. **श्रृंखला छोटी करें।** product owner को टीम और दूसरे relay के बीच एक relay के बजाय टीम का हिस्सा बनाएँ।
5. **निर्णय समझाएँ।** जब प्राथमिकताएँ बदलें, बताएँ क्यों। Westrum का शोध, बाद में Forsgren, Humble, और Kim द्वारा *Accelerate* में उपयोग किया गया, उच्च-विश्वास, जानकारी-साझा करने वाली संस्कृतियों को बेहतर delivery प्रदर्शन से जोड़ता है।

## कब उपयोग करें

developers और users के बीच, या developers और कुछ जानकारी के बीच, कुछ अलगाव जानबूझकर और उचित है:

- **गोपनीय जानकारी।** अघोषित अधिग्रहण, कानूनी प्रतिबंध के तहत छँटनी, और जाँच के तहत सुरक्षा घटनाओं को वास्तव में जानने-की-ज़रूरत संचालन की आवश्यकता हो सकती है।
- **विनियमित उपयोगकर्ता डेटा।** डेवलपरों को मरीज़ या भुगतान डेटा देखने की अनुमति नहीं हो सकती, हालाँकि वे अभी भी उपयोगकर्ताओं से मिल सकते हैं और अनाम उपयोग देख सकते हैं।
- **उपयोगकर्ताओं के समय की रक्षा।** उपयोगकर्ताओं के पास नौकरियाँ हैं। एक प्रोडक्ट मैनेजर जो प्रश्नों को समूहित करता है और सत्र निर्धारित करता है मदद कर रहा है, छिपा नहीं रहा, जब तक डेवलपर उपस्थित होते हैं।
- **छोटी, केंद्रित अवधियाँ।** एक घटना सुधार समाप्त करने के लिए कुछ दिनों के लिए एक टीम को व्यवधानों से बचाना ध्यान है, मशरूम प्रबंधन नहीं, बशर्ते टीम को बाद में जानकारी दी जाए।

## कब उपयोग न करें

- **किसी भी प्रकार का product विकास।** ऐसे users के लिए software बनाना जिनसे आप कभी नहीं मिलते anti-pattern का मूल है।
- **जब स्वीकृति विफल होती रहती है।** spec से मेल खाने वाली features की बार-बार अस्वीकृति का मतलब है कि spec रास्ते में जानकारी खो रहा है।
- **जब developers नहीं समझा सकते कि एक feature क्यों मायने रखती है।** वे इसके अंदर ख़राब लाभ-हानि निर्णय लेंगे।
- **जब मध्यस्थ अतिभारित हैं।** अगर हर प्रश्न एक ही व्यक्ति की प्रतीक्षा करता है, तो श्रृंखला बाधा है।
- **विश्वास के विकल्प के रूप में।** अगर developers को users से दूर रखा जाता है क्योंकि वे ग़लत बात कह सकते हैं, तो इसे coaching और स्पष्ट मानदंडों से ठीक करें, अलगाव से नहीं।

## संबंधित पैटर्न

- [क्रॉस-फ़ंक्शनल टीम](../क्रॉस-फ़ंक्शनल-टीम/): कौशल और user संपर्क को एक टीम में रखता है।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): एक user segment के लिए काम के एक प्रवाह से संरेखित एक टीम, इससे सीधी प्रतिक्रिया के साथ।
- [यूज़र स्टोरी](../यूज़र-स्टोरी/): एक आवश्यकता format जो कौन और क्यों को ले जाता है, और बातचीत आमंत्रित करता है।
- [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): users के साथ लिखे ठोस उदाहरण जो परीक्षण बनते हैं।
- [डॉगफ़ूडिंग](../डॉगफ़ूडिंग/): अपना user स्वयं होना सबसे सीधा इलाज है।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): जो टीम नहीं जानती उसे सामने लाने का एक नियमित मंच।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): एक अलग टीम अपने अलगाव से आकार दिया सिस्टम उत्पन्न करती है।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): अक्सर उन्हीं संगठनों में पाया जाता है, जहाँ विश्लेषण निर्माण से अलग है।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। मूल Mushroom Management प्रविष्टि।
- Ron Westrum, “A typology of organisational cultures”, *Quality and Safety in Health Care* 13 (suppl 2), 2004। रोगात्मक, नौकरशाही, और उत्पादक संस्कृतियाँ, जानकारी कैसे बहती है इससे परिभाषित।
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018। Westrum की उत्पादक संस्कृति को software delivery प्रदर्शन से जोड़ता है।
- Amy C. Edmondson, *The Fearless Organization: Creating Psychological Safety in the Workplace for Learning, Innovation, and Growth*, Wiley, 2018।
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution Press, 2019। <https://teamtopologies.com/book>
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004। एक मूल अभ्यास के रूप में वास्तविक ग्राहक भागीदारी।
- Marty Cagan, *Inspired: How to Create Tech Products Customers Love*, दूसरा संस्करण, Wiley, 2017। तर्क देता है कि engineers को product खोज में सीधे शामिल होना चाहिए।
- Tom DeMarco और Timothy Lister, *Peopleware: Productive Projects and Teams*, तीसरा संस्करण, Addison-Wesley, 2013।
- Wikipedia, “Mushroom management”। <https://en.wikipedia.org/wiki/Mushroom_management>
