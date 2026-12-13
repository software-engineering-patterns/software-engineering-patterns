---
title: सेटिंग मेथड हटाएँ
slug: सेटिंग-मेथड-हटाएँ
category: refactorings
kind: refactoring
summary: जब एक object बनाए जाने के बाद एक field को नहीं बदलना चाहिए, तो इसका setter हटाएँ और field को एक बार set करें, constructor या एक factory में, ताकि कोड बताए कि यह निश्चित है।
aliases:
  - सेटिंग मेथड हटाएँ
  - सेटर हटाएँ
  - Remove Setting Method
  - Remove Setter
tags:
  - refactoring
  - immutability
  - encapsulation
  - objects
related:
  - अपरिवर्तनीय-ऑब्जेक्ट
  - परिवर्तनशील-डेटा
  - वेरिएबल-एनकैप्सुलेट-करें
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
  - वैल्यू-को-रेफ़रेंस-में-बदलें
  - वैल्यू-ऑब्जेक्ट
  - एंटिटी
  - डेटा-क्लास
---
# सेटिंग मेथड हटाएँ

## सारांश

Remove Setting Method एक field के लिए एक setter (एक [mutator method](https://en.wikipedia.org/wiki/Mutator_method)) हटाता है जिसे object के निर्माण के बाद कभी नहीं बदलना चाहिए, और assignment को constructor या एक factory में ले जाता है। बिंदु उतना ही संचार है जितना सुरक्षा: `id` के लिए setter के बिना एक object हर पाठक को बताता है कि ID object के जीवनकाल के लिए निश्चित है, और compiler इसे लागू करता है। TypeScript में परिणाम आमतौर पर एक `readonly` field है। यह Martin Fowler की *Refactoring* में API refactorings में से एक है।

## प्रेरणा

एक setter एक वादा है कि field बदल सकता है। जब field को कभी नहीं बदलना चाहिए, तो वह वादा हर पाठक और हर भविष्य के maintainer से बोला गया एक झूठ है। कोई अंततः एक ऐसे order पर `order.setCustomerId(...)` call करेगा जिसका पहले से invoice बन चुका है, क्योंकि method वहाँ था और यह समर्थित दिखता था।

वे fields जिन्हें निर्माण के बाद निश्चित होना चाहिए सामान्य हैं:

- **पहचान।** एक [एंटिटी](../एंटिटी/) की ID कभी नहीं बदलती; अगर बदलती, तो यह एक अलग entity होती।
- **स्वामित्व और उद्गम।** किस ग्राहक ने एक order रखा, एक transaction किस account का है, एक record कब बनाया गया।
- **एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) के मान।** एक `Money` राशि या एक `DateRange` को उसी स्थान पर संपादित नहीं किया जाना चाहिए; आप एक नया बनाते हैं।
- **निर्माण पर कैप्चर की गई configuration।** एक rate limiter की क्षमता, एक report का time zone, एक connection का लक्ष्य host।

setter हटाना field के जीवनचक्र को type में दृश्य बनाता है। पाठकों को अब यह जानने के लिए codebase खोजने की ज़रूरत नहीं है कि क्या `id` बदल सकता है। bugs जहाँ “एक ही” order के दो references इसके ग्राहक के बारे में असहमत होते हैं असंभव हो जाते हैं। और अपरिवर्तनीय fields को साझा करना, cache करना, और एक `Map` में keys के रूप में उपयोग करना सुरक्षित है, क्योंकि कोई उन्हें आपके नीचे नहीं बदल सकता। [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) bugs के सबसे लगातार स्रोतों में से एक है जिसे Fowler smells की अपनी catalog में सूचीबद्ध करते हैं; यह refactoring एक-एक field करके परिवर्तनशीलता हटाती है।

Fowler दो स्थितियों का नाम देते हैं जहाँ उन fields के लिए setters बने रहते हैं जिन्हें उनकी ज़रूरत नहीं है। पहली एक constructor है जो fields को सीधे assign करने के बजाय setters को call करता है, एक आदत जो कुछ developers अपनाते हैं ताकि सभी पहुँच accessors से होकर जाए। दूसरी एक निर्माण script है: client कोड कुछ या बिना arguments के साथ constructor को call करता है, फिर object भरने के लिए setters की एक श्रृंखला को call करता है। दोनों निर्माण पूरा होने के बहुत बाद एक setter को public छोड़ देते हैं। दोनों का इलाज एक ही है: मानों को constructor में पास करें और उन्हें एक बार assign करें।

एक तीसरा, नया स्रोत tooling है। code generators, object-relational mappers (ORMs), और serialization libraries कभी-कभी डिफ़ॉल्ट रूप से हर field के लिए getters और setters उत्पन्न करते हैं। यह एक [डेटा क्लास](../डेटा-क्लास/) बनाता है जहाँ हर field design द्वारा नहीं बल्कि दुर्घटना से परिवर्तनशील है।

## प्रक्रिया

1. **अगर मान पहले से constructor में पास नहीं होता, तो इसके लिए एक constructor parameter जोड़ें** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) का उपयोग करके। constructor body में, अभी के लिए setter को call करें, ताकि व्यवहार ठीक वैसा ही रहे। परीक्षण चलाएँ।
2. **constructor के बाहर setter की हर call हटाएँ,** इसे नए constructor argument से बदलते हुए। अगर एक caller एक ऐसे object पर field set करता है जो पहले से मौजूद है (बजाय एक के जिसे इसने अभी बनाया), तो field वास्तव में निश्चित नहीं है, या caller वास्तव में एक नया object बनाने की कोशिश कर रहा है। रुकें और तय करें कि कौन सा; [वैल्यू को रेफ़रेंस में बदलें](../वैल्यू-को-रेफ़रेंस-में-बदलें/) और [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) देखें। हर caller के बाद परीक्षण चलाएँ।
3. **constructor के अंदर setter पर [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) का उपयोग करें,** ताकि constructor field को सीधे assign करे।
4. **field को `readonly` बनाएँ** अगर आपकी भाषा इसका समर्थन करती है (TypeScript करता है, जैसे C#, `val` के साथ Kotlin, और `final` के साथ Java)। setter हटाएँ। compiler अब किसी भी छूटे assignment को अस्वीकार करता है।
5. **परीक्षण चलाएँ।**

TypeScript का `readonly` एक compile-time जाँच है। यह आपके अपने कोड को field को फिर से assign करने से रोकता है, लेकिन यह `as any` या सादे JavaScript का उपयोग करने वाले caller को नहीं रोकता। अगर आपको runtime गारंटियों की ज़रूरत है, उदाहरण के लिए plugins को सौंपे गए objects के लिए, तो केवल एक getter के साथ एक private field (`#id`) का उपयोग करें, या `Object.freeze` के साथ object को freeze करें।

जब कई वैकल्पिक fields हैं, तो setters हटाने के साथ constructor की parameter सूची असुविधाजनक रूप से लंबी हो सकती है। यह स्पष्ट रूप से नामित factories के साथ [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/), [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) के साथ बनाए गए एक options object, या एक [बिल्डर](../बिल्डर/) के लिए हाथ बढ़ाने का क्षण है जो मानों को परिवर्तनशील रूप से इकट्ठा करता है और फिर एक अपरिवर्तनीय object उत्पन्न करता है।

## उदाहरण

एक order-management सर्विस में वर्षों पहले उत्पन्न एक `Order` class है जिसमें हर चीज़ के लिए accessors हैं। order एक checkout handler में एक निर्माण script के साथ बनाया जाता है।

```typescript
export class Order {
  private _id = "";
  private _customerId = "";
  private _currency = "USD";
  private _status: "open" | "paid" | "shipped" | "canceled" = "open";
  private _lines: { sku: string; quantity: number; unitPriceCents: number }[] = [];

  get id(): string { return this._id; }
  setId(id: string): void { this._id = id; }

  get customerId(): string { return this._customerId; }
  setCustomerId(customerId: string): void { this._customerId = customerId; }

  get currency(): string { return this._currency; }
  setCurrency(currency: string): void { this._currency = currency; }

  get status() { return this._status; }
  setStatus(status: Order["status"]): void { this._status = status; }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this._lines.push({ sku, quantity, unitPriceCents });
  }

  get totalCents(): number {
    return this._lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}

// checkout handler
const order = new Order();
order.setId(crypto.randomUUID());
order.setCustomerId(session.customerId);
order.setCurrency(cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);
```

एक support tool ने बाद में एक “order पुनः असाइन करें” button जोड़ा जो `order.setCustomerId(newCustomerId)` को call करता है। इसने payment records को छुए बिना paid orders को ग्राहकों के बीच ले जाया, और finance टीम ने मिलान करने में एक सप्ताह बिताया। setter ने बदलाव को समर्थित दिखाया।

`new Order()` की call और `setId` की call के बीच, order की एक ख़ाली ID है। उस खिड़की में चलने वाला कोई भी कोड (एक logger, एक validation hook) एक अमान्य object देखता है।

**चरण 1 और 2: निश्चित मानों को constructor में पास करें, और बाहरी setter calls हटाएँ।** `id`, `customerId`, और `currency` order के जीवनकाल के लिए निश्चित हैं। `status` वैध रूप से बदलता है, लेकिन domain संक्रमणों के ज़रिए, मनमाने assignment से नहीं, इसलिए इसे एक अलग उपचार मिलता है।

**चरण 3 और 4: सीधे assign करें, `readonly` चिह्नित करें, setters हटाएँ।**

```typescript
type OrderStatus = "open" | "paid" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export class Order {
  #status: OrderStatus = "open";
  readonly #lines: OrderLine[] = [];

  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly currency: string,
  ) {
    if (!id) throw new Error("Order id is required");
    if (!customerId) throw new Error("Order customerId is required");
  }

  get status(): OrderStatus {
    return this.#status;
  }

  get lines(): readonly OrderLine[] {
    return this.#lines;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.#status !== "open") throw new Error(`Cannot add lines to a ${this.#status} order`);
    this.#lines.push({ sku, quantity, unitPriceCents });
  }

  markPaid(): void {
    if (this.#status !== "open") throw new Error(`Cannot pay a ${this.#status} order`);
    this.#status = "paid";
  }

  cancel(): void {
    if (this.#status === "shipped") throw new Error("Cannot cancel a shipped order");
    this.#status = "canceled";
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
}
```

checkout handler अब एक expression में एक वैध order बनाता है:

```typescript
const order = new Order(crypto.randomUUID(), session.customerId, cart.currency);
for (const item of cart.items) order.addLine(item.sku, item.quantity, item.unitPriceCents);
await orders.save(order);

order.customerId = "cust-999"; // compile error: Cannot assign to 'customerId' because it is a read-only property.
```

support tool अब एक order को पुनः असाइन नहीं कर सकता। अगर पुनः असाइन करना एक वास्तविक business ज़रूरत है, तो यह अपने नियमों के साथ एक स्पष्ट operation बन जाता है: order रद्द करें और दूसरे ग्राहक के लिए एक नया बनाएँ, payment refund और फिर से charge के साथ। वह बातचीत refactoring का वास्तविक मूल्य है। setter हटाने ने टीम को यह तय करने के लिए मजबूर किया कि “ग्राहक बदलने” का क्या मतलब होना चाहिए।

ध्यान दें कि `status` ने अपनी परिवर्तनशीलता रखी लेकिन अपना setter खो दिया। एक सामान्य setter को `markPaid` और `cancel` जैसे नामित संक्रमणों से बदलना इस refactoring का एक निकट चचेरा भाई है: field अभी भी बदलता है, लेकिन केवल उन तरीकों से जिनकी object अनुमति देता है। यह domain तक ले जाया गया [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) है, और यह object को एक [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) की ओर ले जाता है।

repository जाँचने का अंतिम स्थान है। अगर आपकी persistence परत `new Order()` और फिर setters को call करके orders का पुनर्निर्माण करती है, तो इसे संग्रहीत मानों के साथ constructor को call करने के लिए बदलें, या इसे `Order.rehydrate(row)` जैसा एक समर्पित static method दें।

## कब उपयोग करें

- **जब एक फ़ील्ड पहचान या स्वामित्व का प्रतिनिधित्व करता है।** आईडी, स्वामी आईडी, निर्माण टाइमस्टैम्प, और टेनेंट आईडी निर्माण पर निश्चित होने चाहिए।
- **जब ऑब्जेक्ट एक निर्माण स्क्रिप्ट के साथ बनाए जाते हैं।** एक कंस्ट्रक्टर जिसके बाद सेटर कॉल्स की एक श्रृंखला आती है का मतलब है कि ऑब्जेक्ट अंतिम सेटर चलने तक अमान्य है; उन मानों को कंस्ट्रक्टर में ले जाएँ।
- **जब एक ऑब्जेक्ट को एक कुंजी के रूप में उपयोग किया जाता है या घटकों के पार साझा किया जाता है।** एक मैप कुंजी, एक कैश, या किसी अन्य ऑब्जेक्ट के इनवेरिएंट में उपयोग किए गए फ़ील्ड को म्यूटेट करना उन संरचनाओं को चुपचाप तोड़ता है।
- **जब एक सेटर का दुरुपयोग हुआ है।** एक अप्रत्याशित सेटर कॉल से हुआ बग सबसे स्पष्ट प्रमाण है कि फ़ील्ड निश्चित होना चाहिए।
- **जब आप एक क्लास को एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) या एक [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) में बदल रहे हैं।** सेटर्स हटाना मुख्य कदम है।

## कब उपयोग न करें

- **जब field वास्तव में object के जीवन में बदलता है।** एक shopping cart की सामग्री या एक order का status design द्वारा बदलता है। परिवर्तनशीलता को पूरी तरह हटाने के बजाय एक कच्चे setter को इरादा-प्रकट करने वाले methods से बदलें।
- **जब एक framework को setters की आवश्यकता है और आप इसे अन्यथा configure नहीं कर सकते।** कुछ ORMs, form binders, और serialization libraries objects को setters या एक बिना-argument constructor के ज़रिए भरते हैं। पहले जाँचें कि क्या आपका constructor या field injection का समर्थन करता है; अगर नहीं, तो framework-सामने वाले model को अपने domain object से अलग रखें।
- **जब object एक अल्पकालिक data transfer object है।** एक parser द्वारा क्रमिक रूप से बनाया गया और तुरंत त्यागा गया एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) अपरिवर्तनीयता से बहुत कम लाभ पाता है, हालाँकि TypeScript में `readonly` अभी भी सस्ता है।
- **जब constructors असहनीय रूप से बढ़ेंगे।** अगर दस setters हटाने से आपको एक दस-argument constructor मिलता है, तो एक लंबी positional सूची के बजाय नामित factory functions, एक parameter object, या एक [बिल्डर](../बिल्डर/) का उपयोग करें।
- **जब hot-path प्रदर्शन objects के पुन: उपयोग पर निर्भर करता है।** games या उच्च-throughput parsers में object pools जानबूझकर fields को reset करते हैं। उस परिवर्तनशीलता को स्थानीय और प्रलेखित रखें।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई नामित उलटा नहीं है। एक setter जोड़ना आसान है और शायद ही कभी एक नुस्खे की ज़रूरत होती है, यही ठीक कारण है कि setters जमा होते हैं। अगर आपको एक field को फिर से परिवर्तनशील बनाने की ज़रूरत है, तो एक नंगा setter जोड़ने के बजाय एक method जोड़ना पसंद करें जो business operation को नाम देता है और इसके नियमों को लागू करता है।

## संबंधित पैटर्न

- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): अंतिम state जब हर field का setter हटा दिया गया हो।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): मानों की तुलना सामग्री से होती है और उन्हें कभी उसी स्थान पर संपादित नहीं किया जाता, इसलिए उनके कोई setters नहीं होते।
- [एंटिटी](../एंटिटी/): entities समय के साथ बदलती हैं, लेकिन उनकी पहचान नहीं बदलनी चाहिए; पहले ID का setter हटाएँ।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह code smell जिसे यह refactoring कम करती है।
- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): नियंत्रित करता है कि एक field तक कैसे पहुँचा जाता है; Remove Setting Method उस पहुँच को read-only तक संकीर्ण करता है।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): आपको नामित निर्माण functions देता है जब constructor कई निश्चित मान लेता है।
- [डेटा क्लास](../डेटा-क्लास/): हर field के लिए getters और setters वाली classes अनावश्यक setters का सबसे सामान्य स्रोत हैं।
- [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/): एक object को एक मान के रूप में मानने का मतलब है इसे संशोधित करने के बजाय बदलना।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, Remove Setting Method को कवर करता है, constructor-calls-setters और निर्माण-script मामलों सहित। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Remove Setting Method”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/removeSettingMethod.html>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। Item 17, “Minimize mutability”, अपरिवर्तनीय classes के लिए नियम देता है।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। entities, जिनकी पहचान निश्चित है, को value objects से अलग करता है, जो अपरिवर्तनीय हैं।
- Alexander Shvets, “Remove Setting Method”, Refactoring.Guru। <https://refactoring.guru/remove-setting-method>
- TypeScript Handbook, “Classes”, `readonly` और private fields पर। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Immutable object”। <https://en.wikipedia.org/wiki/Immutable_object>
