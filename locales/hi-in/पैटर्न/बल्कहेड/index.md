---
title: बल्कहेड
slug: बल्कहेड
category: resilience
kind: pattern
summary: संसाधनों को अलग pools में बाँटें ताकि सिस्टम के एक हिस्से में एक विफलता या अधिभार वे संसाधन न खा सके जिनकी हर दूसरे हिस्से को ज़रूरत है।
aliases:
  - बल्कहेड
  - जलरोधी दीवार
  - Bulkhead
  - Resource isolation
  - Compartmentalization
tags:
  - fault-tolerance
  - isolation
  - concurrency
  - distributed-systems
related:
  - सर्किट-ब्रेकर
  - टाइमआउट
  - शफ़ल-शार्डिंग
  - सेल-आधारित-आर्किटेक्चर
  - लोड-शेडिंग
  - थ्रेड-पूल
  - थ्रॉटलिंग
  - फ़ॉलबैक
---
# बल्कहेड

## सारांश

एक bulkhead एक साझा संसाधन (threads, connections, समवर्तिता slots, पूरे सर्विस instances) को अलग कक्षों में विभाजित करता है, हर एक एक निर्भरता, कार्यभार, या tenant के लिए आरक्षित। जब एक कक्ष में बाढ़ आती है, तो दूसरे काम करते रहते हैं। नाम जहाज़ों से आता है, जिनके पतवार जलरोधी दीवारों से बँटे होते हैं ताकि एक अकेला छेद जहाज़ को न डुबोए।

## अन्य नाम

संसाधन अलगाव (resource isolation), कक्षीकरण (compartmentalization)। infrastructure स्तर पर, संबंधित विचार “cells” और “shuffle sharding” नामों से जाने जाते हैं।

## उद्देश्य

एक विफल होती निर्भरता या एक दुर्व्यवहार करने वाले कार्यभार के विस्फोट दायरे को सीमित करें उसे संसाधनों का एक निश्चित, सीमित हिस्सा देकर, ताकि बाक़ी सिस्टम अपनी ज़रूरत की क्षमता रखे।

## समस्या

आपकी checkout सर्विस तीन प्रकार की बाहरी कॉलें संभालती है: एक भुगतान प्रदाता के ज़रिए card से शुल्क लेना, इन्वेंटरी सर्विस में स्टॉक आरक्षित करना, और एक recommendation सर्विस से “आपको यह भी पसंद आ सकता है” सुझाव लाना। तीनों 100 connections के pool वाला एक साझा HTTP client उपयोग करते हैं, और सर्विस सीमित memory के साथ एक अकेले event loop पर चलती है।

एक शाम recommendation सर्विस धीमी हो जाती है: जो responses आमतौर पर 40 मिलीसेकंड लेते हैं अब 4 सेकंड लेते हैं। recommendations हर checkout पेज पर हैं, इसलिए सेकंडों के भीतर लगभग सभी 100 connections अपने 4-सेकंड उत्तरों की प्रतीक्षा करती recommendation कॉलों द्वारा पकड़े हैं। भुगतान और इन्वेंटरी कॉलें एक ख़ाली connection के लिए उनके पीछे कतार में लगती हैं। checkout latency storefront के timeout से ऊपर चढ़ती है, और ग्राहक भुगतान नहीं कर सकते। एक सजावटी सुविधा ने राजस्व गिरा दिया।

timeouts मदद करते हैं, लेकिन इसे हल नहीं करते। 1-सेकंड timeout के साथ भी, प्रति सेकंड 200 recommendation requests पर अकेले recommendation कॉलों को लगभग 200 समवर्ती connections चाहिए ([Little's law](https://en.wikipedia.org/wiki/Little%27s_law): समवर्तिता बराबर आगमन दर गुणा सिस्टम में समय)। साझा pool वह अकेला बिंदु है जिसके ज़रिए एक धीमी निर्भरता बाक़ी सबको भूखा रखती है।

## संदर्भ और प्रभावी कारक

- **संसाधन सीमित हैं और डिफ़ॉल्ट रूप से साझा।** thread pools, connection pools, file descriptors, memory, और CPU आमतौर पर एक बड़ा pool हैं।
- **निर्भरताओं का महत्व असमान है।** recommendations खोना एक परेशानी है; भुगतान खोना एक घटना है।
- **धीमापन साझा pools के ज़रिए फैलता है।** एक धीमी निर्भरता संसाधनों को अधिक देर पकड़ती है, इसलिए वह किसी भी साझा pool का बढ़ता हिस्सा लेती है।
- **विभाजन क्षमता बर्बाद करता है।** आरक्षित slots निष्क्रिय बैठे रहते हैं जबकि एक पड़ोसी कक्ष भरा है।
- **आकार तय करना कठिन है।** बहुत छोटा और एक कक्ष सामान्य चरमों के दौरान स्वस्थ ट्रैफ़िक अस्वीकार करता है; बहुत बड़ा और वह अब कुछ भी अलग नहीं करता।
- **tenants भी असमान हैं।** एक multi-tenant सिस्टम में, एक शोरगुल वाला ग्राहक बाक़ी सबको भूखा रख सकता है।

## समाधान

हर निर्भरता, कार्यभार वर्ग, या tenant को संसाधनों का अपना सीमित pool दें, और उस pool से अधिक काम को दूसरों से उधार लेने देने के बजाय अस्वीकार करें या कतार में लगाएँ।

bulkheads कई स्तरों पर मौजूद हैं:

- **in-process समवर्तिता सीमाएँ**: प्रति निर्भरता एक [semaphore](https://en.wikipedia.org/wiki/Semaphore_(programming)) सीमित करता है कि एक साथ कितनी कॉलें उड़ान में हो सकती हैं। सस्ता और Node.js जैसे event-loop runtimes के लिए उपयुक्त।
- **अलग thread या connection pools**: हर निर्भरता को अपना pool मिलता है, इसलिए एक अवरुद्ध pool दूसरे से threads नहीं ले सकता। Java Virtual Machine (JVM) पर आम।
- **अलग सर्विस instances या clusters**: महत्वपूर्ण ट्रैफ़िक (checkout) और गैर-महत्वपूर्ण ट्रैफ़िक (रिपोर्टिंग) को अलग तैनातियों पर route करें।
- **Cells और shards**: पूरे stacks को ग्राहक से विभाजित करें, ताकि एक outage या एक ज़हरीला request केवल एक विभाजन को प्रभावित करे।

प्रतिभागी हैं:

- **कक्ष**: एक अधिकतम समवर्तिता और एक वैकल्पिक सीमित प्रतीक्षा कतार वाला एक सीमित संसाधन pool।
- **प्रवेश जाँच**: तय करती है कि एक कॉल को एक slot मिलता है, एक के लिए प्रतीक्षा करती है, या अस्वीकार होती है।
- **संरक्षित ऑपरेशन**: वह कॉल जो कक्ष के अंदर चलती है, आदर्श रूप से एक [टाइमआउट](../टाइमआउट/) के साथ।
- **अस्वीकृति handler**: कक्ष भरा होने पर caller क्या करता है, अक्सर एक [फ़ॉलबैक](../फ़ॉलबैक/)।

## संरचना

```mermaid
flowchart LR
    R[Incoming checkout requests] --> P[Payments bulkhead<br/>max 40, queue 20]
    R --> I[Inventory bulkhead<br/>max 30, queue 10]
    R --> S[Recommendations bulkhead<br/>max 10, queue 0]
    P --> PP[Payment provider]
    I --> IS[Inventory service]
    S --> RS[Recommendation service]
    S -. full .-> F[Fallback: no suggestions]
```

हर बाहरी निर्भरता अपने कक्ष के पीछे बैठती है। जब recommendation सर्विस धीमी होती है, तो उसके 10 slots भर जाते हैं और आगे की recommendation कॉलें तुरंत अस्वीकार होती हैं और उन्हें एक fallback परोसा जाता है। भुगतान और इन्वेंटरी कक्ष अछूते हैं, इसलिए checkout पूरी गति से काम करता रहता है।

## उदाहरण

यह bulkhead एक सीमित प्रतीक्षा कतार और एक अधिकतम प्रतीक्षा समय वाला एक गिनती semaphore है। यह कभी एक कक्ष को उसके हिस्से से अधिक नहीं लेने देता, और कतार भरी होने पर तुरंत अस्वीकार करता है।

```typescript
export class BulkheadRejectedError extends Error {
  constructor(public readonly compartment: string, public readonly reason: "queue-full" | "wait-timeout") {
    super(`Bulkhead "${compartment}" rejected the call: ${reason}`);
    this.name = "BulkheadRejectedError";
  }
}

export interface BulkheadOptions {
  name: string;
  maxConcurrent: number;
  maxQueued: number;
  maxWaitMs: number;
}

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Bulkhead {
  private active = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: BulkheadOptions) {}

  get stats() {
    return { name: this.options.name, active: this.active, queued: this.queue.length };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.options.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    if (this.queue.length >= this.options.maxQueued) {
      return Promise.reject(new BulkheadRejectedError(this.options.name, "queue-full"));
    }
    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.queue.indexOf(waiter);
          if (index >= 0) this.queue.splice(index, 1);
          reject(new BulkheadRejectedError(this.options.name, "wait-timeout"));
        }, this.options.maxWaitMs),
      };
      this.queue.push(waiter);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve(); // hand the slot straight to the next waiter; active stays the same
    } else {
      this.active--;
    }
  }
}
```

checkout सर्विस हर निर्भरता को उसका अपना कक्ष देती है। भुगतान को सबसे अधिक जगह मिलती है और संक्षेप में प्रतीक्षा करने की अनुमति है; recommendations को बिना कतार का एक छोटा कक्ष मिलता है, क्योंकि एक लापता सुझाव एक धीमे पेज से बेहतर है।

```typescript
interface CartLine { sku: string; quantity: number; priceCents: number }
interface Cart { id: string; customerId: string; lines: CartLine[] }

declare const paymentsClient: { charge(cartId: string, amountCents: number, signal: AbortSignal): Promise<string> };
declare const inventoryClient: { reserve(lines: CartLine[], signal: AbortSignal): Promise<void> };
declare const recommendationsClient: { forCart(cart: Cart, signal: AbortSignal): Promise<string[]> };

const bulkheads = {
  payments: new Bulkhead({ name: "payments", maxConcurrent: 40, maxQueued: 20, maxWaitMs: 250 }),
  inventory: new Bulkhead({ name: "inventory", maxConcurrent: 30, maxQueued: 10, maxWaitMs: 250 }),
  recommendations: new Bulkhead({ name: "recommendations", maxConcurrent: 10, maxQueued: 0, maxWaitMs: 0 }),
};

async function suggestionsFor(cart: Cart): Promise<string[]> {
  try {
    return await bulkheads.recommendations.execute(() =>
      recommendationsClient.forCart(cart, AbortSignal.timeout(300)),
    );
  } catch {
    return []; // non-critical: degrade silently
  }
}

export async function checkout(cart: Cart): Promise<{ chargeId: string; suggestions: string[] }> {
  const total = cart.lines.reduce((sum, line) => sum + line.quantity * line.priceCents, 0);

  const suggestionsPromise = suggestionsFor(cart);

  await bulkheads.inventory.execute(() => inventoryClient.reserve(cart.lines, AbortSignal.timeout(800)));
  const chargeId = await bulkheads.payments.execute(() =>
    paymentsClient.charge(cart.id, total, AbortSignal.timeout(2_000)),
  );

  return { chargeId, suggestions: await suggestionsPromise };
}
```

अब जब recommendations 4 सेकंड तक धीमी होती हैं, तो अधिकतम 10 checkouts कभी उन पर प्रतीक्षा करते हैं, हर एक अधिकतम 300 मिलीसेकंड, और उससे आगे सब कुछ तुरंत एक ख़ाली सूची पाता है। भुगतान कक्ष के पास अभी भी अपने सभी 40 slots हैं।

हर कक्ष की सीमा को वास्तविक क्षमता का समर्थन होना चाहिए: उदाहरण के लिए, भुगतान के लिए बाहरी HTTP agent को उस host पर कम से कम 40 sockets की अनुमति देनी चाहिए, वरना bulkhead ऐसी कॉलें प्रवेश देता है जो फिर एक छिपी साझा कतार पर प्रतीक्षा करती हैं।

## कब उपयोग करें

- एक सर्विस साझा pools के ज़रिए अलग महत्व की कई निर्भरताओं को कॉल करती है।
- एक निर्भरता धीमी या अविश्वसनीय के रूप में जानी जाती है, और आप उसके द्वारा किए जा सकने वाले नुक़सान को सीमित करना चाहते हैं।
- multi-tenant सिस्टम जहाँ एक tenant का उछाल या रोगात्मक query दूसरों को भूखा नहीं रखना चाहिए।
- एक ही infrastructure पर latency-संवेदनशील ट्रैफ़िक (उपयोगकर्ता requests) को भारी ट्रैफ़िक (batch exports, रिपोर्ट) के साथ मिलाना।
- अवरोधी I/O models जहाँ threads दुर्लभ संसाधन हैं और एक अटकी कॉल एक thread पकड़ती है।

## कब उपयोग न करें

- एक निर्भरता और एक कार्यभार वाली एक सर्विस; किसी चीज़ को किसी और से अलग करने को कुछ नहीं।
- जब कुल क्षमता इतनी तंग है कि विभाजन हर कक्ष को सामान्य चरमों के लिए बहुत छोटा छोड़ता है। पहले क्षमता जोड़ें।
- timeouts के प्रतिस्थापन के रूप में। timeouts के बिना एक bulkhead अंततः अटकी कॉलों से भर जाता है और भरा रहता है।
- जब वास्तविक लक्ष्य समय के साथ एक client की request दर सीमित करना है। वह [रेट लिमिटिंग](../रेट-लिमिटिंग/) है; एक bulkhead समवर्तिता सीमित करता है, दर नहीं।
- सूक्ष्म अलगाव के लिए जिसे आप देख नहीं सकते। बिना metrics के दस कक्ष ट्रैफ़िक के बिना किसी के जाने अस्वीकार होने के दस स्थान हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विफलताओं को एक कक्ष तक सीमित करता है | आरक्षित क्षमता निष्क्रिय बैठती है जबकि पड़ोसी संतृप्त हैं |
| महत्वपूर्ण पथों को गैर-महत्वपूर्ण से बचाता है | हर कक्ष को आकार, निगरानी, और पुनरीक्षण चाहिए |
| प्रति निर्भरता संसाधन उपयोग को स्पष्ट और मापने योग्य बनाता है | बहुत तंग आकार होने पर सामान्य चरमों में अस्वीकृतियाँ |
| हर पैमाने पर काम करता है, semaphores से cells तक | अलग pools या clusters memory और पैसा ख़र्च करते हैं |
| सुरुचिपूर्ण अवनति के लिए fallbacks के साथ स्वाभाविक रूप से जुड़ता है | कतार की एक और परत जोड़ता है जो latency छिपा सकती है |

केंद्रीय तनाव अलगाव और उपयोग के बीच है। एक अकेला साझा pool हर संसाधन कुशलता से उपयोग करता है, ठीक तब तक जब तक एक निर्भरता उसे पूरा नहीं खा जाती। सख़्त कक्ष हर हिस्से को एक हिस्सा गारंटी देते हैं, उस क्षमता की लागत पर जो उसके मालिक के शांत होने पर अप्रयुक्त बैठती है। अधिकांश सिस्टम बीच में उतरते हैं: जोखिम भरी या गैर-महत्वपूर्ण निर्भरताओं के लिए तंग कक्ष, महत्वपूर्ण पथों के लिए उदार वाले, और मापी चरम समवर्तिता (चरम दर गुणा सामान्य latency) और अतिरिक्त गुंजाइश से व्युत्पन्न आकार।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Little's law से आकार तय करें।** चरम requests प्रति सेकंड गुणा 99वाँ percentile latency, और गुंजाइश, एक शुरुआती समवर्तिता सीमा देता है। ट्रैफ़िक या latency बदलने पर इसे फिर देखें।
- **कतारें छोटी या ख़ाली रखें।** एक लंबी प्रतीक्षा कतार अस्वीकृति को latency में बदलती है। गैर-महत्वपूर्ण कॉलों के लिए, तुरंत अस्वीकार करें।
- **Semaphores बनाम thread pools।** semaphore bulkheads सस्ते हैं और single-threaded runtimes में काम करते हैं, लेकिन अवरोधी कोड में अटकी कॉल को बाधित नहीं कर सकते। thread-pool bulkheads (जैसे Hystrix और Resilience4j के `ThreadPoolBulkhead` में) एक अवरुद्ध thread छोड़ सकते हैं, context switching की लागत पर।
- **वास्तविक संसाधन के साथ संरेखित करें।** 10 sockets वाले एक HTTP agent के ऊपर 40 का एक in-process bulkhead वास्तव में 10 का bulkhead है। दोनों कॉन्फ़िगर करें।
- **metrics उजागर करें।** प्रति कक्ष सक्रिय, कतारबद्ध, और अस्वीकृत गिनतियाँ प्रकाशित करें, और निरंतर अस्वीकृति पर alert करें।
- **infrastructure स्तर पर भी अलग करें।** महत्वपूर्ण और batch कार्यभारों के लिए अलग तैनातियाँ, प्रति-tenant cells, और [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/) वही विचार पूरे सर्वरों पर लागू करते हैं।
- **अनुकूली सीमाएँ।** कुछ सिस्टम अवलोकित latency से समवर्तिता सीमाएँ स्वचालित रूप से समायोजित करते हैं (उदाहरण के लिए, TCP congestion control से प्रेरित एल्गोरिदम उपयोग करते हुए), जो हाथ से आकार तय करना घटाता है।

## ज्ञात उपयोग

- नेटफ़्लिक्स Hystrix ने हर निर्भरता को उसके अपने thread pool या semaphore में अलग किया, और उसका दस्तावेज़ीकरण bulkhead तर्क को विस्तार से समझाता है।
- रेज़िलिएंस4जे `SemaphoreBulkhead` और `ThreadPoolBulkhead` देता है।
- पॉली .NET के लिए एक समवर्तिता सीमक रणनीति देता है।
- क्यूबरनेटीज़ resource requests और limits, और अलग node pools, कार्यभारों के बीच infrastructure bulkheads के रूप में कार्य करते हैं।
- अमेज़न Web Services अपनी सर्विसों के लिए अलगाव तकनीकों के रूप में cell-आधारित आर्किटेक्चर और shuffle sharding पर मार्गदर्शन प्रकाशित करता है।

## संबंधित पैटर्न

- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): समय के साथ एक विफल होती निर्भरता पर कॉलें रोकता है; bulkhead किसी भी क्षण समवर्ती उपयोग सीमित करता है।
- [टाइमआउट](../टाइमआउट/): सीमित करता है कि हर कॉल एक slot कितनी देर पकड़ती है, ताकि कक्ष ख़ाली हों।
- [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/): tenants को workers के अतिव्याप्त उपसमूहों को सौंपता है ताकि विस्फोट दायरा और सिकुड़े।
- [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/): पूरे स्वतंत्र stacks के स्तर पर bulkheads।
- [थ्रेड पूल](../थ्रेड-पूल/): thread-pool bulkheads के पीछे का तंत्र।
- [लोड शेडिंग](../लोड-शेडिंग/): पूरी सर्विस के लिए अतिरिक्त काम अस्वीकार करता है; एक bulkhead प्रति कक्ष अस्वीकार करता है।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): उपभोग को विभाजित करने के बजाय समय के साथ नियंत्रित करता है।
- [फ़ॉलबैक](../फ़ॉलबैक/): एक कक्ष भरा होने पर सामान्य response।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft, “Bulkhead pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- Microsoft, “Noisy Neighbor antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Netflix, Hystrix wiki, “How it Works”। <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Resilience4j दस्तावेज़ीकरण, “Bulkhead”। <https://resilience4j.readme.io/docs/bulkhead>
- Amazon Builders' Library, “Workload isolation using shuffle-sharding”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- Wikipedia, “Bulkhead (partition)”। <https://en.wikipedia.org/wiki/Bulkhead_(partition)>
