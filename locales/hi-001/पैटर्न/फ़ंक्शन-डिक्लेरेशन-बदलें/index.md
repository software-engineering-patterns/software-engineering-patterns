---
title: फ़ंक्शन डिक्लेरेशन बदलें
slug: फ़ंक्शन-डिक्लेरेशन-बदलें
category: refactorings
kind: refactoring
summary: एक function का नाम, parameters, या parameter क्रम बदलें, और हर caller को update करें, ताकि घोषणा कहे कि function क्या करता है और वही माँगे जिसकी इसे ज़रूरत है।
aliases:
  - फ़ंक्शन घोषणा बदलें
  - फ़ंक्शन का नाम बदलें
  - मेथड का नाम बदलें
  - पैरामीटर जोड़ें
  - पैरामीटर हटाएँ
  - सिग्नेचर बदलें
  - Change Function Declaration
  - Rename Function
  - Rename Method
  - Add Parameter
  - Remove Parameter
  - Change Signature
tags:
  - refactoring
  - functions
  - naming
  - apis
related:
  - वेरिएबल-का-नाम-बदलें
  - फ़ील्ड-का-नाम-बदलें
  - पैरामीटर-ऑब्जेक्ट-लाएँ
  - पूरा-ऑब्जेक्ट-बनाए-रखें
  - पैरामीटर-को-क्वेरी-से-बदलें
  - फ़्लैग-आर्गुमेंट-हटाएँ
  - फ़ंक्शन-इनलाइन-करें
  - एक्सपैंड-और-कॉन्ट्रैक्ट
---
# फ़ंक्शन डिक्लेरेशन बदलें

## सारांश

Change Function Declaration बदलता है कि एक function अपने callers के सामने ख़ुद को कैसे प्रस्तुत करता है: इसका नाम, यह जो parameters लेता है, या उनका क्रम। हर call site को मेल खाने के लिए update किया जाता है, इसलिए program का व्यवहार वही रहता है जबकि इसकी शब्दावली सुधरती है। Martin Fowler की *Refactoring* के पहले संस्करण में यह कई अलग प्रविष्टियाँ थीं (Rename Method, Add Parameter, Remove Parameter), और कई tools इसे Change Signature कहते हैं। दूसरे संस्करण ने उन्हें मिला दिया क्योंकि प्रक्रिया वही है, और उन functions के लिए एक migration path जोड़ा जिनके callers को आप एक साथ नहीं बदल सकते।

## प्रेरणा

function घोषणाएँ एक सिस्टम के जोड़ हैं। एक पाठक इसके नाम से तय करता है कि एक function खोलना है या नहीं, और एक caller इसकी parameter सूची से तय करता है कि क्या पास करना है। जब कोई भी ग़लत होता है, तो लागत हर caller तक फैलती है: लोग ग़लत पढ़ते हैं कि function क्या करता है, उन मानों को पास करते हैं जिनकी इसे ज़रूरत नहीं, या इसके चारों ओर काम करते हैं।

**नाम।** एक function को नाम देने का सबसे अच्छा समय तब है जब आप इसे समझते हैं, जो अक्सर इसे लिखने के काफ़ी बाद होता है। `calc` या `process` नामक एक function हर पाठक को इसे खोलने के लिए मजबूर करता है। `lateFeeCents` नामक एक function नहीं करता। Fowler की सलाह function के उद्देश्य का वर्णन करने वाली एक टिप्पणी लिखना और फिर टिप्पणी को नाम में बदलना है। अगर आप ख़ुद को एक pull request में एक function को समझाते पाते हैं, तो स्पष्टीकरण शायद वह नाम है जो इसका होना चाहिए।

**parameters।** parameter सूची निर्धारित करती है कि एक function को किस संदर्भ की ज़रूरत है और इसलिए इसका उपयोग कहाँ किया जा सकता है:

- **एक parameter हटाना** जिसका function अब उपयोग नहीं करता एक निर्भरता काटता है और callers को बेकार में एक मान बनाने से रोकता है।
- **एक parameter जोड़ना** एक function को एक मान का उपयोग करने देता है जिस तक यह पहले एक global या एक hard-coded स्थिरांक के ज़रिए पहुँच रहा था, जो इसे परीक्षण योग्य और पुन: प्रयोज्य बनाता है।
- **एक parameter को संकीर्ण करना** एक पूरे object से उस एक field तक जिसे यह वास्तव में पढ़ता है (उदाहरण के लिए `Account` से `daysOverdue` तक) function को उस object के आकार से अलग करता है, ताकि इसे उस कोड से call किया जा सके जिसके पास एक संख्या है लेकिन कोई account नहीं। उलटी चाल, कई fields के बजाय पूरा object पास करना, [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/) है, और उनके बीच चुनना एक नियम के बजाय एक वास्तविक design निर्णय है।
- **parameters को पुनः क्रमित करना** संबंधित functions को संगत बना सकता है, हालाँकि TypeScript में एक ही type के दो parameters को पुनः क्रमित करना एक जाल है जिसे compiler नहीं पकड़ेगा।

parameters के लिए कोई स्थायी रूप से सही उत्तर नहीं है। Fowler ज़ोर देते हैं कि जैसे-जैसे आप domain को समझते हैं, आपको अपना मन बदलने की उम्मीद करनी चाहिए, और इस refactoring के साथ सहज होना ही आपको ऐसा करने देता है।

Change Function Declaration एक परिवार केंद्र है। कई अधिक विशिष्ट refactorings विशेष मामले या निकट रिश्तेदार हैं: [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) एक साथ यात्रा करने वाले parameters के एक समूह को बदलता है, [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) एक boolean द्वारा नियंत्रित एक function को विभाजित करता है, [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) एक parameter हटाता है जिसे function स्वयं निकाल सकता है, और [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/) एक parameter जोड़कर लगभग-दोहराए functions को मिलाता है। जब उनमें से एक फ़िट हो, तो उसका उपयोग करें; नाम बदलने और सरल जोड़ या हटाने के लिए सादे Change Function Declaration तक पहुँचें। एक function के बजाय एक variable या एक record field का नाम बदलने के लिए, [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/) और [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/) देखें।

## प्रक्रिया

Fowler दो प्रक्रियाओं का वर्णन करते हैं। सरल वाली का उपयोग करें जब आप घोषणा और हर caller को एक बार में बदल सकते हैं। migration वाली का उपयोग करें जब कई callers हों, जब callers अन्य repositories या टीमों में रहते हों, या जब बदलाव इतना जटिल हो कि आप छोटे कदम चाहते हों।

**सरल प्रक्रिया**

1. **अगर आप एक parameter हटा रहे हैं, तो सुनिश्चित करें कि body इसका उपयोग नहीं करती।** overrides और interface implementations भी जाँचें: यहाँ अप्रयुक्त एक parameter किसी अन्य implementation द्वारा उपयोग किया जा सकता है।
2. **घोषणा को** नए नाम या parameter सूची में **बदलें**।
3. **पुरानी घोषणा के हर संदर्भ को खोजें** और इसे update करें। TypeScript में, type checker ग़लत arity या argument types वाली call sites पाता है, और “Rename Symbol” (Visual Studio Code में F2) पूरे project में हर semantic संदर्भ का नाम बदलता है।
4. **परीक्षण करें।**

एक बार में एक बदलाव करें: नाम बदलें, फिर परीक्षण करें; एक parameter जोड़ें, फिर परीक्षण करें। उन्हें मिलाना वह है जिससे ग़लतियाँ फिसल जाती हैं।

**Migration प्रक्रिया**

1. **अगर ज़रूरत हो तो body को refactor करें** ताकि जिस भाग को आप रखना चाहते हैं उसे निकालना आसान हो।
2. **पूरी body पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें** ताकि नए नाम और parameters के साथ नया function बने। अगर नया नाम पुराने से टकराता है, तो एक अस्थायी नाम का उपयोग करें।
3. **पुराने function को नए को प्रत्यायोजित करवाएँ**, ज़रूरत के अनुसार arguments को अनुकूलित करते हुए। अगर नए function को एक parameter चाहिए जो पुराने के पास नहीं था, तो पुराना function एक समझदार मान प्रदान करता है।
4. **परीक्षण करें।**
5. **पुराने function को deprecated चिह्नित करें** ताकि tools शेष उपयोगों को चिह्नित करें। TypeScript में, एक `@deprecated` JSDoc tag editors को इसकी calls पर रेखा खींचने देता है।
6. **callers को एक-एक करके migrate करें**, हर एक के बाद परीक्षण करते हुए। हर migration एक छोटा, स्वतंत्र commit है।
7. **जब कोई callers न बचें, तो [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) का उपयोग करें** या बस पुराना function हटा दें। अगर आपने एक अस्थायी नाम का उपयोग किया, तो नए function का नाम अंतिम में बदलें।

एक प्रकाशित API के लिए, चरण 5 से 7 में महीने लग सकते हैं और releases में फैल सकते हैं। यह [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) का function-स्तरीय रूप है: नया आकार जोड़ें, clients को पार ले जाएँ, फिर पुराना हटाएँ। इसे एक स्पष्ट [API डेप्रिकेशन](../api-डेप्रिकेशन/) नीति के साथ जोड़ें और, तोड़ने वाले निष्कासनों के लिए, [API वर्ज़निंग](../api-वर्ज़निंग/) या [semantic versioning](https://en.wikipedia.org/wiki/Software_versioning) के तहत एक major version वृद्धि।

## उदाहरण

एक subscription product में एक billing module यह function export करता है। इसे invoicing से, collections job से, और reminder emails render करने वाले कोड से call किया जाता है।

```typescript
export interface Account {
  id: string;
  ownerEmail: string;
  balanceCents: number;
  daysOverdue: number;
  plan: "starter" | "team" | "enterprise";
}

/** Returns the fee. */
export function fee(account: Account, applyCap: boolean): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return applyCap ? Math.min(raw, 5_000) : raw;
}

// invoicing.ts
const invoiceFee = fee(account, true);

// collections.ts
const collectionsFee = fee(account, true);

// reminder-email.ts, which only knows a balance and a day count from the email job's payload
const previewFee = fee(
  { id: "", ownerEmail: "", plan: "starter", balanceCents: payload.balanceCents, daysOverdue: payload.daysOverdue },
  true,
);
```

तीन समस्याएँ दिखती हैं। नाम `fee` नहीं कहता कि कौन सा शुल्क। `Account` parameter email कोड को केवल दो संख्याएँ पास करने के लिए एक account गढ़ने के लिए मजबूर करता है। और हर caller `applyCap` के लिए `true` पास करता है; कोई uncapped path का उपयोग नहीं करता, जो अब मृत है।

**चरण 1: अप्रयुक्त flag हटाएँ (सरल प्रक्रिया)।** सभी callers इस repository में हैं, इसलिए घोषणा और हर call को एक commit में बदलें। parameter हटाने का मतलब uncapped branch हटाना है। खोज पुष्टि करती है कि कोई caller `false` पास नहीं करता, इसलिए यह सुरक्षित है।

```typescript
export function fee(account: Account): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return Math.min(raw, 5_000);
}
```

**चरण 2: parameters का नाम बदलें और संकीर्ण करें (migration प्रक्रिया)।** मान लीजिए एक अलग analytics package भी `fee` import करता है, जिसका स्वामी एक अन्य टीम है। आप उनके कोड को उसी commit में नहीं बदल सकते, इसलिए migrate करें। body को आपके चाहे नाम और parameters वाले एक नए function में निकालें, और पुराने को प्रत्यायोजित करवाएँ।

```typescript
const LATE_FEE_RATE = 0.015;
const LATE_FEE_FLAT_CENTS = 500;
const LATE_FEE_CAP_CENTS = 5_000;

/** Late fee in cents for an overdue balance; zero when nothing is overdue. */
export function lateFeeCents(balanceCents: number, daysOverdue: number): number {
  if (daysOverdue <= 0) return 0;
  const raw = Math.round(balanceCents * LATE_FEE_RATE) + LATE_FEE_FLAT_CENTS;
  return Math.min(raw, LATE_FEE_CAP_CENTS);
}

/** @deprecated Use lateFeeCents(balanceCents, daysOverdue). Will be removed in billing 4.0. */
export function fee(account: Account): number {
  return lateFeeCents(account.balanceCents, account.daysOverdue);
}
```

परीक्षण चलाएँ। किसी भी caller के लिए कुछ नहीं बदला, और editors अब `fee` की हर call पर एक रेखा खींचते हैं।

**चरण 3: callers को एक-एक करके migrate करें।**

```typescript
// invoicing.ts
const invoiceFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// collections.ts
const collectionsFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// reminder-email.ts: no fake account any more
const previewFee = lateFeeCents(payload.balanceCents, payload.daysOverdue);
```

email कोड दिखाता है कि संकीर्ण करने से क्यों मदद मिली: इसके पास दो संख्याएँ थीं और अब दो संख्याएँ पास करता है।

**चरण 4: पुराना function हटाएँ।** एक बार analytics टीम migrate कर चुकी हो और deprecation window बीत चुकी हो, अगले major release में `fee` हटाएँ।

```typescript
console.log(lateFeeCents(120_000, 12)); // 2300
console.log(lateFeeCents(900_000, 45)); // 5000, capped
console.log(lateFeeCents(120_000, 0)); // 0
```

**एक TypeScript सावधानी।** नया signature दो `number` parameters लेता है, और एक caller जो उन्हें बदल देता है, `lateFeeCents(account.daysOverdue, account.balanceCents)`, फिर भी compile होता है। अगर आपके codebase में वह जोखिम वास्तविक है, तो एक अकेले options object (`lateFeeCents({ balanceCents, daysOverdue })`) पर विचार करें, जो [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) है, या cents और दिनों के लिए अलग types, जो [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) है। signature का ग़लत उपयोग कठिन बनाना घोषणा को सही करने का भाग है।

## कब उपयोग करें

- **जब एक फ़ंक्शन का नाम वर्णन नहीं करता कि यह क्या करता है।** अगर कॉलर्स को यह जानने के लिए बॉडी पढ़नी पड़ती है कि `handle`, `process`, या `doIt` क्या करता है, तो इसका नाम बदलें।
- **जब एक पैरामीटर अब उपयोग नहीं होता।** इसे हटाएँ ताकि कॉलर्स बेकार में मानों की गणना करना बंद करें, और ताकि निर्भरता ग़ायब हो जाए।
- **जब एक फ़ंक्शन किसी चीज़ तक पहुँचता है जो इसे दी जानी चाहिए।** एक ग्लोबल, एक सिंगलटन, या घड़ी पढ़ने के बजाय एक पैरामीटर जोड़ें, ताकि फ़ंक्शन परीक्षण योग्य बने।
- **जब एक फ़ंक्शन एक पूरा ऑब्जेक्ट लेता है लेकिन एक या दो फ़ील्ड पढ़ता है**, और जिन कॉलर्स के पास ऑब्जेक्ट नहीं है वे इसका उपयोग करना चाहते हैं।
- **जब संबंधित फ़ंक्शन अपने पैरामीटर असंगत क्रमों में लेते हैं**, और कॉलर्स उन्हें मिलाते रहते हैं।
- **जब डोमेन शब्दावली बदल गई है।** अगर व्यवसाय अब “subscription” कहता है जहाँ कोड “plan” कहता है, तो फ़ंक्शनों का नाम बदलें ताकि कोड और बातचीत एक ही शब्दों का उपयोग करें। [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) देखें।

## कब उपयोग न करें

- **जब एक अधिक विशिष्ट refactoring फ़िट होती है।** हमेशा एक साथ यात्रा करने वाले parameters का एक समूह [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) माँगता है; व्यवहार चुनने वाला एक boolean [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) माँगता है।
- **जब function एक सार्वजनिक API है और आपके पास कोई migration path नहीं है।** एक library में एक exported function का नाम बदलना हर उपभोक्ता को तोड़ता है। एक deprecation अवधि के साथ migration प्रक्रिया का उपयोग करें, या इसे छोड़ें और एक बेहतर-नामित alias जोड़ें।
- **जब callers तक गतिशील रूप से पहुँचा जाता है।** reflection, string-आधारित dispatch, configuration files, route tables, या remote procedure calls के ज़रिए नाम से invoke किए गए functions “find references” के लिए अदृश्य हैं। एक नाम बदलना साफ़ compile हो सकता है और production में विफल हो सकता है।
- **जब आप एक parameter को संकीर्ण कर रहे हैं जिसके फिर से चौड़ा होने की संभावना है।** अगर एक function आज एक object का एक field पढ़ता है और अगले feature को स्पष्ट रूप से तीन और चाहिए, तो object रखें।
- **जब बदलाव refactoring को व्यवहार बदलाव के साथ मिलाता है।** एक parameter हटाना जिस पर कोई caller अभी भी निर्भर करता है एक व्यवहार बदलाव है। पहले व्यवहार तय करें, अपने परीक्षणों के साथ एक अलग commit के रूप में।
- **जब नाम केवल अलग है, बेहतर नहीं।** नाम बदलने से समीक्षकों का ध्यान और history में उथल-पुथल की लागत आती है। तब नाम बदलें जब नया नाम अधिक जानकारी ले जाता है, व्यक्तिगत रुचि से मेल खाने के लिए नहीं।

## उलटी रीफ़ैक्टरिंग

Change Function Declaration अपना स्वयं का उलटा है: किसी भी नाम या parameter बदलाव को पुरानी घोषणा के साथ इसे फिर से लागू करके उलटा जा सकता है। अधिक विशिष्ट रिश्तेदारों के नामित उलटे हैं, जैसे [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) और [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/), और [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/) और [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/)।

## संबंधित पैटर्न

- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/) और [फ़ील्ड का नाम बदलें](../फ़ील्ड-का-नाम-बदलें/): variables और record fields के लिए वही नामकरण चाल।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): parameters के एक गुच्छे को एक object से बदलता है।
- [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): इसके कई fields के बजाय एक पूरा object पास करता है, संकीर्ण करने का उलटा।
- [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/): एक parameter हटाता है जिसकी function स्वयं गणना कर सकता है।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): एक boolean parameter द्वारा नियंत्रित एक function को विभाजित करता है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): एक migration के अंत में प्रत्यायोजित करने वाले wrapper को हटाता है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): migration प्रक्रिया के पीछे की सामान्य रणनीति।
- [API डेप्रिकेशन](../api-डेप्रिकेशन/): एक पुरानी घोषणा को सेवानिवृत्त करने का नीति पक्ष जिसका बाहरी callers उपयोग करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Change Function Declaration को इसकी सरल और migration दोनों प्रक्रियाओं के साथ प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Change Function Declaration”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। अलग “Rename Method”, “Add Parameter”, और “Remove Parameter” प्रविष्टियाँ।
- Danilo Sato, “ParallelChange”, martinfowler.com, 2014। एक interface बदलने के लिए expand, migrate, और contract दृष्टिकोण। <https://martinfowler.com/bliki/ParallelChange.html>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 51, “Design method signatures carefully”, नामकरण पर और एक ही type के parameters की लंबी सूचियों से बचने पर।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 3, “Functions”, function arguments और flag arguments पर।
- TypeScript दस्तावेज़ीकरण, “JSDoc Reference”, `@deprecated` tag सहित। <https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html>
- Tom Preston-Werner, “Semantic Versioning 2.0.0”। <https://semver.org/>
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”, Rename Symbol सहित। <https://code.visualstudio.com/docs/editing/refactoring>
