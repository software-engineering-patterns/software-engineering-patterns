---
title: डेड कोड हटाएँ
slug: डेड-कोड-हटाएँ
category: refactorings
kind: refactoring
summary: वह कोड हटाएँ जो कभी नहीं चल सकता या जिसके परिणामों का कभी उपयोग नहीं होता, और इसे याद रखने के लिए version control पर भरोसा करें।
aliases:
  - मृत कोड हटाएँ
  - डेड कोड हटाएँ
  - Remove Dead Code
  - Delete Dead Code
tags:
  - refactoring
  - dead-code
  - maintainability
  - tooling
related:
  - डेड-कोड
  - अनुमानित-सामान्यता
  - लावा-फ़्लो
  - फ़ीचर-टॉगल
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - बोट-एंकर
  - टिप्पणियाँ
  - फ़्लैग-आर्गुमेंट-हटाएँ
---
# डेड कोड हटाएँ

## सारांश

Remove Dead Code उन functions, classes, branches, parameters, exports, और commented-out blocks को हटाता है जो कभी execute नहीं होते या जिनके परिणामों का कभी उपयोग नहीं होता। यह वर्णन करने के लिए सबसे सरल [refactoring](https://en.wikipedia.org/wiki/Code_refactoring) है और आत्मविश्वास के साथ करने के लिए सबसे कठिन में से एक, क्योंकि यह साबित करना कि कोड मृत है इसे हटाने से अधिक सावधानी लेता है। Martin Fowler *Refactoring* के दूसरे संस्करण में इसे एक छोटी प्रविष्टि देते हैं एक स्पष्ट संदेश के साथ: अगर कोड का उपयोग नहीं होता, तो इसे हटा दें, क्योंकि version control एक प्रति रखता है अगर आपको कभी इसकी वापस ज़रूरत हो।

## प्रेरणा

मृत कोड हर उस दिन पैसा खर्च करता है जब यह रहता है। पाठकों को इसे अनदेखा करने से पहले यह पता लगाना पड़ता है कि क्या यह मायने रखता है। खोज परिणाम उन callers और परिभाषाओं से भर जाते हैं जो कहीं नहीं ले जाते। refactorings और upgrades को इसे compile होता रखना पड़ता है। परीक्षण अभी भी इसे कवर कर सकते हैं, इसलिए suite लंबा चलता है और कोई ऐसे व्यवहार के परीक्षण ठीक करता रहता है जिस तक कोई ग्राहक नहीं पहुँच सकता। security scanners उन निर्भरताओं में कमज़ोरियाँ चिह्नित करते हैं जिनका केवल मृत कोड उपयोग करता है। और कभी-कभी मृत कोड दुर्घटनावश जीवित हो जाता है, जो उनमें से किसी से भी कहीं बदतर है।

उस अंतिम जोखिम का सबसे प्रसिद्ध उदाहरण अगस्त 2012 की Knight Capital घटना है। Power Peg नामक पुराना trading तर्क वर्षों से अप्रयुक्त था लेकिन अभी भी deployed था। एक नए release ने उस flag का पुन: उपयोग किया जो कभी इसे सक्रिय करता था, और आठ servers में से एक को नया कोड नहीं मिला। जब flag चालू किया गया, तो उस server ने सुप्त तर्क चलाया, और फ़र्म ने लगभग 45 मिनट में 400 मिलियन US डॉलर से अधिक खो दिए। वर्षों पहले पुराना कोड हटाने से पुन: उपयोग किया गया flag हानिरहित होता।

लोग समझने योग्य कारणों से मृत कोड रखते हैं: “हमें इसकी फिर से ज़रूरत हो सकती है”, “मुझे यक़ीन नहीं है कि यह वास्तव में अप्रयुक्त है”, “यह प्रलेखित करता है कि हम इसे पहले कैसे करते थे”। पहले और तीसरे का Fowler का उत्तर version control है। Git आपके द्वारा हटाई गई हर पंक्ति याद रखता है, उस commit के साथ जिसने इसे हटाया और इसके संदेश में कारण के साथ। अगर आप इसे फिर से खोजने के बारे में चिंतित हैं, तो commit संदेश में हटाए गए function का नाम उल्लेख करें ताकि log की एक खोज इसे पाए। commented-out कोड सबसे स्पष्ट मामला है: यह नहीं चल सकता, यह अपने परिवेश के साथ refactor नहीं होता, और यह जल्दी से कुछ ऐसा बन जाता है जो uncomment करने पर compile नहीं होगा। इसे हटा दें।

दूसरा कारण, अनिश्चितता, इस refactoring का वास्तविक काम है। नीचे की अधिकांश प्रक्रिया वहीं जाती है।

यह प्रविष्टि हटाने के कार्य के बारे में है। [डेड कोड](../डेड-कोड/) प्रविष्टि smell का वर्णन करती है: इसे कैसे पहचानें और यह क्यों जमा होता है। बड़े पैमाने पर, वही समस्या [लावा फ़्लो](../लावा-फ़्लो/) anti-pattern के रूप में दिखती है, जहाँ कोई कठोर, अप्रलेखित कोड हटाने की हिम्मत नहीं करता, और एक [बोट एंकर](../बोट-एंकर/) के रूप में, बिना उपयोग के रखा गया एक component। एक ऐसे भविष्य के लिए लिखा गया कोड जो कभी नहीं आया [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है; इसे हटाना अक्सर वही operation है।

## प्रक्रिया

1. **tools के साथ उम्मीदवार खोजें।** compiler और linters को पहला pass करने दें। TypeScript में, `tsconfig.json` में `noUnusedLocals` और `noUnusedParameters` सक्षम करें, और `allowUnreachableCode` को unset या `false` छोड़ें ताकि अप्राप्य कथन रिपोर्ट हों। ESLint के `no-unused-vars` और `no-unreachable` नियम समान आधार कवर करते हैं। पूरे project में अप्रयुक्त exports, files, और package निर्भरताओं को Knip जैसे एक project-व्यापी tool की ज़रूरत है। test coverage reports उस कोड की ओर इशारा करती हैं जिस तक आपके परीक्षण कभी नहीं पहुँचते, जो एक संकेत है, प्रमाण नहीं।
2. **जाँचें कि क्या कोड को उस कोड के बाहर से संदर्भित किया जा सकता है जिसे आप देख सकते हैं।** एक प्रकाशित library में exported functions, public HTTP endpoints, message handlers, scheduled jobs, deployment configuration में नामित serverless entry points, और string द्वारा देखी जाने वाली कोई भी चीज़ (dependency injection tokens, `handlers[eventType]`, template नाम, reflection) के ऐसे callers हो सकते हैं जिन्हें कोई static खोज नहीं पाएगी। source के साथ-साथ configuration, infrastructure कोड, और अन्य repositories भी खोजें।
3. **जब static प्रमाण पर्याप्त नहीं है, तो runtime प्रमाण इकट्ठा करें।** संदिग्ध मृत path में एक log पंक्ति या एक metric जोड़ें और इसे deploy करें। अगर उस अवधि के बाद कुछ भी इसे नहीं छूता जो आपके business चक्रों (महीने के अंत के jobs, वार्षिक reports, दुर्लभ ग्राहक प्रकार) को कवर करती है, तो आपके पास अच्छा प्रमाण है। इस तकनीक को कभी-कभी एक tombstone कहा जाता है।
4. **कोड हटाएँ।** पूरी चीज़ हटाएँ, इसके परीक्षण, इसकी configuration प्रविष्टियाँ, इसका feature flag, और कोई भी निर्भरताएँ जिनका केवल इसने उपयोग किया, सहित। इसे comment out न करें।
5. **परीक्षण और build चलाएँ।** compiler अब कुछ भी रिपोर्ट करेगा जो अभी भी हटाए गए कोड का संदर्भ देता था। हर report या तो एक जीवित caller है जिसे आपने छोड़ा (रुकें और पुनर्विचार करें) या हटाने के लिए और मृत कोड (जारी रखें)।
6. **एक संदेश के साथ commit करें जो नाम देता है कि क्या हटाया गया और आप क्यों मानते हैं कि यह मृत था।** यह इसे इतिहास में खोजने योग्य बनाता है और अगले व्यक्ति को आपका तर्क देता है।
7. **दोहराएँ।** एक मृत function हटाना अक्सर इसके private helpers को भी मृत बनाता है। compiler आपको दिखाएगा; तब तक जारी रखें जब तक चेतावनियाँ बंद न हों।

एक प्रकाशित library या एक public API के लिए, हटाना एक breaking बदलाव है भले ही आप मानते हों कि कोई कोड को call नहीं करता। पहले इसे deprecated चिह्नित करें, TypeScript में `@deprecated` JSDoc tag के साथ ताकि editors इसे काटा हुआ दिखाएँ, हटाने की घोषणा करें, और [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) के अनुसार अगले major संस्करण में इसे हटाएँ।

## उदाहरण

एक payments module कुछ migrations से गुज़रा है। यहाँ प्रासंगिक भाग है:

```typescript
import { legacyGatewayClient } from "./legacy-gateway";
import { gatewayClient, type ChargeResult } from "./gateway";
import { flags } from "./flags";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest, retries = 0): Promise<ChargeResult> {
  if (flags.isEnabled("use-new-gateway")) {
    return gatewayClient.charge(request);
  }
  // Old path, kept until the migration is complete.
  return legacyGatewayClient.charge({
    customer: request.customerId,
    amount: request.amountCents / 100,
    currency: request.currency,
  });
}

export function formatAmountForLegacy(cents: number): string {
  return (cents / 100).toFixed(2);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
    console.warn("ignored non-positive refund", chargeId);
  }
  // const fee = Math.round(amountCents * 0.029) + 30;
  // await legacyGatewayClient.refundFee(chargeId, fee);
  await gatewayClient.refund(chargeId, amountCents);
}
```

यहाँ पाँच प्रकार के मृत कोड हैं:

- `throw` के बाद `console.warn` अप्राप्य है। TypeScript इसे diagnostic 7027, “Unreachable code detected”, के साथ चिह्नित करता है, जो `allowUnreachableCode` के `false` होने पर एक compile error बन जाता है।
- commented-out fee गणना बिल्कुल नहीं चल सकती।
- `retries` parameter कभी नहीं पढ़ा जाता। `noUnusedParameters` इसे रिपोर्ट करता है।
- `formatAmountForLegacy` exported है, इसलिए compiler शिकायत नहीं करता। एक project-व्यापी खोज कोई importers नहीं पाती, और Knip इसे एक अप्रयुक्त export के रूप में रिपोर्ट करता है।
- `charge` में legacy branch केवल व्यवहार में मृत है: `use-new-gateway` flag दो महीनों से 100 प्रतिशत traffic के लिए सक्षम है। कोई tool आपको यह नहीं बता सकता। आपका [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) सिस्टम बता सकता है: हर environment में flag की state जाँचें, फिर पुष्टि करने के लिए flag के evaluation metrics जाँचें कि off branch नहीं लिया गया।

exported function और legacy path को हटाने से पहले, उन callers की जाँच करें जिन्हें एक खोज छोड़ देगी। क्या `charge` को monorepo में किसी अन्य package से एक `retries` argument के साथ call किया जाता है? क्या कोई script या notebook `formatAmountForLegacy` import करता है? यहाँ उत्तर नहीं है, इसलिए छोटे commits में सब कुछ हटाएँ, हर एक के बाद परीक्षण चलाते हुए:

```typescript
import { gatewayClient, type ChargeResult } from "./gateway";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest): Promise<ChargeResult> {
  return gatewayClient.charge(request);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
  }
  await gatewayClient.refund(chargeId, amountCents);
}

// Usage
const result = await charge({
  customerId: "cus_4821",
  amountCents: 12_500,
  currency: "USD",
  idempotencyKey: "order-7731-charge",
});
```

अनुवर्ती काम संपादन जितना ही मायने रखता है। `./legacy-gateway` module के अब कोई importers नहीं हैं, इसलिए इसे और इसके परीक्षणों को हटाएँ। इसकी HTTP client निर्भरता अब `package.json` में अप्रयुक्त है, इसलिए उसे भी हटाएँ। flag सर्विस से `use-new-gateway` flag हटाएँ ताकि इसका दुर्घटनावश पुन: उपयोग न हो सके, जो ठीक Knight Capital हानि के पीछे की ग़लती है। commit संदेश कुछ ऐसा पढ़ता है “Remove legacy payment gateway path; use-new-gateway has been on in all environments since March and the off branch shows zero evaluations.”

अब `charge` एक function है जो केवल प्रत्यायोजित करता है। इसे रखना है या नहीं यह एक अलग निर्णय है: यह बाक़ी codebase को payments के लिए एक स्थिर entry point देता है, जो रखने लायक है। इसे inline करना एक अलग उद्देश्य के साथ एक अलग refactoring होगी।

## कब उपयोग करें

- **जब कंपाइलर या लिंटर अप्रयुक्त लोकल्स, पैरामीटर्स, इम्पोर्ट्स, या अप्राप्य कोड रिपोर्ट करता है।** इन्हें हटाना लगभग मुफ़्त है और टूल्स पहले ही साबित कर चुके हैं कि वे मृत हैं।
- **जब आप कमेंटेड-आउट कोड पाते हैं।** इसे हटा दें। वर्शन कंट्रोल संग्रह है।
- **जब एक फ़ीचर फ़्लैग हर जगह भरोसा करने के लिए पर्याप्त समय से पूरी तरह चालू (या बंद) है।** मृत शाखा और फ़्लैग को एक साथ हटाएँ, फ़्लैग के नियोजित जीवनचक्र के भाग के रूप में।
- **जब एक माइग्रेशन पूरा हो गया है।** पुराना कार्यान्वयन, इसका एडेप्टर, इसके परीक्षण, और इसकी निर्भरताएँ सभी चले जाते हैं एक बार नया पथ सारे ट्रैफ़िक की सेवा कर चुका हो।
- **जब आप कोड को रीफ़ैक्टर या अपग्रेड करने वाले हैं और इसका भाग अप्रयुक्त है।** पहले हटाने का मतलब है बदलने के लिए कम कोड।
- **जब एक अप्रयुक्त निर्भरता सुरक्षा या अपग्रेड लागत रखती है।** इसे इम्पोर्ट करने वाले मृत कोड को हटाना निर्भरता और इसकी कमज़ोरी रिपोर्टों को हटाता है।

## कब उपयोग न करें

- **जब आपके पास runtime पर नाम से पहुँचने योग्य कोड के लिए केवल static प्रमाण है।** string द्वारा पंजीकृत handlers, reflection, plugin सिस्टम, framework परंपराएँ (`pages/` या `routes/` में एक file), और configuration-संचालित entry points एक खोज को मृत दिखते हैं लेकिन नहीं हैं। पहले runtime प्रमाण इकट्ठा करें।
- **जब कोड एक प्रकाशित API का भाग है।** बाहरी callers जिन्हें आप नहीं देख सकते इस पर निर्भर हो सकते हैं। सीधे हटाने के बजाय deprecate करें, घोषणा करें, और एक major संस्करण में हटाएँ।
- **जब कोड आज अप्रयुक्त है लेकिन उस काम के अगले छोटे कदम में उपयोग के लिए निर्धारित है जिसे आप सक्रिय रूप से कर रहे हैं।** आज सुबह उस endpoint के लिए लिखा गया function जिसे आप आज दोपहर जोड़ेंगे प्रगति में काम है, मृत कोड नहीं। यह अपवाद संकीर्ण है: “हमें किसी दिन इसकी ज़रूरत हो सकती है” योग्य नहीं है, और [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) लागू होता है।
- **जब path दुर्लभ लेकिन वास्तविक घटनाओं को संभालता है।** disaster recovery प्रक्रियाएँ, लीप-वर्ष तर्क, वर्ष-अंत batch jobs, और उन विफलताओं के लिए error handlers जिन्हें आपने हाल में नहीं देखा, telemetry के एक महीने में शून्य hits दिखा सकते हैं और फिर भी आवश्यक हो सकते हैं। अवलोकन अवधि को business चक्र से मिलाएँ, और उन लोगों से पूछें जो प्रक्रिया के स्वामी हैं।
- **जब “मृत” कोड एक kill switch के पीछे एक सुरक्षा fallback है।** जानबूझकर रखा गया एक पुराना path जिस पर operations एक घटना के दौरान वापस स्विच कर सकता है design द्वारा जीवित है। इसे ऐसे ही प्रलेखित करें, और इसका परीक्षण करें, अन्यथा जब आपको इसकी ज़रूरत होगी तो यह एक अलग अर्थ में मृत होगा।
- **जब नियमन विशिष्ट व्यवहार बनाए रखने की आवश्यकता करता है।** कुछ वित्तीय, चिकित्सा, और कानूनी सिस्टमों को पुरानी गणनाओं को पुन: उत्पन्न करने की क्षमता रखनी चाहिए। version इतिहास पर निर्भर रहने के बजाय उस कोड को स्पष्ट रूप से labeled रखें।

## संबंधित पैटर्न

- [डेड कोड](../डेड-कोड/): वह code smell जिसे यह refactoring हटाती है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): एक ऐसे भविष्य के लिए बनाए गए अप्रयुक्त hooks और abstractions जो नहीं आया; उन्हें हटाना वही operation है।
- [लावा फ़्लो](../लावा-फ़्लो/): वह anti-pattern जहाँ मृत और अर्ध-मृत कोड कठोर हो जाता है क्योंकि कोई इसे हटाने की हिम्मत नहीं करता।
- [बोट एंकर](../बोट-एंकर/): बिना वर्तमान उपयोग के रखा गया एक component या library।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): हर toggle एक branch बनाता है जो toggle के तय होने पर मृत हो जाती है; इसके हटाने की योजना बनाएँ।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): वह सिद्धांत जो काल्पनिक भविष्य के उपयोग के लिए कोड रखने के विरुद्ध तर्क देता है।
- [टिप्पणियाँ](../टिप्पणियाँ/): commented-out कोड मृत कोड का सबसे सामान्य रूप है जिसे tools अनदेखा करते हैं।
- [फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/): एक boolean parameter का एक मान कभी पास न होने के बाद, इसकी branch मृत है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 8, “Moving Features”, में Remove Dead Code शामिल है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Remove Dead Code”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/removeDeadCode.html>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। मृत कोड को एक smell मानता है और इसे हटाने के अभ्यास देता है।
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023। “Dead Code” उन छोटी tidyings में से एक है जिसे यह एक व्यवहार बदलाव से पहले करने की सिफ़ारिश करती है।
- TypeScript दस्तावेज़ीकरण, `noUnusedLocals`, `noUnusedParameters`, और `allowUnreachableCode` के लिए TSConfig संदर्भ। <https://www.typescriptlang.org/tsconfig/>
- ESLint दस्तावेज़ीकरण, “no-unreachable” नियम। <https://eslint.org/docs/latest/rules/no-unreachable>
- Knip दस्तावेज़ीकरण, JavaScript और TypeScript projects में अप्रयुक्त files, exports, और निर्भरताएँ खोजने के लिए एक tool। <https://knip.dev>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। toggle जीवनचक्रों और toggles के अपना उद्देश्य पूरा करने के बाद उन्हें हटाने पर चर्चा करता है। <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, “Knight Capital Group”, अगस्त 2012 की trading घटना सहित। <https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia, “Dead code”। <https://en.wikipedia.org/wiki/Dead_code>
