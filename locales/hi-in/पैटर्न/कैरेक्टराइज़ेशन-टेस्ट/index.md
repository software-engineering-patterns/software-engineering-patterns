---
title: कैरेक्टराइज़ेशन टेस्ट
slug: कैरेक्टराइज़ेशन-टेस्ट
category: testing
kind: pattern
summary: एक test जो दर्ज करता है कि मौजूदा कोड आज वास्तव में क्या करता है, सही हो या ग़लत, ताकि आप कोड बदल सकें और कोई भी ऐसा व्यवहार नोटिस कर सकें जिसे आप बदलना नहीं चाहते थे।
aliases:
  - कैरेक्टराइज़ेशन टेस्ट
  - चरित्रांकन परीक्षण
  - गोल्डन मास्टर टेस्ट
  - पिनिंग टेस्ट
  - Characterization Test
  - Golden Master Test
  - Pinning Test
tags:
  - legacy-code
  - regression-testing
  - refactoring
  - unit-testing
related:
  - सीम
  - अप्रूवल-टेस्टिंग
  - स्प्राउट-मेथड
  - रैप-मेथड
  - पैरामीटराइज़्ड-टेस्ट
  - प्रॉपर्टी-आधारित-टेस्टिंग
  - म्यूटेशन-टेस्टिंग
  - फ़ंक्शन-निकालें
---
# कैरेक्टराइज़ेशन टेस्ट

## सारांश

एक characterization test कोड के एक टुकड़े के वास्तविक व्यवहार का वर्णन करता है, उस व्यवहार का नहीं जो किसी के विचार में इसका होना चाहिए। आप कोड चलाते हैं, देखते हैं कि यह क्या लौटाता है, और उस अवलोकन को एक assertion के रूप में लिखते हैं। ऐसे tests का एक suite legacy कोड refactor करने के लिए एक सुरक्षा जाल बनाता है: अगर एक बदलाव के बाद कोई test विफल होता है, तो आपने व्यवहार बदला, और आप तय कर सकते हैं कि क्या आप यह चाहते थे। Michael Feathers ने *Working Effectively with Legacy Code* में इस तकनीक का नाम रखा।

## अन्य नाम

गोल्डन मास्टर टेस्ट (Golden Master Test), जब दर्ज output एक बड़ा artifact हो जैसे एक रिपोर्ट या एक पूरा rendered पृष्ठ। पिनिंग टेस्ट (Pinning Test), क्योंकि tests काम करते समय व्यवहार को जगह पर पिन करते हैं।

## उद्देश्य

अपरीक्षित कोड के वर्तमान व्यवहार को जल्दी और सटीक रूप से पकड़ें, ताकि refactoring और बदलावों को इसके विरुद्ध जाँचा जा सके, पहले यह जाने बिना कि कोड को क्या करना चाहिए।

## समस्या

आपसे एक invoicing सिस्टम में late-fee गणना refactor करने को कहा गया है। फ़ंक्शन नेस्टेड conditionals की 90 पंक्तियाँ है जिसे एक दशक में patch किया गया है: grace periods, caps, nonprofit ग्राहकों के लिए एक विशेष मामला, एक rounding नियम जिसे जोड़ना किसी को याद नहीं। कोई विनिर्देश नहीं। मूल आवश्यकताएँ लिखने वाला product manager वर्षों पहले चला गया। ग्राहकों को हर दिन इस कोड से bill किया जाता है, इसलिए यह अभी जो भी करता है, व्यवहार में, वही अनुबंध है।

यहाँ पारंपरिक unit tests लिखना कठिन है, क्योंकि एक पारंपरिक test assert करता है कि कोड को क्या करना चाहिए, और कोई नहीं जानता। अगर आप `expect(lateFee(...)).toBe(1500)` लिखते हैं क्योंकि 15 dollars “सही लगता है”, और कोड 1450 लौटाता है, तो कौन सा bug है? refactoring से पहले हर शाखा के लिए उस प्रश्न का उत्तर देने की कोशिश में सप्ताह लगेंगे, और उत्तर अक्सर उस व्यावसायिक इतिहास पर निर्भर करता है जिसे आप पुनः प्राप्त नहीं कर सकते।

आपको वास्तव में जो चाहिए वह संकीर्ण है: यह जानने का एक तरीक़ा कि आपकी refactoring के बाद फ़ंक्शन अभी भी ठीक वैसा ही व्यवहार करता है जैसा अभी करता है।

## संदर्भ और प्रभावी कारक

- **वर्तमान व्यवहार वास्तविक विनिर्देश है।** उपयोगकर्ता, downstream सिस्टम, और रिपोर्टें इस पर निर्भर हैं कि कोड क्या करता है, इसकी विचित्रताओं सहित।
- **इच्छित व्यवहार अज्ञात या विवादित है।** दस्तावेज़ अनुपस्थित, पुराने, या कोड के विरोधी हैं।
- **refactoring को तेज़ प्रतिक्रिया चाहिए।** आप हर छोटे कदम के बाद एक suite चलाना और तुरंत जानना चाहते हैं कि कुछ हिला या नहीं।
- **bugs सामने आएँगे।** व्यवहार की खोज विचित्रताएँ उजागर करती है, और हर एक आपको उसे तुरंत ठीक करने के लिए लुभाती है।
- **कवरेज की सीमाएँ हैं।** आप केवल उन इनपुट का चरित्रांकन कर सकते हैं जिनके बारे में आप सोचते हैं; अपरीक्षित शाखाएँ असुरक्षित रहती हैं।
- **tests अपने उद्देश्य से अधिक जीते हैं।** आकस्मिक व्यवहार encode करने वाले assertions बाद में वैध बदलावों को रोक सकते हैं।

## समाधान

कोड को ही oracle के रूप में उपयोग करें। Feathers एक सरल loop का वर्णन करते हैं:

1. कोड को एक test harness में लाएँ, एक [सीम](../सीम/) का उपयोग करते हुए अगर इसकी निर्भरताएँ रास्ते में हैं।
2. एक ऐसा assertion लिखें जिसके बारे में आप जानते हैं कि यह विफल होगा, उदाहरण के लिए `expect(result).toBe(0)`।
3. test चलाएँ। विफलता संदेश आपको वास्तविक मान बताता है।
4. assertion को वास्तविक मान की अपेक्षा करने के लिए बदलें। test अब पास होता है और वर्तमान व्यवहार का वर्णन करता है।
5. हर उस शाखा का अभ्यास करने के लिए चुने इनपुट के साथ दोहराएँ जिसे आप छूने की योजना बनाते हैं।

फिर छोटे कदमों में refactor करें, हर एक के बाद characterization tests चलाते हुए। किसी भी विफलता का मतलब है व्यवहार बदला।

इनपुट चुनना वह जगह है जहाँ कौशल है। कोड पढ़ें और सीमाओं (जिस दिन grace period समाप्त होता है, वह राशि जहाँ cap लागू होता है), विशेष मामलों (nonprofit ग्राहक, शून्य शेष), और हर शर्त के ठीक दोनों ओर के मानों पर निशाना लगाएँ। कवरेज उपकरण मदद करते हैं: अगर जिस शाखा को आप बदलने की योजना बनाते हैं वह किसी test द्वारा execute नहीं होती, तो एक इनपुट जोड़ें जो उस तक पहुँचे। [Mutation testing](https://en.wikipedia.org/wiki/Mutation_testing) यह जाँचकर आगे जाती है कि आपके tests वास्तव में उस शाखा में एक बदलाव नोटिस करेंगे।

जब एक test ऐसा व्यवहार प्रकट करता है जो ग़लत दिखता है, तो इसे उसी कदम में ठीक न करें। इसे जैसा है वैसा दर्ज करें, test को ऐसा नाम दें कि विचित्रता दिखे, और इसे उसके साथ उठाएँ जो व्यावसायिक नियम का स्वामी है। refactoring और व्यवहार बदलाव अलग गतिविधियाँ हैं; उन्हें मिलाना वह सुरक्षा नष्ट करता है जो tests देते हैं।

प्रतिभागी हैं:

- **चरित्रांकन के तहत कोड**: legacy फ़ंक्शन या module।
- **Characterization tests**: चुने इनपुट के लिए देखे outputs दर्ज करने वाले assertions।
- **Harness**: एक test में कोड चलाने के लिए आवश्यक न्यूनतम setup (और seams)।
- **Refactoring या बदलाव**: वह काम जिसकी tests रक्षा करते हैं।

## संरचना

```mermaid
flowchart LR
    Pick["Pick an input near a branch"] --> Assert["Write a failing assertion"]
    Assert --> Run["Run: read the actual value"]
    Run --> Record["Record actual value as expected"]
    Record --> More{"Branches you will touch still uncovered?"}
    More -->|yes| Pick
    More -->|no| Refactor["Refactor in small steps, rerunning tests"]
    Refactor --> Check{"Any test fails?"}
    Check -->|yes| Decide["Intended change? Update test. Accident? Revert."]
    Check -->|no| Refactor
```

loop के दो चरण हैं। पहले में, आप व्यवहार सीखते और दर्ज करते हैं। दूसरे में, आप कोड बदलते हैं और रिकॉर्ड को एक alarm के रूप में उपयोग करते हैं। दूसरे चरण में एक विफल test एक प्रश्न है, निर्णय नहीं: क्या आप इसे बदलना चाहते थे?

## उदाहरण

legacy फ़ंक्शन, जैसा पाया गया। इसके नियम पढ़ने से स्पष्ट नहीं।

```typescript
// late-fee.ts (legacy)
export interface Invoice {
  amountDueCents: number;
  daysOverdue: number;
  customerType: "business" | "consumer" | "nonprofit";
  priorLateInvoices: number;
}

export function lateFeeCents(inv: Invoice): number {
  if (inv.daysOverdue <= 10) return 0;
  let fee = inv.amountDueCents * 0.015;
  if (inv.daysOverdue > 30) fee = fee * 2;
  if (inv.priorLateInvoices >= 3) fee += 2500;
  if (inv.customerType === "nonprofit") {
    if (inv.daysOverdue < 60) return 0;
    fee = fee / 2;
  }
  if (fee > 20000) fee = 20000;
  if (inv.customerType === "consumer" && fee < 500) fee = 500;
  return Math.round(fee);
}
```

आप हर मामले के लिए शून्य की एक placeholder अपेक्षा से शुरू करते हैं, suite चलाते हैं, और विफलताएँ पढ़ते हैं। Vitest रिपोर्ट करता है, उदाहरण के लिए, `expected 1500 to be +0`, इसलिए आप 1500 paste करते हैं। कुछ दौरों के बाद table फ़ंक्शन के वास्तविक व्यवहार का वर्णन करती है, सीमाओं सहित।

```typescript
// late-fee.characterization.test.ts
import { describe, it, expect } from "vitest";
import { lateFeeCents, type Invoice } from "./late-fee.js";

const base: Invoice = { amountDueCents: 100_000, daysOverdue: 15, customerType: "business", priorLateInvoices: 0 };

describe("lateFeeCents (characterization: records current behavior, not intended behavior)", () => {
  it.each<[string, Partial<Invoice>, number]>([
    ["no fee within 10-day grace period", { daysOverdue: 10 }, 0],
    ["1.5% from day 11", { daysOverdue: 11 }, 1_500],
    ["still single rate at exactly 30 days", { daysOverdue: 30 }, 1_500],
    ["double rate from day 31", { daysOverdue: 31 }, 3_000],
    ["flat 25.00 surcharge for repeat offenders", { priorLateInvoices: 3 }, 4_000],
    ["cap at 200.00", { amountDueCents: 2_000_000, daysOverdue: 45 }, 20_000],
    ["consumer minimum of 5.00", { customerType: "consumer", amountDueCents: 10_000 }, 500],
    ["nonprofit pays nothing before day 60", { customerType: "nonprofit", daysOverdue: 59 }, 0],
    ["nonprofit pays half the doubled rate from day 60", { customerType: "nonprofit", daysOverdue: 60 }, 1_500],
    // Oddity: the surcharge is halved for nonprofits too. Raised with billing; kept as-is for now.
    ["nonprofit repeat surcharge is halved", { customerType: "nonprofit", daysOverdue: 60, priorLateInvoices: 3 }, 2_750],
    // Oddity: the fee is computed in fractional cents and rounded only at the end.
    ["fractional cents are rounded at the end", { amountDueCents: 1_033, daysOverdue: 11 }, 15],
  ])("%s", (_label, overrides, expected) => {
    expect(lateFeeCents({ ...base, ...overrides })).toBe(expected);
  });
});
```

suite अब ग्यारह व्यवहारों को पिन करता है, उनमें से दो संदिग्ध के रूप में चिह्नित। इसके हरे होने के साथ आप फ़ंक्शन को पुनर्संरचित कर सकते हैं, शायद छोटे नियमों की एक pipeline में, आश्वस्त कि output में कोई भी बदलाव एक test को विफल करेगा। ध्यान दें कि tests क्या दावा नहीं करते: वे इस बारे में कुछ नहीं कहते कि एक nonprofit surcharge को आधा किया जाना चाहिए या नहीं। वह बातचीत अलग से होती है, और अगर billing नियम बदलने का निर्णय लेता है, तो आप उस एक test को अद्यतन करते हैं जो इसे दर्ज करता है, एक commit में जो ऐसा कहता है।

labels मायने रखते हैं। file नाम और describe block में “characterization” अगले developer को बताता है कि ये अपेक्षाएँ अवलोकन हैं, इसलिए एक विफल test का मतलब है “व्यवहार बदला”, ज़रूरी नहीं कि “आपने एक आवश्यकता तोड़ी”।

## कब उपयोग करें

- आपको ऐसा कोड refactor या बदलना है जिसके कोई tests नहीं, और कोई आपको ठीक-ठीक नहीं बता सकता कि इसे क्या करना चाहिए।
- कोड के वर्तमान output पर उपयोगकर्ता या दूसरे सिस्टम निर्भर हैं, इसलिए इसे संरक्षित करना सुरक्षित डिफ़ॉल्ट है।
- आप एक अपरिचित module समझना चाहते हैं; characterization tests लिखना इसे सीखने का एक प्रभावी तरीक़ा है।
- आप एक कार्यान्वयन बदलने वाले हैं (एक पुनर्लेखन, एक library swap, एक port) और जाँचना है कि नया पुराने से मेल खाता है।
- एक [स्प्राउट मेथड](../स्प्राउट-मेथड/) या [रैप मेथड](../रैप-मेथड/) बदलाव से पहले, जब आप host को भी व्यवस्थित करना चाहते हैं।

## कब उपयोग न करें

- नए कोड के लिए। ऐसे tests लिखें जो इच्छित व्यवहार व्यक्त करें, आदर्श रूप से पहले, जैसे [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) में।
- जब आवश्यकताएँ ज्ञात हैं और कोड ग़लत होना ज्ञात है। सही व्यवहार के लिए tests लिखें और कोड ठीक करें।
- विनिर्देश tests के स्थायी प्रतिस्थापन के रूप में। एक बार आप module समझ लें, तो महत्वपूर्ण characterization tests को ऐसे tests के रूप में फिर से लिखें जो इरादा बताते हैं, और उन्हें हटाएँ जो आकस्मिक विवरण पिन करते हैं।
- जब output विशाल और पाठ्य हो (रिपोर्टें, दस्तावेज़, API प्रतिक्रियाएँ)। [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/) tooling उन्हें हाथ से लिखे assertions से अधिक प्रभावी ढंग से दर्ज और diff करता है।
- जब इनपुट क्षेत्र विशाल हो और आप विशिष्ट उदाहरणों के बजाय सामान्य नियमों की परवाह करते हों। [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) अधिक खोज सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लिखने में तेज़: कोड अपेक्षित मान देता है | bugs को अपेक्षित व्यवहार के रूप में encode करता है |
| किसी विनिर्देश या domain विशेषज्ञ की ज़रूरत नहीं | केवल आपके चुने इनपुट की रक्षा करता है; अनखोजी शाखाएँ असुरक्षित हैं |
| refactoring को सुरक्षित और क्रमिक बनाता है | आकस्मिक विवरण (स्वरूपण, क्रम) पिन कर सकता है और वैध बदलावों को शोरपूर्ण बना सकता है |
| आपको सिखाता है कि कोड वास्तव में कैसे व्यवहार करता है | बाद में आवश्यकताओं के रूप में भ्रमित करना आसान जब तक स्पष्ट रूप से label न हो |
| व्यवसाय के साथ उठाने योग्य विचित्रताएँ उजागर करता है | एक test harness चाहिए, जिसे स्वयं seams चाहिए हो सकते हैं |

केंद्रीय तनाव व्यवहार संरक्षित करने और इसका समर्थन करने के बीच है। characterization tests जान-बूझकर तटस्थ हैं: वे कहते हैं “यह होता है”, कभी नहीं “यह सही है”। वह तटस्थता उन्हें refactoring के लिए सुरक्षित बनाती है, और यह उनका मुख्य ख़तरा भी है, क्योंकि एक भविष्य का पाठक दर्ज bugs को नियमों के रूप में मान सकता है। label को दृश्यमान रखें, विचित्रताओं को मिलते ही लिखें, और कोड समझ में आने पर महत्वपूर्ण tests को इरादा-प्रकट करने वालों में बदलने की योजना बनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जान-बूझकर एक विफल assertion से शुरू करें।** यह अनुमान लगाने के प्रलोभन से बचाता है, और विफलता संदेश आपको सटीक मान देता है, floating-point आश्चर्यों सहित।
- **एक table उपयोग करें।** [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/) syntax (`it.each`) दर्जनों मामलों को पठनीय रखता है और अंतराल पहचानना आसान बनाता है।
- **उस कोड पर निशाना लगाएँ जिसे आप बदलेंगे।** आपको पूरे module का चरित्रांकन करने की ज़रूरत नहीं, केवल उन पथों का जिन्हें आपका बदलाव छूता है। Feathers इसे targeted testing कहते हैं।
- **अनियतता को नियंत्रित करें।** assert करने से पहले clock स्थिर करें, यादृच्छिक संख्याओं को seed करें, और अक्रमित संग्रहों को क्रमबद्ध करें, वरना tests टिमटिमाएँगे।
- **बड़े outputs के लिए, एक संग्रहीत master से तुलना करें।** एक पूरी रिपोर्ट दर्ज करना और इसे diff करना “golden master” रूपांतर है; approval-testing उपकरण इसे स्वचालित करते हैं।
- **जाँचें कि tests विफल हो सकते हैं।** अस्थायी रूप से एक शाखा तोड़ें, या एक mutation testing उपकरण चलाएँ, यह पुष्टि करने के लिए कि suite नोटिस करता है।
- **refactoring से पहले tests commit करें।** एक अलग commit समीक्षा में स्पष्ट बनाता है कि कौन से बदलाव अवलोकन थे और कौन से संपादन।

## ज्ञात उपयोग

- फ़ेदर्स की पुस्तक ने characterization testing को legacy कोड के लिए एक मानक तकनीक बनाया; Wikipedia का “Characterization test” लेख उनकी परिभाषा का अनुसरण करता है।
- गिल्डेड रोज़ refactoring kata को आमतौर पर पहले characterization या approval tests लिखकर, फिर refactor करके संबोधित किया जाता है।
- टेक्स्टटेस्ट, एक open source उपकरण, एक प्रोग्राम के पाठ output और logs की पहले स्वीकृत संस्करणों से तुलना के इर्द-गिर्द बना है, एक स्वचालित golden-master दृष्टिकोण।

## संबंधित पैटर्न

- [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/): tooling जो outputs को स्वीकृत files के रूप में दर्ज करता है और diffs दिखाता है, बड़े outputs के लिए चरित्रांकन का एक यंत्रीकृत रूप।
- [सीम](../सीम/): चरित्रांकन से पहले legacy कोड को एक harness में लाने के लिए चाहिए।
- [स्प्राउट मेथड](../स्प्राउट-मेथड/) और [रैप मेथड](../रैप-मेथड/): चरित्रांकन के बिना व्यवहार जोड़ते हैं; जब आप host को भी refactor करें तो उन्हें इसके साथ मिलाएँ।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): चरित्रांकित मामलों की एक table के लिए सामान्य आकार।
- [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/): विशिष्ट outputs दर्ज करने के बजाय उत्पन्न इनपुट के पार सामान्य नियम जाँचता है; पुराने और नए कार्यान्वयनों की तुलना स्वयं एक गुण है।
- [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/): मापता है कि क्या आपके characterization tests एक बदलाव पकड़ेंगे।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): tests लगने के बाद एक सामान्य पहली refactoring।

## संदर्भ और आगे पढ़ने के लिए

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अध्याय 13, “I Need to Make a Change, but I Don't Know What Tests to Write”। <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Wikipedia, “Characterization test”। <https://en.wikipedia.org/wiki/Characterization_test>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Self Testing Code”, martinfowler.com। <https://martinfowler.com/bliki/SelfTestingCode.html>
- Emily Bache, Gilded Rose Refactoring Kata। <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest। <https://texttest.org/>
- Wikipedia, “Regression testing”। <https://en.wikipedia.org/wiki/Regression_testing>
