---
title: बिग बैंग रीराइट
slug: बिग-बैंग-रीराइट
category: anti-patterns
kind: anti-pattern
summary: एक काम करने वाले सिस्टम को फेंककर शुरू से फिर से बनाना, नए सिस्टम पर switch अंत में एक साथ होता है।
aliases:
  - बिग बैंग रीराइट
  - एकमुश्त पुनर्लेखन
  - भव्य पुनर्लेखन
  - शुरू से पुनर्लेखन
  - Big Bang Rewrite
  - Grand Rewrite
  - Ground-up Rewrite
  - Rewrite from Scratch
tags:
  - legacy-systems
  - modernization
  - risk-management
  - project-management
related:
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - सेकंड-सिस्टम-इफ़ेक्ट
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - पैरेलल-रन
  - कैरेक्टराइज़ेशन-टेस्ट
  - एंटी-करप्शन-लेयर
  - बिग-बॉल-ऑफ़-मड
  - डार्क-लॉन्च
---
# बिग बैंग रीराइट

## सारांश

एक big bang rewrite एक मौजूदा सिस्टम को समानांतर में शुरू से एक नया बनाकर बदलता है, फिर हर user, हर feature, और सारे data को एक अकेले cutover में switch करता है। यह आकर्षक है क्योंकि पुराना कोड दर्दनाक है और एक साफ़ शुरुआत इसे सुलझाने से तेज़ लगती है। व्यवहार में नया सिस्टम महीनों या वर्षों तक एक चलते लक्ष्य का पीछा करता है, अंत तक मूल्य का कुछ ship नहीं करता, और cutover पर उन सैकड़ों अप्रलेखित व्यवहारों को खोजता है जिन्हें पुराना सिस्टम चुपचाप संभालता था। Joel Spolsky ने इसे “एकल सबसे बुरी रणनीतिक ग़लती जो कोई भी software कंपनी कर सकती है” कहा।

## अन्य नाम

भव्य पुनर्लेखन (grand rewrite), जड़ से पुनर्लेखन (ground-up rewrite), शुरू से पुनर्लेखन (rewrite from scratch), “version 2.0”। दृष्टिकोण को कभी-कभी “महान पुनर्लेखन” या, एक बार रुक जाने के बाद, “नया platform” कहा जाता है।

## लक्षण

- **बिना production users के एक लंबा project।** नया सिस्टम एक वर्ष से अधिक समय से “पूरा होने से छह महीने दूर” है। demos होते हैं; वास्तविक traffic नहीं।
- **दो सिस्टम, एक टीम।** वही engineers भुगतान करने वाले ग्राहकों के लिए legacy सिस्टम बनाए रखते हैं और इसका प्रतिस्थापन बनाते हैं। पुराने सिस्टम के तत्काल सुधार उन्हें वापस खींचते रहते हैं।
- **पुराने सिस्टम पर एक feature freeze।** product managers को नए platform की प्रतीक्षा करने को कहा जाता है, इसलिए व्यवसाय रुक जाता है जबकि rewrite बराबरी करता है।
- **एक समानता spreadsheet जो बढ़ती रहती है।** हर कुछ हफ़्तों में कोई एक और report, integration, या किनारे का मामला खोजता है जिसका पुराना सिस्टम समर्थन करता है और नया नहीं।
- **एक अकेली cutover तिथि।** योजना एक सप्ताहांत migration के साथ समाप्त होती है जहाँ पुराना सिस्टम बंद किया जाता है और सब कुछ एक साथ चलता है, बिना वापसी के क़दम के।
- **“जब तक हम इस पर हैं” जोड़ा दायरा।** rewrite data model, UI, pricing, और tech stack को एक साथ बदलने का भी मौका है।

## कारण

- **पढ़ने में कठिन कोड जितना है उससे बुरा दिखता है।** Spolsky का केंद्रीय तर्क: पुराना कोड वास्तविक स्थितियों (एक browser विचित्रता, एक कम-memory स्थिति, एक ग्राहक का अजीब data) के लिए bug सुधार जमा करता है। हर सुधार एक नए पाठक को शोर जैसा लगता है, इसलिए कोड फेंकने योग्य लगता है। ऐसा नहीं है; यह ज्ञान है।
- **मौजूदा सिस्टम को कम आँकना।** किसी के पास इसका पूरा विनिर्देश नहीं कि पुराना सिस्टम क्या करता है। वास्तविक विनिर्देश कोड और इसका production data है, और इसका अधिकांश उन शाखाओं में रहता है जिन्हें लिखना किसी को याद नहीं।
- **नए सिस्टम को अधिक आँकना।** greenfield काम के अनुमान एक साफ़ domain मानते हैं, लेकिन domain ठीक उतना ही गड़बड़ है जितना पहले। Brooks ने चेतावनी दी कि एक architect द्वारा डिज़ाइन किया दूसरा सिस्टम पहले से टाले हर विचार से अतिभारित होने की प्रवृत्ति रखता है, [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/)।
- **तकनीक फ़ैशन।** एक नई भाषा, framework, या architecture औचित्य बन जाता है, और एक rewrite इसे अपनाने का एकमात्र तरीका लगता है।
- **परीक्षणों की कमी।** स्वचालित परीक्षणों के बिना, पुराने सिस्टम में क्रमिक बदलाव बहुत जोखिम भरा लगता है, इसलिए शुरू से करना सुरक्षित लगता है।
- **संगठनात्मक प्रोत्साहन।** एक rewrite एक स्पष्ट नाम वाला एक दृश्य, निधि योग्य project है; स्थिर क्रमिक सुधार बेचना कठिन है।

## परिणाम

- **मूल्य अंत तक टाला जाता है।** project की अवधि के लिए, व्यवसाय दो सिस्टमों के लिए भुगतान करता है और एक की features पाता है, अक्सर एक पुराने की।
- **लक्ष्य चलता है।** पुराना सिस्टम बदलता रहता है क्योंकि ग्राहक और नियामक चीज़ें माँगते रहते हैं। हर बदलाव को दो बार बनाना होता है वरना rewrite और पीछे पड़ता है।
- **छिपा व्यवहार खो जाता है।** rounding नियम, निहित डिफ़ॉल्ट, retry विचित्रताएँ, और data सफ़ाई तर्क जिन पर ग्राहक निर्भर हैं ग़ायब हो जाते हैं। cutover के बाद reported bugs अक्सर “पुराना सिस्टम यह करता था” होते हैं।
- **cutover जोखिम केंद्रित है।** data migration, integrations, और user पुनर्प्रशिक्षण सभी एक window में होते हैं। अगर कुछ बुरी तरह ग़लत होता है, तो rollback असंभव हो सकता है क्योंकि data पहले ही अलग हो चुका है।
- **प्रतिस्पर्धी क्षति।** Spolsky की चेतावनी कहानी Netscape थी, जिसके अपने browser को फिर से लिखने के निर्णय ने इसे वर्षों तक एक प्रमुख release के बिना छोड़ दिया जबकि प्रतिस्पर्धी आगे बढ़ गए।
- **मनोबल और छँटनी।** users के बिना लंबे projects हतोत्साहित करने वाले हैं, और जो लोग पुराने सिस्टम को समझते थे वे अक्सर नए के ship होने से पहले चले जाते हैं।

## उदाहरण

एक subscription billing सिस्टम बदला जा रहा है। rewrite टीम तर्क को उससे port करती है जो दस्तावेज़ीकरण कहता है, और cutover हर ग्राहक को एक साथ पलटता है।

```typescript
interface Invoice { customerId: string; lines: { description: string; amountCents: number }[]; totalCents: number }
interface Subscription { customerId: string; planCents: number; seats: number; startedOn: Date }

// New billing engine, written from the specification.
export class NewBillingEngine {
  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const days = (periodEnd.getTime() - periodStart.getTime()) / 86_400_000;
    const amount = Math.round((sub.planCents * sub.seats * days) / 30);
    return {
      customerId: sub.customerId,
      lines: [{ description: `${sub.seats} seats`, amountCents: amount }],
      totalCents: amount,
    };
  }
}

// Cutover job, scheduled for one weekend.
export async function cutover(
  subscriptions: AsyncIterable<Subscription>,
  saveToNewSystem: (s: Subscription) => Promise<void>,
  disableLegacyBilling: () => Promise<void>,
): Promise<void> {
  for await (const sub of subscriptions) await saveToNewSystem(sub);
  await disableLegacyBilling(); // no way back once invoices start going out
}
```

जो विनिर्देश ने कभी नहीं कहा: legacy सिस्टम 30-दिन blocks द्वारा नहीं, calendar महीने द्वारा prorate करता था; यह एक अवधि के आख़िरी तीन दिनों में जोड़ी seats के शुल्क माफ़ करता था; और यह हर seat को अलग से round करता था, इसलिए बड़े accounts पर कुल एक cent से भिन्न थे। इनमें से कोई प्रलेखित नहीं था, उन सभी पर ग्राहक या finance टीम का reconciliation निर्भर था, और वे सभी पहले invoice run में सामने आते हैं, legacy billing job बंद होने के बाद।

## रीफ़ैक्टर किया गया समाधान

सिस्टम को क्रमिक रूप से बदलें। पुराने सिस्टम के सामने एक routing seam रखें, इसके पीछे एक समय में व्यवहार का एक slice ले जाएँ, हर slice को production में पुराने व्यवहार के विरुद्ध सत्यापित करें, और हर slice के स्वयं को सिद्ध करने पर पुराना कोड सेवानिवृत्त करें। यह [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) है, [पैरेलल रन](../पैरेलल-रन/), [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/), और [डार्क लॉन्च](../डार्क-लॉन्च/) द्वारा समर्थित।

```typescript
interface BillingEngine { invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice }

interface RolloutPolicy {
  mode(customerId: string): "legacy" | "shadow" | "new";
}

// The seam: callers depend on this, not on either engine.
export class BillingRouter implements BillingEngine {
  constructor(
    private readonly legacy: BillingEngine,
    private readonly modern: BillingEngine,
    private readonly rollout: RolloutPolicy,
    private readonly reportMismatch: (legacy: Invoice, modern: Invoice) => void,
  ) {}

  invoiceFor(sub: Subscription, periodStart: Date, periodEnd: Date): Invoice {
    const mode = this.rollout.mode(sub.customerId);
    if (mode === "new") return this.modern.invoiceFor(sub, periodStart, periodEnd);

    const legacyInvoice = this.legacy.invoiceFor(sub, periodStart, periodEnd);
    if (mode === "shadow") {
      // Parallel run: compute both, serve legacy, record differences.
      try {
        const candidate = this.modern.invoiceFor(sub, periodStart, periodEnd);
        if (candidate.totalCents !== legacyInvoice.totalCents) this.reportMismatch(legacyInvoice, candidate);
      } catch (err) {
        console.error("modern billing failed in shadow mode", err);
      }
    }
    return legacyInvoice;
  }
}

// Usage: start with internal accounts in shadow mode, then widen.
const shadowCohort = new Set(["cust-internal-1", "cust-internal-2"]);
const router = new BillingRouter(
  legacyEngine,
  new NewBillingEngine(),
  { mode: (id) => (shadowCohort.has(id) ? "shadow" : "legacy") },
  (a, b) => console.warn(`invoice mismatch for ${a.customerId}: ${a.totalCents} vs ${b.totalCents}`),
);

declare const legacyEngine: BillingEngine;
```

पहला shadow run calendar-month proration और प्रति-seat rounding को बेमेल के रूप में उजागर करता है, जबकि ग्राहक अभी भी पुराने engine से सही invoices पाते हैं। टीम नया engine ठीक करती है, cohort चौड़ा करती है, और छोटे समूहों को `"new"` पर केवल तब switch करती है जब बेमेल शून्य तक पहुँचते हैं। हर क़दम पर production में एक काम करने वाला सिस्टम और एक-पंक्ति वापसी का रास्ता है।

एक व्यावहारिक क्रम:

1. **वर्तमान व्यवहार को स्थिर करें** उस slice के आसपास [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) के साथ जिसे आप ले जाने की योजना बनाते हैं, जहाँ संभव हो वास्तविक production इनपुट का उपयोग करते हुए।
2. **seam प्रस्तुत करें।** एक HTTP proxy, एक router class, या पुराने codebase में एक interface। callers पुराने implementation से सीधे बात करना बंद करते हैं।
3. **एक पतला, मूल्यवान slice चुनें।** एक product line, एक क्षेत्र, एक report। उन slices को प्राथमिकता दें जहाँ नया सिस्टम कुछ ऐसा देता है जो पुराना नहीं दे सकता, ताकि व्यवसाय जल्दी मूल्य देखे।
4. **shadow, तुलना, फिर switch।** दोनों चलाएँ, अंतर log करें, उन्हें ठीक करें, फिर वास्तविक traffic को छोटी वृद्धियों में route करें।
5. **जाते-जाते हटाएँ।** migrate किए slices के लिए legacy कोड हटाना पुराने सिस्टम को हमेशा जीवित रहने के बजाय सिकुड़ता रखता है।
6. **models अलग करें।** अगर नया डिज़ाइन एक अलग domain model का उपयोग करता है, तो उनके बीच एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) रखें ताकि कोई दूसरे में लीक न हो।

martinfowler.com पर Patterns of Legacy Displacement संग्रह उन सिस्टमों के लिए कई और विविधताओं का वर्णन करता है, जैसे event interception और legacy mimic, जहाँ एक साफ़ routing seam खोजना कठिन है।

## कब उपयोग करें

एक अकेले cutover के साथ एक पूरा rewrite कभी-कभी सही निर्णय है, जब आप आँखें खोलकर जाते हैं:

- **सिस्टम छोटा है।** अगर एक सक्षम टीम इसे कुछ हफ़्तों में फिर से लिख सकती है, तो अंतर का जोखिम छोटा है और क्रमिक मशीनरी जितना बचाती है उससे अधिक खर्च कर सकती है।
- **प्लेटफ़ॉर्म वास्तव में चला गया है।** हार्डवेयर, एक ऑपरेटिंग सिस्टम, या एक रनटाइम जिसे अब चलाया या सुरक्षित नहीं किया जा सकता स्ट्रैंगल करने के लिए कोई सीम नहीं छोड़ सकता।
- **व्यवहार पूरी तरह निर्दिष्ट और परीक्षित है।** एक कंपाइलर, एक प्रोटोकॉल कार्यान्वयन, या एक संपूर्ण अनुरूपता सूट वाला एक गणना इंजन उस सूट के विरुद्ध फिर से लिखा जा सकता है।
- **पुराना सिस्टम एक प्रोटोटाइप है।** फ़ाउलर का बलिदानी आर्किटेक्चर का विचार स्वीकार करता है कि कुछ कोड सीखने के लिए लिखा जाता है और फिर बदला जाता है। शुरू से पुनर्लेखन की योजना बनाना अर्थशास्त्र बदलता है।
- **कोई इसकी विचित्रताओं पर निर्भर नहीं।** मुट्ठी भर उपयोगकर्ताओं वाला एक आंतरिक उपकरण जो आपको वह सब बता सकते हैं जो उन्हें चाहिए।

## कब उपयोग न करें

- **जब पुराना सिस्टम हर दिन पैसा कमाता है।** आप इसे freeze नहीं कर सकते, और आप एक विफल cutover वहन नहीं कर सकते।
- **जब कोई नहीं बता सकता कि सिस्टम सब कुछ क्या करता है।** अप्रलेखित व्यवहार ठीक वही है जो एक rewrite खोता है।
- **जब मुख्य शिकायत कोड गुणवत्ता है।** refactoring और क्रमिक प्रतिस्थापन इसमें ज्ञान को फेंके बिना गड़बड़ कोड ठीक करते हैं।
- **जब rewrite product का एक पुनर्डिज़ाइन भी है।** तकनीक और व्यवहार को एक साथ बदलना हर अंतर को अस्पष्ट बनाता है: bug या इरादतन?
- **जब समय-सीमा कुछ महीनों से लंबी है।** अंतर जितना लंबा, लक्ष्य उतना आगे चलता है और project के कुछ भी देने से पहले रद्द होने की संभावना उतनी अधिक।

## संबंधित पैटर्न

- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): मुख्य विकल्प; एक routing seam के पीछे सिस्टम को एक समय में एक slice बदलें।
- [पैरेलल रन](../पैरेलल-रन/): traffic switch करने से पहले पुराने और नए को साथ-साथ चलाएँ और आउटपुट की तुलना करें।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): एक codebase के अंदर एक घटक को क्रमिक रूप से बदलें, एक interface के पीछे, एक लंबे समय तक रहने वाली branch के बिना।
- [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/): एक प्रतिस्थापन के अति-डिज़ाइन होने की प्रवृत्ति, जो rewrites को और भी लंबा और जोखिम भरा बनाती है।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): कुछ भी बदले जाने से पहले यह स्थिर करता है कि पुराना सिस्टम वास्तव में क्या करता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक क्रमिक migration के दौरान पुराने और नए models को अलग रखता है।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): वह स्थिति जो आमतौर पर rewrite को प्रेरित करती है; Foote और Yoder इसकी प्रतिक्रियाओं में से एक के रूप में पुनर्निर्माण पर चर्चा करते हैं।
- [डार्क लॉन्च](../डार्क-लॉन्च/): users के इस पर निर्भर होने से पहले production traffic के साथ नए पथ का अभ्यास करें।

## संदर्भ और आगे पढ़ने के लिए

- Joel Spolsky, “Things You Should Never Do, Part I”, Joel on Software, अप्रैल 2000। Netscape को उदाहरण के रूप में उपयोग करते हुए शुरू से फिर से लिखने के विरुद्ध क्लासिक तर्क। <https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Martin Fowler, “StranglerFigApplication”, martinfowler.com। <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright, Rob Horn, और James Lewis, “Patterns of Legacy Displacement”, martinfowler.com। <https://martinfowler.com/articles/patterns-legacy-displacement/>
- Martin Fowler, “SacrificialArchitecture”, martinfowler.com, 2014। <https://martinfowler.com/bliki/SacrificialArchitecture.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995। “The Second-System Effect” शामिल है।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। legacy कोड को बदलने के बजाय सुरक्षित रूप से संशोधित करने की तकनीकें।
- Brian Foote और Joseph Yoder, “Big Ball of Mud”, Pattern Languages of Program Design 4, Addison-Wesley, 2000। टुकड़ों में वृद्धि के साथ पुनर्निर्माण पर चर्चा करता है।
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019। क्रमिक migration patterns, strangler fig और parallel run सहित।
- Wikipedia, “Rewrite (programming)”। <https://en.wikipedia.org/wiki/Rewrite_(programming)>
