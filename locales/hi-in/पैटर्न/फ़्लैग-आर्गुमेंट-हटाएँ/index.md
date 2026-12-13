---
title: फ़्लैग आर्गुमेंट हटाएँ
slug: फ़्लैग-आर्गुमेंट-हटाएँ
category: refactorings
kind: refactoring
summary: एक boolean या enum argument जिसे callers यह चुनने के लिए पास करते हैं कि एक function कौन सा तर्क चलाए, हर विकल्प के लिए एक अलग, स्पष्ट रूप से नामित function से बदलें।
aliases:
  - फ़्लैग आर्गुमेंट हटाएँ
  - पैरामीटर को स्पष्ट मेथड से बदलें
  - Remove Flag Argument
  - Replace Parameter with Explicit Methods
tags:
  - refactoring
  - api-design
  - functions
  - readability
related:
  - फ़्लैग-आर्गुमेंट
  - फ़ंक्शन-को-पैरामीटराइज़-करें
  - कंडीशनल-को-विघटित-करें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - क्वेरी-को-मॉडिफ़ायर-से-अलग-करें
  - फ़ीचर-टॉगल
  - कॉम्बिनेटोरियल-विस्फोट
---
# फ़्लैग आर्गुमेंट हटाएँ

## सारांश

Remove Flag Argument एक function लेता है जिसका caller एक literal, आमतौर पर `true` या `false`, पास करता है ताकि उसे बताए कि दो (या अधिक) व्यवहारों में से कौन सा चलाना है, और इसे प्रति व्यवहार एक स्पष्ट रूप से नामित function से बदलता है। `cancelSubscription(sub, true)` `cancelImmediately(sub)` बन जाता है, और `cancelSubscription(sub, false)` `cancelAtPeriodEnd(sub)` बन जाता है। call sites वह कहने लगती हैं जो उनका मतलब है। Martin Fowler इसे *Refactoring* के दूसरे संस्करण के “Refactoring APIs” अध्याय में शामिल करते हैं; पहले संस्करण में यह Replace Parameter with Explicit Methods था।

## प्रेरणा

एक call site पर एक [Boolean](https://en.wikipedia.org/wiki/Boolean_data_type) argument पाठक को लगभग कुछ नहीं बताता। इसे देखें:

```typescript
await cancelSubscription(sub, true);
```

सत्य क्या? तुरंत? refund के साथ? ग्राहक को सूचित करें? पता लगाने के लिए आपको function खोलना होगा, और अगले reviewer को भी। Fowler की bliki प्रविष्टि “FlagArgument” वही शिकायत करती है: flag का अर्थ उस कोड से छिपा है जो इसे चुनता है।

पाठक की समस्या दृश्य आधा है। दूसरा आधा संरचनात्मक है। एक flag argument का मतलब है कि function में एक `if` द्वारा जुड़े दो अलग व्यवहार हैं। हर caller उनमें से ठीक एक चाहता है, और हमेशा वही, क्योंकि यह एक literal पास करता है। function का वास्तविक API दो functions हैं जो एक होने का दिखावा करते हैं। [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/) smell page लक्षणों को अधिक गहराई में कवर करता है; यह page सुधार के बारे में है।

स्पष्ट functions कई तरह से मदद करते हैं:

- **call sites स्वयं को प्रलेखित करती हैं।** `cancelAtPeriodEnd(sub)` को किसी स्पष्टीकरण की ज़रूरत नहीं है।
- **हर function का एक काम है,** और इसके parameters ठीक वही हो सकते हैं जिसकी उस काम को ज़रूरत है। तत्काल रद्दीकरण को एक refund गणना की ज़रूरत है; अवधि-अंत रद्दीकरण को एक निर्धारित तिथि की। एक function के साथ, parameters के दोनों sets दोनों paths में रिसते हैं।
- **tools बेहतर काम करते हैं।** `cancelImmediately` पर “Find all references” हर उस स्थान को सूचीबद्ध करता है जो तुरंत रद्द करता है। `cancelSubscription` पर “Find all references” सब कुछ सूचीबद्ध करता है, और आपको हर flag पढ़ना पड़ता है।
- **flags बुरी तरह गुणा होते हैं।** दो booleans चार paths बनाते हैं, तीन आठ, जिनमें से अधिकांश का कोई परीक्षण नहीं करता। [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/) देखें।

Fowler एक flag argument को संकीर्ण रूप से परिभाषित करते हैं: caller यह चुनने के लिए एक *literal* पास करता है कि कौन सा कोड चलता है। अगर मान data से आता है (एक admin form में एक checkbox, एक request में एक field), तो parameter जानकारी ले जा रहा है, design समय पर एक कोड path नहीं चुन रहा, और समझौता बदल जाता है। वह भेद नीचे की प्रक्रिया को चलाता है।

## प्रक्रिया

1. **flag के हर मान के लिए एक स्पष्ट function बनाएँ।** अगर मूल function के शीर्ष पर एक स्पष्ट dispatch conditional है, तो हर branch को अपने function में बदलने के लिए [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) लागू करें। अगर flag body में बुना हुआ है, तो wrapper functions बनाकर शुरू करें जो हर literal के साथ मूल को call करते हैं; आप body को बाद में सुलझा सकते हैं।
2. **हर caller के लिए जो एक literal पास करता है, call को मेल खाते स्पष्ट function से बदलें।** हर एक के बाद परीक्षण करें।
3. **उन callers को संभालें जो एक गणना किया गया मान पास करते हैं।** या तो उन्हें अपने conditional के साथ स्पष्ट function चुनने दें, या मूल function को केवल उन callers के लिए एक पतले dispatcher के रूप में रखें।
4. **जब कोई caller अब flag पास नहीं करता, तो मूल function हटाएँ,** या इसे private बनाएँ अगर यह अभी भी साझा तर्क रखता है।
5. **स्पष्ट functions को साफ़ करें।** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करके उन parameters को हटाएँ जिनकी हर एक को अब ज़रूरत नहीं है।

## उदाहरण

**पहले।** एक billing सर्विस subscriptions को या तो तुरंत (एक prorated refund के साथ) या वर्तमान billing अवधि के अंत में रद्द करती है।

```typescript
interface Subscription {
  id: string;
  customerId: string;
  priceCents: number;
  periodStart: Date;
  periodEnd: Date;
  status: "active" | "canceling" | "canceled";
  cancelAt?: Date;
}

interface BillingGateway {
  refund(customerId: string, amountCents: number, reason: string): Promise<void>;
}

interface SubscriptionStore {
  save(sub: Subscription): Promise<void>;
}

const DAY_MS = 86_400_000;

export async function cancelSubscription(
  sub: Subscription,
  immediate: boolean,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  if (immediate) {
    const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
    const unusedDays = Math.max(0, (sub.periodEnd.getTime() - deps.now.getTime()) / DAY_MS);
    const refundCents = Math.floor((sub.priceCents * unusedDays) / totalDays);
    if (refundCents > 0) {
      await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
    }
    const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
    await deps.store.save(canceled);
    return canceled;
  } else {
    const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
    await deps.store.save(canceling);
    return canceling;
  }
}
```

callers ऐसे दिखते हैं:

```typescript
// Customer clicked "Cancel" in account settings
await cancelSubscription(sub, false, deps);

// Fraud team blocks an account
await cancelSubscription(sub, true, deps);
```

अवधि-अंत path कभी `gateway` या `now` को नहीं छूता, फिर भी इसे उन्हें प्राप्त करना पड़ता है।

**चरण 1: conditional को दो स्पष्ट functions में विघटित करें।** हर एक केवल वही लेता है जिसका यह उपयोग करता है।

```typescript
export async function cancelImmediately(
  sub: Subscription,
  deps: { gateway: BillingGateway; store: SubscriptionStore; now: Date },
): Promise<Subscription> {
  const refundCents = proratedRefundCents(sub, deps.now);
  if (refundCents > 0) {
    await deps.gateway.refund(sub.customerId, refundCents, `Prorated refund for ${sub.id}`);
  }
  const canceled: Subscription = { ...sub, status: "canceled", cancelAt: deps.now };
  await deps.store.save(canceled);
  return canceled;
}

export async function cancelAtPeriodEnd(
  sub: Subscription,
  store: SubscriptionStore,
): Promise<Subscription> {
  const canceling: Subscription = { ...sub, status: "canceling", cancelAt: sub.periodEnd };
  await store.save(canceling);
  return canceling;
}

function proratedRefundCents(sub: Subscription, now: Date): number {
  const totalDays = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
  const unusedDays = Math.max(0, (sub.periodEnd.getTime() - now.getTime()) / DAY_MS);
  return Math.floor((sub.priceCents * unusedDays) / totalDays);
}
```

**चरण 2: literal callers को बदलें।** application अपनी निर्भरताओं को एक बार जोड़ता है:

```typescript
declare const gateway: BillingGateway;
declare const store: SubscriptionStore;
declare const subscriptions: { get(id: string): Promise<Subscription> };

// Customer clicked "Cancel" in account settings
await cancelAtPeriodEnd(sub, store);

// Fraud team blocks an account
await cancelImmediately(sub, { gateway, store, now: new Date() });
```

**चरण 3: एक गणना किए गए मान वाला caller।** support console में एक checkbox है, “तुरंत रद्द करें और refund करें”। वहाँ flag वास्तव में एक व्यक्ति से data है। सीमा को स्पष्ट रूप से चुनाव करने दें:

```typescript
async function handleSupportCancel(request: { subscriptionId: string; immediate: boolean }): Promise<Subscription> {
  const sub = await subscriptions.get(request.subscriptionId);
  return request.immediate
    ? cancelImmediately(sub, { gateway, store, now: new Date() })
    : cancelAtPeriodEnd(sub, store);
}
```

conditional ग़ायब नहीं हुआ है, और नहीं होना चाहिए: निर्णय वास्तविक है। यह उस एक स्थान पर चला गया है जिसके पास इसे करने का कारण है, उपयोगकर्ता input के बगल में, billing तर्क के अंदर छिपने के बजाय जहाँ हर caller इसकी कीमत चुकाता है।

**चरण 4।** कोई callers न बचने के साथ, `cancelSubscription` हटाएँ। prorating गणित अब एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) है जिसका आप केवल तिथियों के साथ परीक्षण कर सकते हैं।

### एक options object के बारे में क्या?

एक सामान्य आधा-अधूरा सुधार positional boolean को एक नामित property से बदलना है: `cancelSubscription(sub, { immediate: true })`। यह call site पर पठनीयता समस्या हल करता है, और एक वास्तव में data-संचालित विकल्प के लिए, या कई स्वतंत्र options के लिए जो एक व्यवहार को समायोजित करते हैं (`{ includeArchived: true, limit: 50 }`), यह एक अच्छा design है। यह संरचनात्मक समस्या ठीक नहीं करता जब option दो अलग algorithms के बीच चुनता है। function में अभी भी दोनों हैं, अभी भी निर्भरताओं के दोनों sets की ज़रूरत है, और अभी भी “find all references” को बेकार बनाता है। configuration के लिए नामित options का उपयोग करें; अलग व्यवहारों के लिए अलग functions का उपयोग करें।

## कब उपयोग करें

- **जब कॉलर्स एक लिटरल ट्रू, फ़ॉल्स, या एनम मान पास करते हैं।** वह लिटरल एक डिज़ाइन-समय विकल्प है, और एक फ़ंक्शन नाम इसे बेहतर व्यक्त करता है।
- **जब फ़ंक्शन बॉडी फ़्लैग पर अलग शाखाओं में विभाजित होती है।** एक फ़ंक्शन में दो व्यवहार वह संरचना है जिसे यह रीफ़ैक्टरिंग पूर्ववत करती है।
- **जब शाखाओं को अलग निर्भरताओं या पैरामीटर की ज़रूरत है।** विभाजन हर फ़ंक्शन को ठीक वही माँगने देता है जिसका यह उपयोग करता है।
- **जब कई फ़्लैग हैं।** हर अतिरिक्त बूलियन पथों को दोगुना करता है। वास्तव में उपयोग किए जाने वाले संयोजनों के लिए स्पष्ट फ़ंक्शन सतह को उस तक सिकोड़ते हैं जिसकी कॉलर्स को ज़रूरत है।
- **जब आप एक नया सार्वजनिक एपीआई डिज़ाइन कर रहे हैं।** एक प्रकाशित इंटरफ़ेस में एक फ़्लैग से बचना इसे बाद में हटाने से बहुत सस्ता है।

## कब उपयोग न करें

- **जब अधिकांश call sites पर मान data से आता है।** अगर लगभग हर caller उपयोगकर्ता input या configuration से एक variable पास करता है, तो एक dispatcher को कहीं मौजूद होना चाहिए। parameter रखें, आदर्श रूप से एक नंगे boolean के बजाय एक नामित option या एक वर्णनात्मक enum के रूप में।
- **जब flag एक path चुनने के बजाय एक मान को समायोजित करता है।** `formatPrice(cents, { showCurrency: true })` उसी algorithm का एक विवरण बदलता है। यह configuration है; [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/) प्रासंगिक refactoring है, दूसरी दिशा में।
- **जब संयोजन वास्तव में सभी उपयोग होते हैं।** सभी आठ संयोजनों में उपयोग किए जाने वाले तीन स्वतंत्र options को आठ functions की ज़रूरत होगी। वहाँ एक function में नामित options स्पष्ट हैं।
- **जब यह एक runtime [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) है।** पुराने और नए कोड के बीच स्विच करने के लिए configuration से पढ़ा गया एक toggle अस्थायी और data-संचालित होने के लिए है। स्थायी functions में विभाजित करने के बजाय rollout समाप्त होने पर toggle और पुराना path हटाएँ।
- **जब function एक प्रकाशित API है जिसे आप बदल नहीं सकते।** इसके साथ स्पष्ट functions जोड़ें, flagged संस्करण को deprecated चिह्नित करें, और समय के साथ callers को migrate करें।

## उलटी रीफ़ैक्टरिंग

Fowler के दूसरे संस्करण में कोई नामित उलटा नहीं है। उलटी दिशा, कई functions को एक parameter के साथ एक में मिलाना, [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/) है, और यह सही चाल है जब functions एक algorithm साझा करते हैं और केवल data में भिन्न हैं। पहले संस्करण में, Parameterize Method और Replace Parameter with Explicit Methods समकक्षों के रूप में साथ-साथ बैठे थे। अगर आप कभी स्पष्ट functions को एक boolean के पीछे वापस मिलाना चाहते हैं, तो पहले जाँचें कि क्या bodies वास्तव में एक जैसी हैं; अगर वे branch करती हैं, तो उन्हें अलग रखें।

## संबंधित पैटर्न

- [फ़्लैग आर्गुमेंट](../फ़्लैग-आर्गुमेंट/): वह code smell जिसे यह refactoring हटाती है।
- [फ़ंक्शन को पैरामीटराइज़ करें](../फ़ंक्शन-को-पैरामीटराइज़-करें/): उलटी चाल, उन parameters के लिए जो व्यवहार चुनने के बजाय data ले जाते हैं।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): पहला यांत्रिक कदम जब function शीर्ष पर flag पर dispatch करता है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): बाद में हर स्पष्ट function के parameters छाँटता है।
- [क्वेरी को मॉडिफ़ायर से अलग करें](../क्वेरी-को-मॉडिफ़ायर-से-अलग-करें/): एक और API refactoring जो एक function को स्पष्ट उद्देश्यों वाले दो में विभाजित करती है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): एक अलग उद्देश्य और जीवनचक्र वाला एक runtime flag, इस refactoring का उम्मीदवार नहीं।
- [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/): एक function में कई flags जिसमें बढ़ते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, Remove Flag Argument प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Remove Flag Argument”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/removeFlagArgument.html>
- Martin Fowler, “FlagArgument”, martinfowler.com, 2011। refactoring के पीछे का छोटा निबंध, literal और data-संचालित flags के बीच भेद सहित। <https://martinfowler.com/bliki/FlagArgument.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999। Replace Parameter with Explicit Methods प्रविष्टि।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 3, “Functions”, flag arguments के विरुद्ध तर्क देता है क्योंकि वे घोषणा करते हैं कि एक function एक से अधिक काम करता है।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 7, “High-Quality Routines”, routine parameters और cohesion पर।
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। runtime-flag मामले के लिए जो एक अलग चिंता है। <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, “Boolean data type”। <https://en.wikipedia.org/wiki/Boolean_data_type>
