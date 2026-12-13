---
title: वेरिएबल का नाम बदलें
slug: वेरिएबल-का-नाम-बदलें
category: refactorings
kind: refactoring
summary: एक variable को एक ऐसा नाम दें जो कहे कि यह क्या रखता है और क्यों, और हर संदर्भ को update करें, ताकि पाठक कोड को decode किए बिना समझें।
aliases:
  - वेरिएबल का नाम बदलें
  - वेरिएबल पुनर्नामकरण
  - Rename Variable
tags:
  - refactoring
  - naming
  - readability
  - variables
related:
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़ील्ड-का-नाम-बदलें
  - वेरिएबल-एनकैप्सुलेट-करें
  - रहस्यमय-नाम
  - वेरिएबल-निकालें
  - वेरिएबल-विभाजित-करें
  - सर्वव्यापी-भाषा
---
# वेरिएबल का नाम बदलें

## सारांश

Rename Variable एक variable का नाम एक ऐसे नाम में बदलता है जो बेहतर वर्णन करता है कि यह क्या रखता है, और मेल खाने के लिए हर संदर्भ को update करता है। यह कई codebases में सबसे अधिक बार होने वाली refactoring है और सबसे सुरक्षित में से एक, क्योंकि एक स्थानीय variable के लिए पूरा बदलाव एक screen पर दिखता है। व्यापक scope वाले variables के लिए, जैसे module-स्तरीय स्थिति या exported स्थिरांक, इसे थोड़ी अधिक सावधानी चाहिए, और सुरक्षित path आमतौर पर पहले [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) से होकर जाता है। functions और record fields के नाम बदलने की अपनी प्रविष्टियाँ हैं: [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) और [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/)।

## प्रेरणा

नाम मुख्य तरीका हैं जिससे कोड ख़ुद को समझाता है। एक पाठक जो `d`, `tmp`, `list2`, या `data` से मिलता है उसे यह अनुमान लगाना पड़ता है कि variable का उपयोग कैसे होता है उससे अर्थ क्या है, और उसे हर बार वह काम फिर से करना पड़ता है। एक पाठक जो `remainingSeats` या `gracePeriodEnd` से मिलता है उसे नहीं। Fowler *Refactoring* के दूसरे संस्करण में [रहस्यमय नाम](../रहस्यमय-नाम/) को पहली smell गिनते हैं, और Phil Karlton का प्रसिद्ध मज़ाक़ कि चीज़ों को नाम देना computer science की दो कठिन समस्याओं में से एक है इतनी बार उद्धृत किया जाता है क्योंकि हर कोई इसे पहचानता है।

आपको शायद ही कभी पहली बार में नाम सही मिलता है। जब आप कोड लिख रहे होते हैं तो आप चीज़ों को उस क्षण जो आप जानते हैं उससे नाम देते हैं, जो आमतौर पर यांत्रिकी है (`result`, `items`, `value`)। बाद में आप domain को बेहतर समझते हैं, या variable की भूमिका बदलती है, और पुराना नाम झूठ बोलने लगता है। नाम बदलना वह है जिससे कोड आपकी समझ के बराबर पहुँचता है। Arlo Belshee ठीक इसी कारण से नामकरण को एक प्रक्रिया के रूप में वर्णित करते हैं: एक ईमानदार placeholder से शुरू करें, फिर सीखते हुए इसे सुधारें।

एक अच्छा variable नाम क्या बनाता है यह scope और उपयोग पर निर्भर करता है:

- **scope लंबाई तय करता है।** दो पंक्तियों पर उपयोग किया एक loop index `i` हो सकता है। `orders.map((o) => o.id)` में एक lambda parameter `o` हो सकता है। पचास पंक्तियों बाद पढ़ा गया, या एक module से export किया गया एक variable एक पूर्ण वर्णनात्मक नाम चाहता है। scope जितना व्यापक, नाम को उतना अधिक ले जाना होता है।
- **कहें कि इसका क्या मतलब है, यह क्या है नहीं।** `orderList` type दोहराता है; `unshippedOrders` कहता है कि कौन से orders। TypeScript पहले से types दर्ज करता है, इसलिए उन्हें नामों में encode करना (वह आदत जिसे [Hungarian notation](https://en.wikipedia.org/wiki/Hungarian_notation) के रूप में जाना जाता है) ज़्यादातर शोर जोड़ता है।
- **इकाइयाँ शामिल करें।** `timeout` bugs को आमंत्रित करता है जिन्हें `timeoutMs` रोकता है। छोटी इकाइयों में धन `amount` नहीं, `amountCents` का हक़दार है।
- **booleans को तथ्यों के रूप में पढ़वाएँ।** `isOverdue`, `hasCapacity`, और `canRetry` एक `if` में स्वाभाविक रूप से पढ़ते हैं। `flag`, `status`, या `notDisabled` जैसा एक नकारात्मक नहीं।
- **domain के शब्दों का उपयोग करें।** अगर operations टीम “shift” कहती है और कोड “block” कहता है, तो हर बातचीत को एक अनुवाद की ज़रूरत है। कोड को [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) के साथ संरेखित करें।

नाम बदलना समस्याओं को भी उजागर करता है। अगर आप एक variable के लिए एक ईमानदार नाम नहीं खोज सकते, तो यह दो काम कर सकता है: एक चलते योग के रूप में assign किया गया, फिर एक formatted string के रूप में पुन: उपयोग किया गया। यह [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) है, और इसे पहले आना चाहिए।

## प्रक्रिया

1. **अगर variable व्यापक रूप से उपयोग होता है, तो पहले [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) पर विचार करें।** एक बार सभी पहुँच एक getter और एक setter के ज़रिए जाती है, अंतर्निहित variable का नाम बदलना केवल उन दो functions को छूता है। accessors का नाम बाद में [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) और इसकी migration प्रक्रिया के साथ बदला जा सकता है।
2. **सभी संदर्भ खोजें और हर एक को बदलें।** एक स्थानीय या module-private variable के लिए, अपने editor के semantic rename (Rename Symbol, Visual Studio Code में F2) का उपयोग करें, जो scopes का पालन करता है, असंबंधित scopes में समान नामों को अनदेखा करता है, और imports को update करता है। सादे text search और replace से बचें: यह टिप्पणियों, strings, और असंबंधित identifiers का नाम बदलता है, और aliased imports को छोड़ देता है।
3. **अगर variable प्रकाशित है,** यानी अन्य packages या repositories इसे import करते हैं, तो आप एक बार में हर संदर्भ नहीं बदल सकते। नया नाम export करें, पुराने नाम को एक deprecated alias के रूप में रखें, और callers के migrate होने के बाद alias हटाएँ।
4. **अगर variable एक स्थिरांक है,** तो चरण 3 का एक आसान विकल्प इसे नए नाम वाले एक नए स्थिरांक में कॉपी करना, पुराने को नए की ओर इंगित करना, और संदर्भों को धीरे-धीरे migrate करना है।
5. **परीक्षण करें।**

दो जालों पर नज़र रखें। पहला, **shadowing**: एक function के अंदर `limit` का नाम `pageSize` में बदलना जो पहले से एक बाहरी `pageSize` देखता है चुपचाप बदलता है कि कुछ संदर्भ किस variable पर resolve होते हैं। semantic rename tools आमतौर पर इसके बारे में चेतावनी देते हैं, जबकि हाथ के संपादन नहीं। दूसरा, **नाम जो data में निकल जाते हैं**। अगर एक variable का नाम shorthand properties (`{ userId }`), एक log field, या एक serialized payload के ज़रिए एक object key के रूप में उपयोग होता है, तो इसका नाम बदलना output बदलता है। TypeScript का rename tool shorthand को `{ userId: accountId }` में विस्तारित करके संभालता है, जो व्यवहार को संरक्षित करता है, लेकिन एक हाथ का नाम बदलना शायद न करे।

## उदाहरण

यहाँ एक अस्पताल के लिए एक shift-scheduling सर्विस से एक function है। यह उन nurses को खोजता है जो इस सप्ताह अभी भी एक खुली shift ले सकते हैं।

```typescript
interface Nurse {
  id: string;
  name: string;
  certifications: string[];
  scheduledHoursThisWeek: number;
}

interface OpenShift {
  id: string;
  unit: string;
  requiredCertification: string;
  start: Date;
  durationHours: number;
}

const MAX = 48;

export function eligible(list: Nurse[], s: OpenShift): Nurse[] {
  const res: Nurse[] = [];
  for (const n of list) {
    const h = n.scheduledHoursThisWeek + s.durationHours;
    const ok = n.certifications.includes(s.requiredCertification);
    if (ok && h <= MAX) {
      res.push(n);
    }
  }
  return res;
}
```

इसे पढ़ते हुए, आपको पता लगाना पड़ता है कि `MAX` एक साप्ताहिक घंटा सीमा है, कि `h` अनुमानित घंटे हैं अगर nurse shift लेती है, और कि `ok` का मतलब “सही प्रमाणन रखता है” है। इसमें से कुछ भी कठिन नहीं है, लेकिन यह सब टालने योग्य काम है।

**चरण 1: locals का नाम बदलें।** ये सभी function तक scoped हैं, इसलिए semantic rename सुरक्षित और तत्काल है। उन्हें एक-एक करके करें और बीच में परीक्षण चलने दें।

- `h` `projectedWeeklyHours` बन जाता है: यह कहता है कि संख्या क्या है और किस अवधि में।
- `ok` `isCertified` बन जाता है: यह एक boolean है, इसलिए यह एक तथ्य के रूप में पढ़ता है।
- `res` `eligibleNurses` बन जाता है।
- `n` `nurse` बन जाता है। loop body छोटी है, लेकिन `n` को एक गिनती के रूप में ग़लत पढ़ना आसान है।
- `list` `nurses` बन जाता है और `s` `shift` बन जाता है। parameters function के interface का भाग हैं, लेकिन उनका नाम बदलना TypeScript में callers को प्रभावित नहीं करता, क्योंकि arguments स्थितिगत हैं।

**चरण 2: module स्थिरांक का नाम बदलें।** `MAX` इस module के लिए private है, इसलिए semantic rename हर संदर्भ को update करता है। नए नाम में इकाई और अवधि शामिल है।

**चरण 3: function का नाम बदलें।** `eligible` export किया गया है, इसलिए यह Rename Variable के बजाय [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) है। सभी callers इस repository में हैं, इसलिए सरल प्रक्रिया लागू होती है।

**बाद में:**

```typescript
const MAX_WEEKLY_HOURS = 48;

export function nursesEligibleForShift(nurses: Nurse[], shift: OpenShift): Nurse[] {
  const eligibleNurses: Nurse[] = [];
  for (const nurse of nurses) {
    const projectedWeeklyHours = nurse.scheduledHoursThisWeek + shift.durationHours;
    const isCertified = nurse.certifications.includes(shift.requiredCertification);
    if (isCertified && projectedWeeklyHours <= MAX_WEEKLY_HOURS) {
      eligibleNurses.push(nurse);
    }
  }
  return eligibleNurses;
}
```

तर्क अपरिवर्तित है और शर्त अब उस नियम के रूप में पढ़ती है जिसे एक charge nurse कहेगी। स्पष्ट नामों के साथ, एक और सफ़ाई देखना आसान है: loop एक filter है, और [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) इसे छोटा करेगा। नाम बदलना अक्सर अगली refactoring को स्पष्ट बनाता है।

```typescript
const shift: OpenShift = {
  id: "SH-3307",
  unit: "ICU",
  requiredCertification: "CCRN",
  start: new Date("2026-02-12T19:00:00Z"),
  durationHours: 12,
};

const candidates = nursesEligibleForShift(
  [
    { id: "N-1", name: "Amara Okafor", certifications: ["BLS", "CCRN"], scheduledHoursThisWeek: 36 },
    { id: "N-2", name: "Luis Ortega", certifications: ["BLS"], scheduledHoursThisWeek: 24 },
    { id: "N-3", name: "Mei Tanaka", certifications: ["CCRN"], scheduledHoursThisWeek: 40 },
  ],
  shift,
);
console.log(candidates.map((nurse) => nurse.name)); // ["Amara Okafor"]
```

**एक प्रकाशित स्थिरांक का नाम बदलना।** मान लीजिए `MAX` एक साझा package से export किया गया था जिसे कई सर्विसेज़ import करती हैं। एक प्रत्यक्ष नाम बदलना उन्हें तोड़ देगा। इसके बजाय, नया नाम जोड़ें और पुराने को एक या दो releases के लिए एक deprecated alias के रूप में रखें:

```typescript
export const MAX_WEEKLY_HOURS = 48;

/** @deprecated Use MAX_WEEKLY_HOURS. Will be removed in scheduling-rules 3.0. */
export const MAX = MAX_WEEKLY_HOURS;
```

editors `MAX` के उपयोगों पर रेखा खींचते हैं, उपभोक्ता अपनी गति से migrate करते हैं, और आप अगले major version में alias हटाते हैं। एक स्थिरांक के बजाय परिवर्तनशील साझा स्थिति के लिए, पहले encapsulate करें, जैसा प्रक्रिया में वर्णित है।

## कब उपयोग करें

- **जब एक नाम नहीं कहता कि वेरिएबल क्या रखता है।** छोटे स्कोप के बाहर एकल अक्षर, `data`, `info`, `tmp`, `result`, और `value` सामान्य अपराधी हैं।
- **जब एक नाम ग़लत हो गया है।** वेरिएबल पहले सभी ऑर्डर रखता था और अब केवल बिना शिप हुए रखता है; नाम को पालन करना चाहिए।
- **जब एक संख्या की कोई इकाई नहीं है।** `Ms`, `Seconds`, `Cents`, `Bytes`, या जो भी लागू हो जोड़ें, इससे पहले कि कोई उन्हें मिला दे।
- **जब एक बूलियन एक तथ्य के रूप में नहीं पढ़ता।** `flag` या `check` का नाम `isExpired` या `hasPendingRefund` में बदलें।
- **जब कोड और व्यवसाय एक ही चीज़ के लिए अलग शब्दों का उपयोग करते हैं।** डोमेन शब्दावली की ओर नाम बदलें ताकि बातचीत और कोड संरेखित हों।
- **जब आपने अभी पता लगाया कि एक वेरिएबल का क्या मतलब है।** भूलने से पहले उस समझ को नाम में पकड़ें, अपने एक छोटे कमिट के रूप में।

## कब उपयोग न करें

- **जब scope छोटा है और परिपाटी इसे कवर करती है।** एक तीन-पंक्ति loop में `i`, निर्देशांकों के लिए `x` और `y`, और एक `catch` में `err` हर पाठक के लिए स्पष्ट हैं। वहाँ लंबे नाम शोर जोड़ते हैं।
- **जब नया नाम केवल अलग है, बेहतर नहीं।** नाम बदलने में review ध्यान लगता है और history का पालन करना कठिन होता है। तब नाम बदलें जब नया नाम अधिक जानकारी ले जाता है या एक झूठ हटाता है।
- **जब variable प्रकाशित है और आपके पास कोई migration path नहीं है।** exported नाम एक interface का भाग हैं। एक deprecated alias का उपयोग करें, या परिवर्तनशील स्थिति के लिए, पहले encapsulate करें।
- **जब नाम reflectively उपयोग होता है या data में दिखता है।** variables जिनके नाम object keys, query parameters, template bindings, या serialized fields बन जाते हैं उनके उपभोक्ताओं को भी update करने की ज़रूरत है। यह एक data migration के साथ [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/) के क़रीब है।
- **जब variable के कई काम हैं।** कोई अकेला नाम ईमानदार नहीं होगा। पहले [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) का उपयोग करें, फिर हर भाग को नाम दें।
- **जब आप एक व्यवहार बदलाव के बीच में नाम बदलने के लिए लालायित हैं।** नाम बदलने को अपना commit बनाएँ ताकि समीक्षक इसे जल्दी जाँच सकें और व्यवहार बदलाव पठनीय रहे।

## संबंधित पैटर्न

- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): function नामों और parameters के लिए वही refactoring।
- [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/): एक record या class के एक field का नाम बदलना, जहाँ नाम संग्रहीत या प्रेषित data का भी भाग हो सकता है।
- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): सभी पहुँच को दो functions के ज़रिए भेजकर एक व्यापक रूप से उपयोग किए जाने वाले variable का नाम बदलना सुरक्षित बनाता है।
- [रहस्यमय नाम](../रहस्यमय-नाम/): वह code smell जिसे Rename Variable सबसे अधिक बार ठीक करता है।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): एक मौजूदा का नाम बदलने के बजाय एक अभिव्यक्ति के लिए एक नया, अच्छी तरह नामित variable प्रस्तुत करता है।
- [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/): कई भूमिकाओं वाले एक variable को अलग करता है ताकि हर एक को एक ईमानदार नाम मिल सके।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): साझा domain शब्दावली जिसका अच्छे नामों को उपयोग करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Rename Variable प्रस्तुत करता है; अध्याय 3 smells की सूची को Mysterious Name से खोलता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Rename Variable”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/renameVariable.html>
- Martin Fowler, “TwoHardThings”, martinfowler.com। नामकरण के बारे में Phil Karlton उद्धरण और इसके रूपों को एकत्र करता है। <https://martinfowler.com/bliki/TwoHardThings.html>
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 11, “The Power of Variable Names”, नाम लंबाई, scope, boolean नामों, और इकाइयों पर।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 2, “Meaningful Names”।
- Felienne Hermans, *The Programmer's Brain*, Manning, 2021। एक अध्याय शामिल है कि नाम समझ को कैसे प्रभावित करते हैं और बेहतर कैसे चुनें।
- Arlo Belshee, एक प्रक्रिया के रूप में नामकरण पर blog श्रृंखला, 2016 से उनके व्यक्तिगत blog पर प्रकाशित। नामों को छोटे चरणों में सुधारने का वर्णन करता है, बकवास से ईमानदार से domain-विशिष्ट तक।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Ubiquitous Language विचार का स्रोत।
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”, Rename Symbol सहित। <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, “Naming convention (programming)”। <https://en.wikipedia.org/wiki/Naming_convention_(programming)>
