---
title: प्रॉपर्टी-आधारित टेस्टिंग
slug: प्रॉपर्टी-आधारित-टेस्टिंग
category: testing
kind: pattern
summary: ऐसे सामान्य नियम बताएँ जिनका आपके कोड को हमेशा पालन करना चाहिए, और एक उपकरण को उन्हें तोड़ने की कोशिश के लिए सैकड़ों यादृच्छिक इनपुट उत्पन्न करने दें, किसी भी विफलता को एक न्यूनतम उदाहरण तक सिकोड़ते हुए।
aliases:
  - प्रॉपर्टी-आधारित टेस्टिंग
  - गुण-आधारित परीक्षण
  - जनरेटिव टेस्टिंग
  - क्विकचेक-शैली टेस्टिंग
  - Property-Based Testing
  - Generative Testing
  - QuickCheck-style Testing
tags:
  - test-generation
  - test-oracle
  - randomized-testing
  - unit-testing
related:
  - फ़ज़-टेस्टिंग
  - पैरामीटराइज़्ड-टेस्ट
  - म्यूटेशन-टेस्टिंग
  - कैरेक्टराइज़ेशन-टेस्ट
  - अप्रूवल-टेस्टिंग
  - प्योर-फ़ंक्शन
  - डिज़ाइन-बाय-कॉन्ट्रैक्ट
  - टेस्ट-ड्रिवन-डेवलपमेंट
---
# प्रॉपर्टी-आधारित टेस्टिंग

## सारांश

property-based testing में, आप एक गुण का वर्णन करते हैं, एक कथन जो हर वैध इनपुट के लिए सत्य होना चाहिए (“एक राशि को किस्तों में बाँटना कभी एक cent नहीं खोता”), और आज़माने के लिए इनपुट का प्रकार। framework कई यादृच्छिक इनपुट उत्पन्न करता है, हर एक के विरुद्ध गुण जाँचता है, और जब एक विफल होता है, तो इसे सबसे छोटे इनपुट तक सिकोड़ता है जो इसे मिल सके जो फिर भी विफल हो। Koen Claessen और John Hughes ने 2000 में Haskell के लिए QuickCheck के साथ यह दृष्टिकोण प्रस्तुत किया; यह अब अधिकांश भाषाओं के लिए मौजूद है, TypeScript के लिए fast-check सहित।

## अन्य नाम

जनरेटिव टेस्टिंग (Generative testing)। क्विकचेक-शैली टेस्टिंग (QuickCheck-style testing), मूल library के नाम पर।

## उद्देश्य

उन मामलों में bugs खोजें जिन्हें लिखने का आपने नहीं सोचा, कुछ हाथ से चुने उदाहरणों के बजाय एक बड़े, विविध, स्वचालित रूप से उत्पन्न इनपुट क्षेत्र पर सामान्य नियम परखकर।

## समस्या

आपकी भुगतान टीम किस्त योजनाओं का समर्थन करती है। 100 dollar का item ख़रीदने वाला एक ग्राहक 3 हिस्सों में भुगतान कर सकता है, इसलिए कोड को 10,000 cents को 3 integer राशियों में बाँटना होगा। आप स्पष्ट फ़ंक्शन और तीन उदाहरण-आधारित tests लिखते हैं: 2 हिस्सों में 10,000, 3 हिस्सों में 9,999, 4 हिस्सों में 100। सभी पास होते हैं। आप ship करते हैं।

एक महीने बाद, finance रिपोर्ट करता है कि मुट्ठी भर योजनाओं की अंतिम किस्त माइनस एक cent है। bug केवल योग और हिस्सों की संख्या के विशेष संयोजनों के लिए दिखता है, जहाँ हर किस्त को ऊपर round करना योग से अधिक जोड़ता है। आपके तीन उदाहरणों में से कोई उस संयोजन तक नहीं पहुँचा, क्योंकि आपने वे उदाहरण चुने जो आप पहले से समझते थे। उदाहरण-आधारित tests उन मामलों को जाँचते हैं जिनकी लेखक ने कल्पना की; bugs उन मामलों में रहते हैं जिनकी लेखक ने नहीं की।

आप पचास और उदाहरण लिख सकते हैं। आप फिर भी अनुमान लगा रहे होंगे, और test file संख्याओं की एक दीवार बन जाएगी जो वास्तविक नियम छिपाती है: हिस्सों को योग तक जुड़ना चाहिए, कोई ऋणात्मक नहीं हो सकता, और उन्हें अधिकतम एक cent से भिन्न होना चाहिए।

## संदर्भ और प्रभावी कारक

- **इनपुट क्षेत्र विशाल हैं।** दो छोटे integers भी लाखों संयोजन देते हैं; strings, lists, और नेस्टेड records प्रभावी रूप से अनंत देते हैं।
- **लेखक कोड के अंध-बिंदु साझा करते हैं।** कोड लिखने वाला व्यक्ति उसी मानसिक मॉडल से उदाहरण चुनता है जिसने bug उत्पन्न किया।
- **नियम अक्सर उत्तरों से बताने में आसान हैं।** आप 10 हिस्सों में 17 cents की सटीक किस्तें नहीं जानते होंगे, लेकिन आप जानते हैं कि उन्हें 17 तक जुड़ना चाहिए।
- **विफलताएँ समझने योग्य होनी चाहिए।** 400 तत्वों का एक यादृच्छिक विफल इनपुट बेकार है जब तक इसे घटाया न जा सके।
- **tests दोहराने योग्य होने चाहिए।** यादृच्छिकता केवल तब मूल्यवान है जब एक विफलता को ठीक-ठीक फिर से चलाया जा सके।
- **गुण खोजने में अभ्यास लगता है।** उदाहरणों के आदी developers को पहले यह कहने में अक्सर कठिनाई होती है कि क्या हमेशा सत्य है।

## समाधान

tests को सार्वभौमिक रूप से परिमाणित कथनों के रूप में लिखें, और एक library को प्रति-उदाहरणों की खोज करने दें।

हर property-based test के तीन हिस्से हैं:

- **Generators (arbitraries)।** इनपुट क्षेत्र के वर्णन: एक सीमा में integers, records के arrays, एक pattern से मेल खाते strings। libraries छोटे generators को बड़े में संयोजित करती हैं।
- **Property।** एक फ़ंक्शन जो उत्पन्न इनपुट लेता है और true लौटाता है, या throw करता है, अगर नियम सत्य है।
- **Runner।** इनपुट उत्पन्न करता है (कई libraries में डिफ़ॉल्ट रूप से 100), गुण जाँचता है, और विफलता पर इनपुट को **सिकोड़ता** है: यह सरल रूपांतर (छोटी संख्याएँ, छोटी lists, कम fields) आज़माता है और जो फिर भी विफल हों उन्हें रखता है, जब तक यह एक स्थानीय न्यूनतम तक नहीं पहुँचता। यह उस न्यूनतम प्रति-उदाहरण की रिपोर्ट run को फिर से चलाने के लिए एक seed के साथ करता है।

कठिन हिस्सा गुण चुनना है। कुछ विश्वसनीय परिवार:

- **अपरिवर्तनीय नियम।** output के बारे में कुछ जो हमेशा सत्य है: हिस्से योग तक जुड़ते हैं, एक क्रमबद्ध सूची क्रम में है और उसमें वही तत्व हैं।
- **Round trips।** encode फिर decode करना इनपुट लौटाता है: `parse(format(x))` `x` के बराबर है। [round-trip conversion](https://en.wikipedia.org/wiki/Round-trip_format_conversion) देखें।
- **Oracles।** एक सरल, धीमे, या पुराने कार्यान्वयन से तुलना करें जो सही ज्ञात है। एक पुनर्लेखन के दौरान, legacy कोड एक अच्छा oracle बनाता है।
- **Metamorphic संबंध।** इनपुट बदलने पर output कैसे बदलता है: एक item जोड़ना cart योग को कभी कम नहीं करता।
- **Idempotence।** कुछ दो बार करना एक बार करने के बराबर है: एक पते को दो बार सामान्यीकृत करना एक बार जितना ही परिणाम देता है।
- **Stateful मॉडल।** सिस्टम और एक सरल मॉडल (उदाहरण के लिए, एक cache के स्थान पर एक in-memory map) के विरुद्ध commands के यादृच्छिक अनुक्रम चलाएँ, और हर कदम के बाद जाँचें कि वे सहमत हैं।

property-based tests उदाहरणों को प्रतिस्थापित नहीं करते। कुछ उदाहरण सामान्य व्यवहार दस्तावेज़ित करते हैं और ज्ञात मामलों को पिन करते हैं; गुण उनके आसपास के क्षेत्र की खोज करते हैं।

## संरचना

```mermaid
flowchart LR
    Gen["Generators"] --> Input["Random input"]
    Input --> Prop{"Property holds?"}
    Prop -->|yes, more runs left| Gen
    Prop -->|yes, all runs done| Pass["Pass"]
    Prop -->|no| Shrink["Shrink: try simpler inputs that still fail"]
    Shrink --> Report["Report minimal counterexample and seed"]
```

runner तब तक loop करता है जब तक यह इनपुट की configured संख्या जाँच न ले या एक विफलता न पा ले। विफलता पर, सिकोड़ना विफल इनपुट से व्युत्पन्न सरल इनपुट की खोज करता है, केवल उन्हें रखते हुए जो फिर भी विफल हों। रिपोर्ट मिला सबसे छोटा प्रति-उदाहरण और सटीक run को दोहराने के लिए आवश्यक seed देती है।

## उदाहरण

समस्या का दोषपूर्ण splitter हर किस्त को round करता है और शेष को अंतिम में रखता है।

```typescript
// installments.ts (first version)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  const each = Math.round(totalCents / parts);
  const installments = Array<number>(parts - 1).fill(each);
  installments.push(totalCents - each * (parts - 1));
  return installments;
}
```

property-based test नियमों को सीधे बताता है, Vitest के अंदर fast-check का उपयोग करते हुए।

```typescript
// installments.property.test.ts
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { splitIntoInstallments } from "./installments.js";

const totalCents = fc.integer({ min: 0, max: 10_000_000 });
const parts = fc.integer({ min: 1, max: 48 });

describe("splitIntoInstallments", () => {
  it("never loses or invents money", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(result).toHaveLength(n);
        expect(result.reduce((sum, cents) => sum + cents, 0)).toBe(total);
      }),
    );
  });

  it("produces installments that are non-negative and within one cent of each other", () => {
    fc.assert(
      fc.property(totalCents, parts, (total, n) => {
        const result = splitIntoInstallments(total, n);
        expect(Math.min(...result)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...result) - Math.min(...result)).toBeLessThanOrEqual(1);
      }),
    );
  });
});
```

पहला गुण पास होता है: शेष चाल योग को संरक्षित करती है। दूसरा कुछ runs के भीतर विफल होता है, और fast-check जो भी बड़ा यादृच्छिक मामला इसे मिला उसे कुछ छोटे तक सिकोड़ता है। इस bug के लिए न्यूनतम मामले 4 हिस्सों में 6 cents जैसे दिखते हैं, जो `[2, 2, 2, 0]` (दो cents का फैलाव) देता है, या 4 हिस्सों में 2 cents, जो `[1, 1, 1, -1]` देता है। रिपोर्ट में एक seed और path शामिल है जिसे आप ठीक उस run को फिर से चलाने के लिए `fc.assert` को वापस पास कर सकते हैं।

सुधार शेष को एक-एक cent करके बाँटता है।

```typescript
// installments.ts (fixed)
export function splitIntoInstallments(totalCents: number, parts: number): number[] {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new RangeError("totalCents must be a non-negative integer");
  if (!Number.isInteger(parts) || parts < 1) throw new RangeError("parts must be a positive integer");
  const base = Math.floor(totalCents / parts);
  const remainder = totalCents % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}
```

round-trip गुण लिखना भी उतना ही तेज़ है। यहाँ, प्रदर्शन के लिए राशियों का स्वरूपण और उन्हें एक form field से वापस parse करना हर राशि के लिए सहमत होना चाहिए, शून्य, एकल-अंक cents, और बड़े मानों सहित।

```typescript
// money-format.property.test.ts
import { it } from "vitest";
import fc from "fast-check";

export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function parseCents(text: string): number {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(text.trim());
  if (!match) throw new Error(`Not a money amount: ${text}`);
  const [, sign, units, hundredths] = match;
  const value = Number(units) * 100 + Number(hundredths);
  return sign === "-" ? -value : value;
}

it("parse(format(x)) returns x for every safe integer amount", () => {
  fc.assert(
    fc.property(fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }), (cents) => parseCents(formatCents(cents)) === cents),
    { numRuns: 1_000 },
  );
});
```

`padStart(2, "0")` को कुछ नहीं में बदलकर देखें: गुण विफल होता है, और सिकोड़ना 1 जैसे एक-अंक cents मान की रिपोर्ट करता है, जो `0.1` के रूप में स्वरूपित होता है, जो ठीक वह मामला है जिसे एक मनुष्य सबसे अधिक भूलेगा।

## कब उपयोग करें

- कोड के स्पष्ट नियम हैं जो सभी इनपुट के लिए सत्य हैं: रूपांतरण, parsers और serializers, पैसे या समय पर गणनाएँ, डेटा संरचनाएँ, sorting और merging, encoders।
- एक भरोसेमंद oracle मौजूद है: एक पुराना कार्यान्वयन जिसे आप बदल रहे हैं, एक धीमा संदर्भ संस्करण, या एक सरल मॉडल।
- इनपुट क्षेत्र इतना बड़ा या संरचित है कि हाथ से चुने उदाहरण मनमाने लगते हैं।
- आप ऐसे कोड को मज़बूत करना चाहते हैं जिसमें पहले से production में किनारे-मामले bugs रहे हैं।
- आप stateful घटक (caches, queues, account ledgers) परख रहे हैं और उनके व्यवहार का एक सरल मॉडल वर्णित कर सकते हैं।

## कब उपयोग न करें

- व्यवहार बिना सामान्य नियम के विशिष्ट व्यावसायिक निर्णयों की एक सूची है (“Ohio में Gold सदस्यों को मंगलवार को मुफ़्त shipping मिलती है”)। उदाहरण, शायद एक [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/) के रूप में, इसे अधिक स्पष्ट रूप से व्यक्त करते हैं।
- एकमात्र गुण जो आप सोच सकते हैं वह कार्यान्वयन को फिर से बताता है। एक test जो उसी algorithm से अपेक्षित मान की गणना करता है कुछ सिद्ध नहीं करता।
- कोड धीमा है या इसके महँगे दुष्प्रभाव हैं (वास्तविक network कॉलें, वास्तविक डेटाबेस), जो प्रति test सैकड़ों runs को अव्यावहारिक बनाते हैं। इसके बजाय एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) core परखें।
- आप बाहर से एक parser या binary स्वरूप में crashes और सुरक्षा छेद खोजना चाहते हैं, घंटों के runs पर कवरेज मार्गदर्शन के साथ। वह [फ़ज़ टेस्टिंग](../फ़ज़-टेस्टिंग/) है, जो property-based tests का पूरक है।
- टीम को पहले legacy output के लिए एक regression सुरक्षा जाल चाहिए। [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) या [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/) आपको वहाँ तेज़ी से पहुँचाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किनारे मामले खोजता है जिन्हें लिखने का किसी ने नहीं सोचा | अच्छे गुण उदाहरणों से सोचना कठिन है |
| सिकोड़ना छोटे, पठनीय प्रति-उदाहरण उत्पन्न करता है | यादृच्छिक निर्माण अच्छी तरह डिज़ाइन किए generators के बिना संकीर्ण मामले चूक सकता है |
| tests नियम व्यक्त करते हैं, जो इरादे को दस्तावेज़ित करता है | runs एकल उदाहरणों से धीमे हैं |
| एक गुण कई दोहराव वाले उदाहरणों को बदलता है | अनियतता को दोहराने योग्य रहने के लिए seed प्रबंधन चाहिए |
| oracles और मॉडल पुनर्लेखन और refactorings को सुरक्षित बनाते हैं | जटिल domain डेटा के लिए custom generators वास्तविक प्रयास लेते हैं |

केंद्रीय तनाव विस्तार और सटीकता के बीच है। एक गुण किसी भी उदाहरण से कहीं अधिक इनपुट कवर करता है, लेकिन यह हर एक के बारे में कुछ कमज़ोर कहता है: “हिस्से योग तक जुड़ते हैं” यह नहीं कहता कि हिस्से क्या हैं। उदाहरण सटीक और संकीर्ण हैं। सबसे मज़बूत suites दोनों उपयोग करते हैं: कुछ उदाहरण जो सामान्य मामलों के अपेक्षित उत्तरों को स्थिर करते हैं, और कुछ गुण जो बाक़ी सब के पार नियमों की रक्षा करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **generators को वैध इनपुट तक सीमित करें।** वह उत्पन्न करें जो फ़ंक्शन स्वीकार करता है, और अवैध इनपुट की अस्वीकृति को अलग से परखें। उत्पन्न मानों को बाद में filter करना (`.filter`) runs बर्बाद करता है अगर अधिकांश त्यागे जाते हैं।
- **वितरण को समायोजित करें।** छोटे मान और सीमा मान अधिकांश bugs खोजते हैं; अच्छी libraries उनकी ओर झुकाव रखती हैं, और आप स्पष्ट किनारे मामले जोड़ सकते हैं।
- **seed दर्ज करें।** विफलता पर इसे print करें, और इसे CI logs में या स्थानीय रूप से फिर से चलाएँ। कई टीमें हर सिकुड़े प्रति-उदाहरण को एक स्थायी उदाहरण test के रूप में भी रखती हैं।
- **गुणों को तेज़ रखें।** प्रति गुण सैकड़ों runs जुड़ते हैं; परीक्षण के तहत कोड को memory में, बिना I/O के, रखें।
- **कोड को फिर से बताने से बचें।** अगर आपके गुण में कार्यान्वयन जैसा ही अंकगणित है, तो इसके बजाय एक अपरिवर्तनीय नियम, एक round trip, या एक oracle खोजें।
- **सिस्टमों के लिए stateful testing आज़माएँ।** fast-check का `fc.commands` और Hypothesis की stateful testing एक मॉडल के विरुद्ध operations के अनुक्रम उत्पन्न करते हैं, जिसने डेटाबेस और वितरित सिस्टमों में गंभीर bugs खोजे हैं।
- **स्वयं tests जाँचें।** [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/) उन गुणों को प्रकट करता है जो वास्तविक बदलावों को नोटिस करने के लिए बहुत कमज़ोर हैं।
- **गुण executable अनुबंध हैं।** वे [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/) के साथ अच्छी तरह जुड़ते हैं: पूर्व-शर्तें generator बाधाएँ बनती हैं, उत्तर-शर्तें गुण बनती हैं।

## ज्ञात उपयोग

- हैस्केल के लिए QuickCheck, मूल library, Claessen और Hughes के 2000 के paper से।
- एर्लांग के लिए Quviq QuickCheck का उपयोग औद्योगिक सिस्टम परखने के लिए किया गया है; John Hughes और सहयोगियों ने case studies प्रकाशित की हैं, Dropbox file synchronization सर्विस पर एक सहित।
- हाइपोथिसिस Python के लिए मानक property-based testing library है, सिकोड़ने और stateful testing के साथ।
- फ़ास्ट-चेक JavaScript और TypeScript के लिए property-based testing देता है और Vitest और Jest के साथ एकीकृत होता है।
- जेक्विक (Java), FsCheck (.NET), ScalaCheck (Scala), और PropEr (Erlang) इस दृष्टिकोण को दूसरे platforms पर लाते हैं।

## संबंधित पैटर्न

- [फ़ज़ टेस्टिंग](../फ़ज़-टेस्टिंग/): भी इनपुट उत्पन्न करता है, लेकिन अधिकतर विकृत, आमतौर पर कवरेज-निर्देशित, बताए नियमों की जाँच के बजाय crashes की तलाश में।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): हाथ से लिखे उदाहरणों की एक निश्चित table पर एक test चलाता है; गुण table उत्पन्न करते हैं।
- [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/): मूल्यांकन करता है कि क्या tests, गुणों सहित, डाले गए दोषों का पता लगाते हैं।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): विशिष्ट वर्तमान outputs दर्ज करता है; एक oracle के रूप में उपयोग किया पुराना कार्यान्वयन चरित्रांकन को एक गुण में बदलता है।
- [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/): पूरे outputs को स्वीकृत files के विरुद्ध सत्यापित करता है, सटीकता पैमाने का विपरीत छोर।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): गुणों के साथ परखने के लिए सबसे आसान कोड, क्योंकि यह तेज़ और नियतात्मक है।
- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): अनुबंध उसी प्रकार के नियम बताते हैं जिन्हें गुण जाँचते हैं।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): गुण भी उदाहरणों जितना ही डिज़ाइन चला सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Koen Claessen और John Hughes, “QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs”, *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*, 2000। <https://doi.org/10.1145/351240.351266>
- John Hughes, “Experiences with QuickCheck: Testing the Hard Stuff and Staying Sane”, *A List of Successes That Can Change the World* में, Springer, 2016।
- John Hughes, Benjamin C. Pierce, Thomas Arts, और Ulf Norell, “Mysteries of Dropbox: Property-Based Testing of a Distributed Synchronization Service”, IEEE International Conference on Software Testing, Verification and Validation (ICST), 2016।
- Fred Hebert, *Property-Based Testing with PropEr, Erlang, and Elixir*, Pragmatic Bookshelf, 2019। <https://pragprog.com/titles/fhproper/property-based-testing-with-proper-erlang-and-elixir/>
- Scott Wlaschin, “Choosing properties for property-based testing”, F# for Fun and Profit। <https://fsharpforfunandprofit.com/posts/property-based-testing-2/>
- David R. MacIver, “What is Property Based Testing?”, Hypothesis। <https://hypothesis.works/articles/what-is-property-based-testing/>
- fast-check दस्तावेज़ीकरण। <https://fast-check.dev/>
- Hypothesis दस्तावेज़ीकरण। <https://hypothesis.readthedocs.io/>
- Wikipedia, “QuickCheck”। <https://en.wikipedia.org/wiki/QuickCheck>
