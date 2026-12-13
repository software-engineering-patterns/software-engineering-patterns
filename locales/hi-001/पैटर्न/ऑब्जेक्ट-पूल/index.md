---
title: ऑब्जेक्ट पूल
slug: ऑब्जेक्ट-पूल
category: object-oriented-design
kind: pattern
summary: आरंभ किए गए, पुनः उपयोग योग्य ऑब्जेक्ट का एक सीमित सेट रखें और रिक्वेस्ट पर उन्हें उधार दें, ताकि महँगा निर्माण कभी-कभार हो और जीवित ऑब्जेक्ट की संख्या कभी एक सीमा से अधिक न हो।
aliases:
  - रिसोर्स पूल
  - पूलिंग
  - Resource Pool
  - Pooling
tags:
  - creational
  - performance
  - resource-management
related:
  - कनेक्शन-पूल
  - थ्रेड-पूल
  - फ़्लाईवेट
  - रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन
  - बल्कहेड
  - बैकप्रेशर
  - लेज़ी-इनिशियलाइज़ेशन
  - समय-से-पहले-ऑप्टिमाइज़ेशन
---
# ऑब्जेक्ट पूल

## सारांश

एक ऑब्जेक्ट पूल महँगे ऑब्जेक्ट को पहले से या पहली माँग पर बनाता है, क्लाइंट के माँगने पर एक सौंपता है, और क्लाइंट का काम पूरा होने पर उसे वापस ले लेता है ताकि अगला क्लाइंट उसका पुनः उपयोग कर सके। यह सीमित करता है कि उनमें से कितने ऑब्जेक्ट एक साथ मौजूद रहें और जब सभी उपयोग में हों तो क्लाइंट को प्रतीक्षा करवाता है, या तुरंत विफल करता है। डेटाबेस कनेक्शन पूल सबसे परिचित उदाहरण हैं, और सामान्य पैटर्न किसी भी महँगे, पुनः उपयोग योग्य, अदल-बदल योग्य संसाधन पर लागू होता है।

## अन्य नाम

रिसोर्स पूल (Resource Pool), पूलिंग (Pooling)। Mark Grand इसे *Patterns in Java* में Object Pool के रूप में सूचीबद्ध करते हैं; Michael Kircher और Prashant Jain *Pattern-Oriented Software Architecture, Volume 3* में सामान्य रूप का वर्णन Pooling के रूप में करते हैं।

## उद्देश्य

हर उपयोग के लिए एक ऑब्जेक्ट बनाने और नष्ट करने के बजाय उन ऑब्जेक्ट का पुनः उपयोग करके प्रदर्शन सुधारना और संसाधन उपयोग को नियंत्रित करना जो बनाने में महँगे हैं या संख्या में सीमित हैं।

## समस्या

एक अकाउंटिंग सर्विस एक हेडलेस ब्राउज़र चलाकर इनवॉइस PDF रेंडर करती है। हर रेंडर को एक ब्राउज़र पेज चाहिए: एक शुरू करने में लगभग 300 मिलीसेकंड और 100 MB मेमोरी लगती है, जबकि पहले से गर्म पेज पर एक इनवॉइस रेंडर करने में 40 मिलीसेकंड लगते हैं। महीने के अंत में, सर्विस झटकों में 50,000 इनवॉइस रेंडर करती है।

पहले कार्यान्वयन ने हर इनवॉइस के लिए एक पेज शुरू किया और बाद में उसे बंद कर दिया। रेंडरिंग समय पर स्टार्टअप हावी था, जिसमें से लगभग 90 प्रतिशत बर्बाद था। इससे बुरा, समवर्तिता को कुछ भी सीमित नहीं करता था: 200 समानांतर रिक्वेस्ट के एक झटके ने 200 पेज शुरू कर दिए, कंटेनर की मेमोरी ख़त्म हो गई, और ऑर्केस्ट्रेटर ने उसे मार दिया, हर प्रगति में चल रहे रेंडर को खोते हुए।

टीम ने एक साझा पेज रखने की कोशिश की। थ्रूपुट गिर गया क्योंकि रेंडर अब एक-दूसरे के पीछे कतार में लगते थे, और एक टेनेंट का इनवॉइस कभी-कभी पिछले टेनेंट के रेंडर से छूटे फ़ॉन्ट और कुकी उठा लेता था।

सर्विस को गर्म पेजों की एक छोटी, तय संख्या चाहिए, जिनमें से हर एक एक समय में एक रेंडर द्वारा उपयोग हो, उपयोगों के बीच साफ़ हो, क्रैश होने पर बदला जाए, और उन रिक्वेस्ट के लिए एक कतार जो तब आती हैं जब हर पेज व्यस्त हो।

## संदर्भ और प्रभावी कारक

- **निर्माण महँगा है।** निर्माण में प्रोसेस स्टार्टअप, नेटवर्क हैंडशेक, ऑथेंटिकेशन या बड़े एलोकेशन शामिल हैं जो ऑब्जेक्ट के उपयोग की लागत को बौना बना देते हैं।
- **ऑब्जेक्ट पुनः उपयोग योग्य और अदल-बदल योग्य हैं।** रीसेट के बाद कोई भी निष्क्रिय इंस्टेंस किसी भी क्लाइंट की समान रूप से अच्छी सेवा करता है।
- **संसाधन सीमित है।** डेटाबेस 100 कनेक्शन की अनुमति देता है, लाइसेंस 8 सीटों की, मेमोरी 4 ब्राउज़र पेजों की।
- **माँग झटकेदार है।** सीमा के बिना, चरम समय सिस्टम की क्षमता से अधिक ऑब्जेक्ट बना देते हैं।
- **पुनः उपयोग में स्टेट लीक होने का जोखिम है।** गंदा लौटाया गया ऑब्जेक्ट एक क्लाइंट का डेटा अगले को उजागर कर सकता है।
- **उधार लेने वाले लौटाना भूल जाते हैं।** हर पूल को उन क्लाइंट से बचना चाहिए जो क्रैश होते हैं, टाइम आउट होते हैं, या बस कभी नहीं छोड़ते।

## समाधान

ऑब्जेक्ट निर्माण के सामने एक पूल रखें। क्लाइंट एक ऑब्जेक्ट बनाने के बजाय पूल से उसे प्राप्त (acquire) करने को कहते हैं, और काम पूरा होने पर उसे छोड़कर (release) वापस देते हैं। पूल निष्क्रिय ऑब्जेक्ट को एक सूची में रखता है, नए केवल तब बनाता है जब वह अपनी अधिकतम सीमा से नीचे हो, और जब सब कुछ उपयोग में हो तो कॉलर को (एक टाइमआउट के साथ) प्रतीक्षा करवाता है। छोड़ने पर वह ऑब्जेक्ट को रीसेट करता है और या तो उसे सीधे प्रतीक्षारत कॉलर को सौंपता है या वापस निष्क्रिय सूची में रख देता है। सत्यापन में विफल ऑब्जेक्ट नष्ट किए जाते हैं और बदल दिए जाते हैं।

प्रतिभागी हैं:

- **पूल**: निष्क्रिय सूची, उधार दिए गए सेट, प्रतीक्षा कतार और आकार सीमा का मालिक। `acquire`, `release` और `close` उजागर करता है, और आमतौर पर एक `use(fn)` सहायक जो छोड़ने की गारंटी देता है।
- **फ़ैक्टरी**: पूल किए गए टाइप को बनाना, रीसेट करना, सत्यापित करना और नष्ट करना जानती है, ताकि पूल स्वयं सामान्य बना रहे।
- **पुनः उपयोग योग्य ऑब्जेक्ट**: महँगा, अदल-बदल योग्य संसाधन, जैसे एक कनेक्शन, पेज या बफ़र।
- **क्लाइंट**: काम की एक इकाई के लिए एक ऑब्जेक्ट उधार लेता है और उसे तुरंत लौटा देता है।

एक पूल एक कैश नहीं है। एक कैश कुंजियों को विशिष्ट वैल्यू से मैप करता है और कितने भी पाठक एक प्रविष्टि साझा कर सकते हैं; एक पूल के ऑब्जेक्ट अदल-बदल योग्य होते हैं, और हर एक एक समय में ठीक एक क्लाइंट को उधार दिया जाता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Pool
    participant F as Factory
    C->>P: acquire()
    alt idle object available and valid
        P-->>C: idle object
    else under max size
        P->>F: create()
        F-->>P: new object
        P-->>C: new object
    else pool exhausted
        P-->>P: queue caller until release or timeout
    end
    C->>C: do work
    C->>P: release(object)
    P->>F: reset(object)
    alt a caller is waiting
        P-->>C: hand object to waiting caller
    else
        P->>P: return to idle list
    end
```

क्लाइंट के दृष्टिकोण से दो कॉल हैं, acquire और release। उनके पीछे पूल तीन निर्णय लेता है: acquire पर पुनः उपयोग, निर्माण या प्रतीक्षा; और release पर रीसेट करके सौंपना, निष्क्रिय में लौटाना, या नष्ट करना। फ़ैक्टरी संसाधन-विशिष्ट हर चीज़ को अलग रखती है।

## उदाहरण

एक सामान्य, प्रॉमिस-आधारित पूल। यह कुल ऑब्जेक्ट को सीमित करता है, कॉलर को एक टाइमआउट के साथ कतार में रखता है, उधार लेने और लौटाने पर सत्यापित करता है, उपयोगों के बीच रीसेट करता है, और टूटे ऑब्जेक्ट को बदलता है ताकि प्रतीक्षा करने वाले फँसे न रहें।

```typescript
interface PoolFactory<T> {
  create(): Promise<T>;
  destroy(resource: T): Promise<void>;
  validate?(resource: T): boolean;
  reset?(resource: T): Promise<void> | void;
}

interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
}

interface Waiter<T> {
  resolve(resource: T): void;
  reject(error: unknown): void;
}

class PoolTimeoutError extends Error {
  override name = "PoolTimeoutError";
}

class PoolClosedError extends Error {
  override name = "PoolClosedError";
}

class ObjectPool<T> {
  private readonly idle: T[] = [];
  private readonly borrowed = new Set<T>();
  private readonly waiters: Waiter<T>[] = [];
  private creating = 0;
  private closed = false;

  constructor(private readonly factory: PoolFactory<T>, private readonly options: PoolOptions) {}

  async acquire(): Promise<T> {
    if (this.closed) throw new PoolClosedError("pool is closed");

    while (this.idle.length > 0) {
      const candidate = this.idle.pop()!;
      if (this.isValid(candidate)) return this.lend(candidate);
      await this.factory.destroy(candidate);
    }

    if (this.borrowed.size + this.creating < this.options.max) return this.lend(await this.createOne());

    return this.waitForRelease();
  }

  async release(resource: T): Promise<void> {
    if (!this.borrowed.delete(resource)) throw new Error("resource is not borrowed from this pool");
    try {
      await this.factory.reset?.(resource);
    } catch {
      return this.replace(resource);
    }
    if (this.closed || !this.isValid(resource)) return this.replace(resource);

    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(this.lend(resource));
    else this.idle.push(resource);
  }

  async use<R>(work: (resource: T) => Promise<R>): Promise<R> {
    const resource = await this.acquire();
    try {
      return await work(resource);
    } finally {
      await this.release(resource);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const waiter of this.waiters.splice(0)) waiter.reject(new PoolClosedError("pool is closed"));
    await Promise.all(this.idle.splice(0).map((r) => this.factory.destroy(r)));
  }

  get stats() {
    return { idle: this.idle.length, borrowed: this.borrowed.size, waiting: this.waiters.length };
  }

  private isValid(resource: T): boolean {
    return this.factory.validate?.(resource) ?? true;
  }

  private lend(resource: T): T {
    this.borrowed.add(resource);
    return resource;
  }

  private async createOne(): Promise<T> {
    this.creating++;
    try {
      return await this.factory.create();
    } finally {
      this.creating--;
    }
  }

  // Destroy a broken object; if someone is waiting, build its replacement for them.
  private async replace(resource: T): Promise<void> {
    await this.factory.destroy(resource);
    const waiter = this.closed ? undefined : this.waiters.shift();
    if (!waiter) return;
    try {
      waiter.resolve(this.lend(await this.createOne()));
    } catch (error) {
      waiter.reject(error);
    }
  }

  private waitForRelease(): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new PoolTimeoutError(`no resource free within ${this.options.acquireTimeoutMs} ms`));
      }, this.options.acquireTimeoutMs);
      const waiter: Waiter<T> = {
        resolve: (r) => { clearTimeout(timer); resolve(r); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      this.waiters.push(waiter);
    });
  }
}
```

इनवॉइस सर्विस अपने रेंडरिंग पेजों के लिए एक फ़ैक्टरी देती है और कभी सीधे एक नहीं बनाती:

```typescript
interface RenderPage {
  readonly crashed: boolean;
  render(html: string): Promise<Uint8Array>;
  clearState(): Promise<void>; // drop cookies, storage, and per-tenant fonts
  close(): Promise<void>;
}

interface Invoice {
  id: string;
  tenantId: string;
  html: string;
}

// Starts a headless browser page; roughly 300 ms and 100 MB each.
declare function openRenderPage(): Promise<RenderPage>;

const pages = new ObjectPool<RenderPage>(
  {
    create: () => openRenderPage(),
    destroy: (page) => page.close(),
    validate: (page) => !page.crashed,
    reset: (page) => page.clearState(),
  },
  { max: 4, acquireTimeoutMs: 10_000 },
);

async function renderInvoice(invoice: Invoice): Promise<Uint8Array> {
  return pages.use((page) => page.render(invoice.html));
}

declare const monthEndBatch: Invoice[];

// 500 invoices at once, never more than 4 pages alive.
const pdfs = await Promise.all(monthEndBatch.slice(0, 500).map(renderInvoice));
console.log(pdfs.length, pages.stats); // 500 { idle: 4, borrowed: 0, waiting: 0 }

// On shutdown:
await pages.close();
```

चार पेज अपनी स्टार्टअप लागत एक बार चुकाते हैं, प्रतीक्षा कतार झटकों को सोख लेती है, `clearState` टेनेंट को अलग रखता है, और एक क्रैश हुआ पेज अगले कॉलर को सौंपे जाने के बजाय बदल दिया जाता है।

## कब उपयोग करें

- ऑब्जेक्ट बनाने में महँगे हैं (प्रोसेस स्टार्टअप, TLS और ऑथेंटिकेशन हैंडशेक, बड़े नेटिव एलोकेशन) और रीसेट करने में सस्ते।
- एक बाहरी सीमा तय करती है कि कितने मौजूद हो सकते हैं: डेटाबेस कनेक्शन सीमाएँ, लाइसेंस सीटें, फ़ाइल हैंडल, GPU कॉन्टेक्स्ट।
- आपको किसी डाउनस्ट्रीम सिस्टम के विरुद्ध समवर्तिता को सीमित करना है, ताकि अतिरिक्त रिक्वेस्ट उस पर हावी होने के बजाय प्रतीक्षा करें।
- एक रियल-टाइम लूप (एक गेम, एक ऑडियो इंजन, एक विज़ुअलाइज़ेशन) कई अल्पजीवी ऑब्जेक्ट एलोकेट करता और फेंकता है, और प्रोफ़ाइलिंग दिखाती है कि गार्बेज कलेक्शन के ठहराव फ़्रेम ड्रॉप पैदा कर रहे हैं।
- पूल किए गए ऑब्जेक्ट अदल-बदल योग्य हैं और उन्हें एक ज्ञात साफ़ स्टेट में लौटाया जा सकता है।

## कब उपयोग न करें

- ऑब्जेक्ट सस्ते हैं। आधुनिक एलोकेटर और जेनरेशनल गार्बेज कलेक्टर अल्पजीवी छोटे ऑब्जेक्ट को लगभग मुफ़्त बना देते हैं; उन्हें पूल करना हिसाब-किताब और बग जोड़ता है, और अक्सर चीज़ों को धीमा करता है। यह पारंपरिक [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/) है।
- ऑब्जेक्ट को विश्वसनीय रूप से रीसेट नहीं किया जा सकता। पुरानी स्टेट ढोने वाले ऑब्जेक्ट का पुनः उपयोग करना एक संभावित शुद्धता और सुरक्षा बग है।
- एक परिपक्व लाइब्रेरी पहले से आपके लिए संसाधन को पूल करती है। अपना लिखने के बजाय अपने डेटाबेस ड्राइवर के [कनेक्शन पूल](../कनेक्शन-पूल/) या अपने प्लेटफ़ॉर्म के [थ्रेड पूल](../थ्रेड-पूल/) का उपयोग करें।
- आप एक अपरिवर्तनीय ऑब्जेक्ट को एक साथ कई क्लाइंट के बीच साझा करना चाहते हैं। वह [फ़्लाईवेट](../फ़्लाईवेट/) है; एक पूल परिवर्तनशील ऑब्जेक्ट का विशेष उपयोग देता है।
- आपको कुंजी से खोजी जाने वाली वैल्यू चाहिए। वह एक कैश है, पूल नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निर्माण लागत एक बार चुकाई जाती है और कई उपयोगों में बँट जाती है | क्लाइंट को विश्वसनीय रूप से छोड़ना होता है; एक लीक अंततः पूल को ख़ाली कर देता है |
| एक कड़ी सीमा मेमोरी और डाउनस्ट्रीम सिस्टम की रक्षा करती है | लोड के तहत एक मुक्त ऑब्जेक्ट की प्रतीक्षा विलंबता जोड़ती है |
| झटके प्रोसेस को क्रैश करने के बजाय एक कतार द्वारा सोख लिए जाते हैं | अगर रीसेट अधूरा हो तो गंदे ऑब्जेक्ट क्लाइंट के बीच डेटा लीक कर सकते हैं |
| कम एलोकेशन गार्बेज कलेक्शन का दबाव घटाते हैं | निष्क्रिय ऑब्जेक्ट अप्रयुक्त होने पर भी मेमोरी और रिमोट संसाधन रोके रहते हैं |
| स्वास्थ्य जाँच, मेट्रिक्स और सीमाएँ जोड़ने के लिए एक जगह | आकार तय करना कठिन है: बहुत छोटा थ्रूपुट को दबाता है, बहुत बड़ा सीमा को निरर्थक बनाता है |

केंद्रीय तनाव पुनः उपयोग बनाम अलगाव है। पूल का हर लाभ समय के साथ एक ही ऑब्जेक्ट को अलग-अलग क्लाइंट को सौंपने से आता है, और हर पूल बग भी उसी तथ्य से आता है: लीक हुई स्टेट, लीक हुए ऑब्जेक्ट, या आगे बढ़ाया गया एक टूटा ऑब्जेक्ट। केवल तब पूल करें जब निर्माण प्रमाणित रूप से महँगा हो या संसाधन बाहरी रूप से सीमित हो, रीसेट लॉजिक को फ़ैक्टरी में रखें जहाँ उसे छोड़ा न जा सके, और एक `use` सहायक से छोड़ने को स्वचालित बनाएँ ताकि किसी क्लाइंट को उसे याद न रखना पड़े।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **छोड़ने को स्वचालित बनाएँ।** `try`/`finally` के साथ एक `use(fn)` सहायक उजागर करें, या एक ऐसा हैंडल लौटाएँ जो TypeScript के `await using` डिक्लेरेशन और `Symbol.asyncDispose` के साथ काम करे। यह उधार लेने पर लागू [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/) है।
- **प्राप्ति पर हमेशा टाइमआउट रखें।** एक असीमित प्रतीक्षा एक लीक को एक हैंग में बदल देती है। एक स्पष्ट एरर के साथ तुरंत विफल हों, और उस एरर को कॉलर के लिए [बैकप्रेशर](../बैकप्रेशर/) का संकेत मानें।
- **केवल लौटाने पर नहीं, उधार लेने पर भी सत्यापित करें।** रिमोट कनेक्शन निष्क्रिय रहते हुए मर जाते हैं। उधार लेने पर सस्ते में जाँचें, और जो ऑब्जेक्ट बुरी तरह पुराने होते हैं उनके लिए एक आवधिक निष्क्रिय जाँच या अधिकतम जीवनकाल चलाएँ।
- **माप से आकार तय करें।** बाहरी सीमा और डाउनस्ट्रीम सिस्टम की क्षमता से शुरू करें, आने वाली रिक्वेस्ट की संख्या से नहीं। डेटाबेस के लिए, एक छोटा पूल अक्सर एक बड़े से बेहतर प्रदर्शन करता है क्योंकि डेटाबेस के अपने कोर सीमित होते हैं।
- **हर निर्भरता के लिए अलग पूल।** हर डाउनस्ट्रीम सिस्टम के लिए एक पूल एक धीमी निर्भरता को दूसरों के संसाधन ख़त्म करने से रोकता है, जो [बल्कहेड](../बल्कहेड/) पैटर्न है।
- **आलस्य से बनाएँ या उत्सुकता से गर्म करें।** उदाहरण माँग पर बनाता है, जो [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/) है। स्टार्टअप पर ऑब्जेक्ट की एक न्यूनतम संख्या को पहले से गर्म करना धीमे बूट की क़ीमत पर पहली-रिक्वेस्ट की विलंबता हटा देता है।
- **लीक पकड़ें।** acquire के समय स्टैक या रिक्वेस्ट आइडेंटिफ़ायर दर्ज करें और एक सीमा से अधिक समय तक रखे गए ऑब्जेक्ट को लॉग करें। अधिकांश प्रोडक्शन पूल इसे “leak detection” सेटिंग के रूप में देते हैं।
- **मेट्रिक्स उजागर करें।** निष्क्रिय, उधार दिए गए, प्रतीक्षारत, प्रतीक्षा समय और निर्माण विफलताएँ आपको बताती हैं कि कब पूल बहुत छोटा है या कोई निर्भरता अस्वस्थ है।

## ज्ञात उपयोग

- Java के लिए HikariCP और node-postgres में `Pool` क्लास जैसे डेटाबेस कनेक्शन पूल।
- पुनः उपयोग योग्य बफ़र के लिए .NET का `ArrayPool<T>` और ASP.NET Core में सामान्य ऑब्जेक्ट के लिए `Microsoft.Extensions.ObjectPool`।
- Go का `sync.Pool`, अस्थायी ऑब्जेक्ट का एक पूल जिसे गार्बेज कलेक्टर किसी भी समय ख़ाली कर सकता है, मानक लाइब्रेरी में बफ़र के लिए उपयोग होता है।
- Apache Commons Pool, कई कनेक्शन पूल के पीछे की सामान्य Java पूलिंग लाइब्रेरी।
- गेम इंजन गेमप्ले के दौरान एलोकेशन से बचने के लिए गोलियाँ, कण और दुश्मन पूल करते हैं, जैसा Robert Nystrom की *Game Programming Patterns* में वर्णित है।

## संबंधित पैटर्न

- [कनेक्शन पूल](../कनेक्शन-पूल/): सबसे आम विशेषीकरण, डेटाबेस और नेटवर्क कनेक्शन के लिए।
- [थ्रेड पूल](../थ्रेड-पूल/): वर्कर को पूल करता है और एक टास्क कतार जोड़ता है; आप एक ऑब्जेक्ट उधार लेने के बजाय काम सौंपते हैं।
- [फ़्लाईवेट](../फ़्लाईवेट/): अपरिवर्तनीय ऑब्जेक्ट को एक साथ कई क्लाइंट के बीच साझा करता है; एक पूल परिवर्तनशील ऑब्जेक्ट को एक समय में एक क्लाइंट को उधार देता है।
- [रिसोर्स एक्विज़िशन इज़ इनिशियलाइज़ेशन](../रिसोर्स-एक्विज़िशन-इज़-इनिशियलाइज़ेशन/): छोड़ने को स्कोप से बाँधता है ताकि उधार लेने वाले उसे भूल न सकें।
- [बल्कहेड](../बल्कहेड/): निर्भरताओं के बीच विफलताओं को अलग करने के लिए अलग, सीमित पूल का उपयोग करता है।
- [बैकप्रेशर](../बैकप्रेशर/): एक ख़ाली हुआ पूल अपस्ट्रीम कॉलर के लिए एक स्वाभाविक बैकप्रेशर संकेत है।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): पूल अक्सर अपने सदस्यों को अधिकतम तक आलस्य से बनाते हैं।
- [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/): बिना माप के सस्ते ऑब्जेक्ट को पूल करने का जाल।

## संदर्भ और आगे पढ़ने के लिए

- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998। Object Pool को एक निर्माण-संबंधी पैटर्न के रूप में सूचीबद्ध करती है।
- Michael Kircher और Prashant Jain, *Pattern-Oriented Software Architecture, Volume 3: Patterns for Resource Management*, Wiley, 2004। Lazy Acquisition, Eager Acquisition, Leasing और Evictor के साथ Pooling का वर्णन करती है।
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, “Object Pool”। <https://gameprogrammingpatterns.com/object-pool.html>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। आइटम 6, “Avoid creating unnecessary objects”, हल्के ऑब्जेक्ट को पूल करने के विरुद्ध चेतावनी देता है।
- Microsoft, “Object reuse with ObjectPool in ASP.NET Core”। <https://learn.microsoft.com/en-us/aspnet/core/performance/objectpool>
- Microsoft, `ArrayPool<T>` क्लास रेफ़रेंस। <https://learn.microsoft.com/en-us/dotnet/api/system.buffers.arraypool-1>
- Go मानक लाइब्रेरी, `sync.Pool` दस्तावेज़। <https://pkg.go.dev/sync#Pool>
- HikariCP प्रोजेक्ट और उसका विकी लेख “About Pool Sizing”। <https://github.com/brettwooldridge/HikariCP>
- Wikipedia, “Object pool pattern”। <https://en.wikipedia.org/wiki/Object_pool_pattern>
