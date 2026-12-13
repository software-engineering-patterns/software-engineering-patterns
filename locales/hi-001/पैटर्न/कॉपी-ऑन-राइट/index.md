---
title: कॉपी-ऑन-राइट
slug: कॉपी-ऑन-राइट
category: concurrency
kind: pattern
summary: कई पाठकों को कुछ डेटा की एक प्रति साझा करने दें, और एक निजी प्रति केवल उस क्षण बनाएँ जब किसी को उसे बदलने की ज़रूरत हो।
aliases:
  - कॉपी-ऑन-राइट
  - लिखने-पर-प्रतिलिपि
  - काउ
  - अंतर्निहित साझाकरण
  - आलसी प्रतिलिपि
  - Copy-on-Write
  - COW
  - Implicit sharing
  - Lazy copy
tags:
  - concurrency
  - immutability
  - performance
  - memory
related:
  - अपरिवर्तनीय-ऑब्जेक्ट
  - रीड-राइट-लॉक
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - सॉफ़्टवेयर-ट्रांज़ैक्शनल-मेमोरी
  - प्रोटोटाइप
  - फ़्लाईवेट
  - लेज़ी-इनिशियलाइज़ेशन
---
# कॉपी-ऑन-राइट

## सारांश

लिखने-पर-प्रतिलिपि (COW) कई स्वामियों को कुछ डेटा की एक प्रति तब तक साझा करने देती है जब तक वे उसे केवल पढ़ते हैं। डेटा बदलना चाहने वाला पहला स्वामी अपनी निजी प्रति पाता है, उसे बदलता है, और बाक़ी सबको मूल देखते छोड़ता है। प्रतियों की लागत तब तक कुछ नहीं जब तक एक write न हो, और पाठक कभी एक आधा-पूरा बदलाव नहीं देखते।

## अन्य नाम

काउ (COW), अंतर्निहित साझाकरण (implicit sharing; Qt नाम), आलसी प्रतिलिपि (lazy copy)। जब प्रति एक लेखक द्वारा बनाई जाती है और फिर एक अकेले संदर्भ को बदलकर प्रकाशित की जाती है, तो तकनीक को अक्सर “copy-on-write publication” या “read-copy-update” कहा जाता है, हालाँकि Linux kernel में Read-Copy-Update (RCU) पुराने versions को पुनः प्राप्त करने के अपने नियमों के साथ एक अधिक विशेषीकृत संबंधी है।

## उद्देश्य

प्रतिलिपि को उसकी ज़रूरत होने तक टालकर सस्ता बनाएँ, और यह गारंटी देकर कि एक पाठक के पास जो डेटा है वह कभी in place संशोधित नहीं होता, बिना locks के पढ़ना सुरक्षित बनाएँ।

## समस्या

एक ऑर्डर सर्विस की कल्पना करें जो “ऑर्डर दिया गया” इवेंट के लिए listeners की एक सूची रखती है: एक fraud checker, एक email भेजने वाला, एक analytics recorder। एक इवेंट भेजना सूची पर चलता है और बारी-बारी से हर listener की प्रतीक्षा करता है। इस बीच, एक feature-flag बदलाव एक नए listener की सदस्यता ले सकता है, और तीन बार विफल होने वाला एक listener स्वयं की सदस्यता रद्द करता है।

एक सादे परिवर्तनशील array के साथ, वे दो गतिविधियाँ टकराती हैं। dispatcher `for (const listener of listeners)` के आधे रास्ते पर है जब एक `await` नियंत्रण सौंपता है, एक अलग request `unsubscribe` कॉल करता है, और array लूप के नीचे खिसकता है। एक listener छूट जाता है, या दूसरा दो बार चलता है। एक multithreaded भाषा में वही कोड एक `ConcurrentModificationException` फेंक सकता है या memory दूषित कर सकता है। हर पहुँच को एक lock में लपेटना सहीपन ठीक करता है, लेकिन अब हर dispatch, जो प्रति सेकंड हज़ारों बार होता है, ऐसे समन्वय के लिए भुगतान करता है जिसकी ज़रूरत केवल तब है जब सूची बदलती है, जो दिन में कुछ बार होता है।

एक दूसरी, संबंधित समस्या value types में दिखती है। एक shopping cart सर्विस एक cart का clone बनाती है ताकि एक ग्राहक “अगर मैं यह coupon जोड़ूँ तो” पूर्वावलोकन आज़मा सके। अधिकांश पूर्वावलोकन अपरिवर्तित फेंक दिए जाते हैं। हर पूर्वावलोकन के लिए एक 200-पंक्ति cart की गहरी प्रतिलिपि उन प्रतियों पर memory और समय बर्बाद करती है जिनमें कोई नहीं लिखता।

दोनों समस्याएँ एक आकार साझा करती हैं: reads बार-बार होते हैं, writes दुर्लभ हैं, और जिस लागत से आप बचना चाहते हैं वह हर read पर writes के लिए भुगतान करना है।

## संदर्भ और प्रभावी कारक

- **reads writes से बहुत अधिक हैं।** listener सूचियाँ, routing tables, कॉन्फ़िगरेशन, और feature flags हर request पर पढ़े जाते हैं और शायद ही बदलते हैं।
- **पाठक एक स्थिर दृश्य चाहते हैं।** डेटा पर पुनरावृत्ति करने वाले एक पाठक को, संभवतः `await` बिंदुओं या thread बदलावों के पार, शुरू से अंत तक एक सुसंगत version देखना चाहिए।
- **read पथ पर locks महँगे हैं।** वे latency, विवाद, और [deadlock](https://en.wikipedia.org/wiki/Deadlock) का जोखिम जोड़ते हैं।
- **प्रतियाँ महँगी हैं जब वे बड़ी या बार-बार हों।** हर clone पर प्रतिलिपि काम बर्बाद करती है अगर अधिकांश clones कभी संशोधित नहीं होते।
- **memory सीमित है।** एक ही डेटा के कई जीवित versions सह-अस्तित्व में रह सकते हैं जबकि पुराने पाठक पूरा करते हैं।
- **लेखकों को एक-दूसरे के बदलाव नहीं खोने चाहिए।** एक ही मूल की प्रतिलिपि बनाकर स्वतंत्र रूप से प्रकाशित करने वाले दो लेखक एक-दूसरे को अधिलेखित कर सकते हैं।

## समाधान

डेटा के एक टुकड़े की पहचान को उसके भंडारण से अलग करें, और कभी ऐसे भंडारण को न बदलें जिसे कोई और देख रहा हो।

दो सामान्य रूप हैं।

**साझा भंडारण पर आलसी प्रतिलिपि।** एक clone मूल का भंडारण साझा करता है और एक साझा गिनती बढ़ाता है। हर संशोधित करने वाला ऑपरेशन पहले पूछता है “क्या मैं इस भंडारण का एकमात्र स्वामी हूँ?” अगर हाँ, तो यह in place बदलता है। अगर नहीं, तो यह भंडारण की प्रतिलिपि बनाता है, पुराने का अपना हिस्सा छोड़ता है, और ताज़ा प्रति को बदलता है। यही तरीक़ा है जिससे [`fork()`](https://en.wikipedia.org/wiki/Fork_(system_call)) parent और child प्रक्रियाओं के बीच memory pages साझा करता है, Swift arrays और Qt containers व्यवहार करते हैं, और Rust का `Cow` type काम करता है।

**प्रतिलिपि बनाएँ और प्रकाशित करें।** पाठक वर्तमान version का एक संदर्भ पकड़ते हैं और जब तक चाहें उसका उपयोग करते हैं। एक लेखक वर्तमान version की प्रतिलिपि बनाता है, प्रति को संशोधित करता है, और संदर्भ को परमाणु रूप से बदलता है। पहले से पुराना version पकड़े पाठक उसे रखते हैं; नए पाठक नया देखते हैं। Java का `CopyOnWriteArrayList` इसी तरह काम करता है।

प्रतिभागी हैं:

- **भंडारण**: वास्तविक bytes, array, या पेड़। एक बार साझा होने पर, इसे read-only माना जाता है।
- **Handle**: जो clients रखते हैं। यह भंडारण की ओर इशारा करता है और जानता है कि क्या वह उसका अनन्य स्वामी है।
- **साझा ट्रैकिंग**: रूप के आधार पर एक संदर्भ गिनती, एक स्वामित्व flag, या garbage collector।
- **प्रकाशन बिंदु**: प्रतिलिपि-और-प्रकाशन रूप में, वह अकेला संदर्भ जिसे लेखक बदलते हैं और पाठक load करते हैं।

लिखने-पर-प्रतिलिपि [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) पैटर्न से निकटता से संबंधित है। एक अपरिवर्तनीय object कभी नहीं बदलता; एक लिखने-पर-प्रतिलिपि handle अपने स्वामी को परिवर्तनशील दिखता है जबकि नीचे का भंडारण साझा होने पर अपरिवर्तनीय की तरह व्यवहार करता है।

## संरचना

```mermaid
sequenceDiagram
    participant A as Handle A
    participant B as Handle B
    participant S1 as Storage v1
    participant S2 as Storage v2
    A->>S1: owns (refs = 1)
    B->>S1: clone shares storage (refs = 2)
    A->>S1: read (no copy)
    B->>S1: write requested, refs > 1
    B->>S2: copy v1 into v2, mutate v2
    B-->>S1: release share (refs = 1)
    A->>S1: write in place (sole owner)
```

Handle A version 1 के एकमात्र स्वामी के रूप में शुरू होता है। clone बनाना Handle B बनाता है, जो उसी भंडारण की ओर इशारा करता है, इसलिए clone की लागत एक counter वृद्धि है। किसी भी handle के ज़रिए reads सीधे साझा भंडारण को छूते हैं। जब B लिखना चाहता है, तो वह देखता है कि कोई और भंडारण साझा करता है, इसलिए वह प्रतिलिपि बनाता है, अपना हिस्सा छोड़ता है, और अपनी निजी प्रति में लिखता है। A अब फिर से एकमात्र स्वामी है, इसलिए उसका अगला write बिना किसी प्रतिलिपि के in place होता है।

## उदाहरण

पहला उदाहरण समस्या से listener registry है, प्रतिलिपि-और-प्रकाशन का उपयोग करते हुए। JavaScript में, एक “write” और एक “read” कभी शाब्दिक रूप से एक ही क्षण में नहीं चलते, लेकिन पुनरावृत्ति के बीच में एक `await` ठीक वह interleaving बनाता है जो भोले कोड को तोड़ती है।

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

type Listener = (event: OrderPlaced) => Promise<void>;

export class OrderEventBus {
  // Every published version is frozen and never mutated again.
  private listeners: readonly Listener[] = Object.freeze([]);

  subscribe(listener: Listener): () => void {
    this.listeners = Object.freeze([...this.listeners, listener]);
    return () => this.unsubscribe(listener);
  }

  unsubscribe(listener: Listener): void {
    const next = this.listeners.filter((l) => l !== listener);
    if (next.length !== this.listeners.length) this.listeners = Object.freeze(next);
  }

  async publish(event: OrderPlaced): Promise<void> {
    const snapshot = this.listeners; // one stable version for this dispatch
    for (const listener of snapshot) {
      try {
        await listener(event);
      } catch (error) {
        console.error("order listener failed", { orderId: event.orderId, error });
      }
    }
  }
}

const bus = new OrderEventBus();
let fraudFailures = 0;

const stopFraudCheck = bus.subscribe(async (event) => {
  const ok = await checkFraud(event);
  if (!ok && ++fraudFailures >= 3) stopFraudCheck(); // safe during dispatch
});
bus.subscribe(async (event) => sendConfirmationEmail(event.customerId, event.orderId));

await bus.publish({ orderId: "ord_1042", customerId: "cus_77", totalCents: 12_950 });

declare function checkFraud(event: OrderPlaced): Promise<boolean>;
declare function sendConfirmationEmail(customerId: string, orderId: string): Promise<void>;
```

दूसरा उदाहरण आलसी रूप है: एक cart पंक्ति collection जिसके clones बदले जाने तक मुफ़्त हैं। JavaScript में नियतात्मक destructors के बजाय एक garbage collector है, इसलिए साझा गिनती केवल तब घटती है जब एक साझेदार प्रतिलिपि बनाकर दूर जाता है। यह पर्याप्त अच्छा है: सबसे बुरे में, एक clone अपरिवर्तित फेंके जाने के बाद एक अतिरिक्त प्रतिलिपि होती है।

```typescript
class SharedStorage<T> {
  refs = 1;
  constructor(public readonly items: T[]) {}
}

export class CowList<T> implements Iterable<T> {
  private constructor(private storage: SharedStorage<T>) {}

  static from<T>(items: Iterable<T>): CowList<T> {
    return new CowList(new SharedStorage([...items]));
  }

  clone(): CowList<T> {
    this.storage.refs++;
    return new CowList(this.storage); // O(1): no items copied
  }

  get length(): number {
    return this.storage.items.length;
  }

  at(index: number): T | undefined {
    return this.storage.items.at(index);
  }

  [Symbol.iterator](): Iterator<T> {
    return this.storage.items[Symbol.iterator]();
  }

  push(item: T): void {
    this.writable().push(item);
  }

  update(index: number, change: (item: T) => T): void {
    const items = this.writable();
    if (index < 0 || index >= items.length) throw new RangeError(`no line at ${index}`);
    items[index] = change(items[index]!);
  }

  private writable(): T[] {
    if (this.storage.refs > 1) {
      this.storage.refs--; // give up our share of the old storage
      this.storage = new SharedStorage(this.storage.items.slice());
    }
    return this.storage.items;
  }
}

interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const cart = CowList.from<CartLine>([
  { sku: "KB-101", quantity: 1, unitPriceCents: 8_900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2_450 },
]);

const preview = cart.clone(); // shares storage
preview.update(0, (line) => ({ ...line, unitPriceCents: Math.round(line.unitPriceCents * 0.9) }));

console.log(cart.at(0)?.unitPriceCents);    // 8900: original untouched
console.log(preview.at(0)?.unitPriceCents); // 8010: preview has its own copy
```

ध्यान दें कि पंक्ति objects बदले जाते हैं, कभी संशोधित नहीं। एक लिखने-पर-प्रतिलिपि container केवल अपनी संरचना की रक्षा करता है; अगर `update` सीधे `line.unitPriceCents` को संशोधित करता, तो मूल cart साझा object के ज़रिए बदलाव देखता।

## कब उपयोग करें

- डेटा लिखे जाने से कहीं अधिक बार पढ़ा जाता है, जैसे listener सूचियाँ, routing tables, अनुमति समूह, और कॉन्फ़िगरेशन snapshots।
- पाठकों को पुनरावृत्ति, `await` बिंदुओं, या लंबी गणनाओं के पार एक सुसंगत दृश्य चाहिए, और उन्हें लेखकों को रोकना या उनके द्वारा रोका नहीं जाना चाहिए।
- आप अक्सर मानों के clones बनाते हैं और अधिकांश clones कभी संशोधित नहीं होते, जैसे पूर्वावलोकन, undo checkpoints, और प्रक्रिया forks।
- डेटा इतना छोटा, या संरचित है कि हर write पर उसकी प्रतिलिपि वहन योग्य है।
- आप उत्सुक प्रतियों के लिए भुगतान किए बिना value अर्थ (असाइनमेंट एक प्रतिलिपि की तरह व्यवहार करता है) चाहते हैं।

## कब उपयोग न करें

- writes बार-बार होते हैं। हर insert पर एक 10,000-तत्व array की प्रतिलिपि एक O(1) ऑपरेशन को O(n) में बदलती है और garbage collector को भर देती है।
- डेटा बड़ा है और writes बिखरे हैं। एक पूरे-collection प्रतिलिपि के बजाय संरचनात्मक साझाकरण वाली एक [persistent data structure](https://en.wikipedia.org/wiki/Persistent_data_structure) उपयोग करें, जो केवल बदला पथ कॉपी करती है।
- लेखकों को read-modify-write लॉजिक पर एक-दूसरे के साथ समन्वय करना होगा। लिखने-पर-प्रतिलिपि पाठकों को सुरक्षित रखती है लेकिन दो लेखकों को एक-दूसरे के अपडेट खोने से रोकने के लिए कुछ नहीं करती; आपको [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) या लेखकों के चारों ओर एक lock चाहिए।
- पाठकों को हमेशा सबसे नवीनतम मान देखना होगा। लिखने-पर-प्रतिलिपि पाठक वैध रूप से एक थोड़े बासी snapshot पर कार्य कर सकते हैं।
- तत्व versions के बीच साझा परिवर्तनशील objects हैं। container प्रतिलिपि उथली है, इसलिए पैटर्न अलगाव की एक झूठी भावना देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक स्थिर snapshot के साथ lock-मुक्त, wait-मुक्त reads | हर write एक प्रतिलिपि के लिए भुगतान करता है, सपाट collections के लिए O(n) |
| clones लिखे जाने तक O(1) हैं | कई versions एक साथ जीवित हो सकते हैं, चरम memory बढ़ाते हुए |
| पाठक और लेखक कभी एक-दूसरे को नहीं रोकते | पाठक बासी डेटा पर कार्य कर सकते हैं |
| तर्क करना सरल: साझा भंडारण कभी संशोधित नहीं होता | समवर्ती लेखकों को अभी भी अपना समन्वय चाहिए |
| value अर्थ और undo के लिए स्वाभाविक फ़िट | उथली प्रतियाँ साझा तत्वों के ज़रिए संशोधन लीक करती हैं |

केंद्रीय तनाव read लागत और write लागत के बीच है। लिखने-पर-प्रतिलिपि सारे समन्वय और प्रतिलिपि को लेखकों पर धकेलकर reads को जितना सस्ता संभव हो बनाती है। यह एक उत्कृष्ट सौदा है जब writes दुर्लभ हों और एक भयानक जब वे सामान्य हों। प्रतिबद्ध होने से पहले read-से-write अनुपात और डेटा का आकार मापें। अगर writes बार-बार हैं लेकिन पाठकों को अभी भी snapshots चाहिए, तो संरचनात्मक साझाकरण पर विचार करें, या एक [रीड-राइट लॉक](../रीड-राइट-लॉक/), जो पाठकों को समानांतर में आगे बढ़ने देता है लेकिन एक लेखक के lock पकड़े रहते उन्हें प्रतीक्षा कराता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **परमाणु रूप से प्रकाशित करें।** multithreaded runtimes में संदर्भ बदलाव परमाणु होना चाहिए और पूरी तरह बनी प्रति को प्रकाशित करना चाहिए, उदाहरण के लिए Java में एक `volatile` field या C++ और Rust में एक atomic pointer के ज़रिए। JavaScript में एक सादा असाइनमेंट पर्याप्त है क्योंकि `await` बिंदुओं के बीच का कोड बिना रुकावट के चलता है।
- **लेखकों को क्रमबद्ध करें।** दो लेखक जो दोनों version 5 पढ़ते हैं, उसकी प्रतिलिपि बनाते हैं, और प्रकाशित करते हैं, चुपचाप एक बदलाव गिरा देंगे। write पथ को एक mutex, एक compare-and-swap लूप, या एक एकल लेखक task से सुरक्षित करें।
- **प्रकाशित versions को फ़्रीज़ करें।** development में `Object.freeze` उस कोड को पकड़ता है जो दुर्घटनावश एक साझा snapshot को संशोधित करता है। TypeScript के `readonly` arrays इसे compile time पर पकड़ते हैं।
- **अद्वितीयता जाँच जानें।** संदर्भ गिनती के साथ, “क्या मैं एकमात्र स्वामी हूँ?” एक counter जाँच है (Swift का `isKnownUniquelyReferenced`, C++ का `use_count`)। garbage collection के साथ आप नहीं जान सकते, इसलिए आप साझाकरण को स्पष्ट रूप से ट्रैक करते हैं, जैसा उदाहरण करता है।
- **लंबे पाठकों के तहत memory देखें।** एक पाठक जो मिनटों तक एक snapshot रखता है वह पूरे version को जीवित रखता है। kernels और डेटाबेसों में, पुराने versions को पुनः प्राप्त करना डिज़ाइन का कठिन हिस्सा है।
- **interleavings टेस्ट करें।** ऐसे tests लिखें जो dispatch के दौरान सदस्यता रद्द करें और assert करें कि snapshot में हर listener ठीक एक बार चला।

## ज्ञात उपयोग

- यूनिक्स और लिनक्स `fork()` parent के memory pages को child के साथ साझा करता है और एक page की प्रतिलिपि केवल तब बनाता है जब कोई भी प्रक्रिया उसमें लिखती है।
- जावा के `java.util.concurrent` में `CopyOnWriteArrayList` और `CopyOnWriteArraySet` हर संशोधन पर backing array की प्रतिलिपि बनाते हैं और iterators को एक snapshot देते हैं।
- स्विफ़्ट की मानक library arrays, dictionaries, और strings value अर्थ के लिए लिखने-पर-प्रतिलिपि उपयोग करती है।
- क्यूटी की container classes और `QString` अंतर्निहित साझाकरण उपयोग करती हैं।
- रस्ट का `std::borrow::Cow` या तो उधार या स्वामित्व वाला डेटा रखता है और केवल तब clone करता है जब परिवर्तनशील पहुँच माँगी जाए।
- ज़ेडएफ़एस और बीटीआरएफ़एस जैसे लिखने-पर-प्रतिलिपि file systems कभी जीवित blocks को अधिलेखित नहीं करते, जो snapshots को सस्ता बनाता है।
- इमर, एक JavaScript library, आपको एक draft के विरुद्ध संशोधित करने वाला कोड लिखने देती है और संरचनात्मक साझाकरण के साथ एक नई अपरिवर्तनीय स्थिति उत्पन्न करती है।

## संबंधित पैटर्न

- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): एक साझा लिखने-पर-प्रतिलिपि handle के पीछे का भंडारण प्रभावी रूप से अपरिवर्तनीय है; लिखने-पर-प्रतिलिपि ऊपर सस्ता, स्वामी-स्थानीय संशोधन जोड़ती है।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): read-भारी डेटा के लिए एक विकल्प जो प्रतियों से बचता है लेकिन पाठकों को लेखकों की प्रतीक्षा कराता है।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): सामान्य साथी जो नए versions प्रकाशित करते समय समवर्ती लेखकों को एक-दूसरे को अधिलेखित करने से रोकता है।
- [सॉफ़्टवेयर ट्रांज़ैक्शनल मेमोरी](../सॉफ़्टवेयर-ट्रांज़ैक्शनल-मेमोरी/): “एक निजी version पर काम करें, फिर प्रकाशित करें” को एक साथ कई संदर्भों तक सामान्यीकृत करता है।
- [प्रोटोटाइप](../प्रोटोटाइप/): clone बनाकर objects बनाता है; लिखने-पर-प्रतिलिपि उन clones को सस्ता बनाती है जब वे शायद ही बदलते हैं।
- [फ़्लाईवेट](../फ़्लाईवेट/): भी कई स्वामियों के बीच स्थिति साझा करता है, लेकिन साझा स्थिति आंतरिक है और कभी नहीं बदलती।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): पहले उपयोग तक कुछ बनाना टालता है, जैसे लिखने-पर-प्रतिलिपि पहले write तक प्रतिलिपि टालती है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Copy-on-write”। <https://en.wikipedia.org/wiki/Copy-on-write>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। copy-on-write collections और सुरक्षित प्रकाशन पर चर्चा करती है।
- Oracle, Java SE 21 API दस्तावेज़ीकरण, “CopyOnWriteArrayList”। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CopyOnWriteArrayList.html>
- Rust मानक library दस्तावेज़ीकरण, “Cow”। <https://doc.rust-lang.org/std/borrow/enum.Cow.html>
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998। संरचनात्मक साझाकरण वाली persistent संरचनाओं का मानक विवेचन।
- Immer दस्तावेज़ीकरण। <https://immerjs.github.io/immer/>
- Wikipedia, “Persistent data structure”। <https://en.wikipedia.org/wiki/Persistent_data_structure>
- Wikipedia, “fork (system call)”। <https://en.wikipedia.org/wiki/Fork_(system_call)>
