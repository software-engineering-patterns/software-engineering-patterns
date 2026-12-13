---
title: प्रायोरिटी क्यू
slug: प्रायोरिटी-क्यू
category: cloud
kind: pattern
summary: requests को एक प्राथमिकता देकर और उपभोक्ताओं को पहले उच्च-प्राथमिकता काम लेने देकर, तत्काल संदेशों को नियमित संदेशों से पहले संसाधित करें।
aliases:
  - प्राथमिकता कतार
  - प्रायोरिटी क्यू
  - प्राथमिकता लेन
  - Priority Queue
  - Prioritized Queue
  - Priority Lanes
tags:
  - messaging
  - scheduling
  - quality-of-service
  - scalability
related:
  - क्यू-आधारित-लोड-लेवलिंग
  - प्रतिस्पर्धी-कंज़्यूमर
  - थ्रॉटलिंग
  - लोड-शेडिंग
  - कंटेंट-आधारित-राउटर
  - ऑटोस्केलिंग
  - सीक्वेंशियल-कॉन्वॉय
---
# प्रायोरिटी क्यू

## सारांश

एक प्राथमिकता कतार महत्वपूर्ण काम को पंक्ति लाँघने देती है। हर request एक प्राथमिकता ढोता है, और उपभोक्ता कम-प्राथमिकता वालों से पहले उच्च-प्राथमिकता requests लेते हैं, या तो एक अकेली कतार से जिसे broker क्रमबद्ध रखता है या प्रति प्राथमिकता स्तर अलग कतारों से। परिणाम यह है कि नियमित काम का एक उछाल उन requests में देरी नहीं कर सकता जो सबसे अधिक मायने रखते हैं।

## अन्य नाम

प्राथमिकीकृत कतार (prioritized queue)। बहु-कतार डिज़ाइनों में, अलग कतारों को अक्सर प्राथमिकता लेन (priority lanes) या स्तर (tiers) कहा जाता है।

## उद्देश्य

asynchronous काम के अलग वर्गों को अलग सेवा स्तर दें, ताकि उच्च-प्राथमिकता requests जल्दी संभाले जाएँ तब भी जब सिस्टम कम-प्राथमिकता काम में व्यस्त हो।

## समस्या

एक logistics कंपनी एक पृष्ठभूमि सर्विस चलाती है जो shipping labels बनाती है। requests तीन स्रोतों से एक कतार पर आते हैं: checkout प्रवाह, जहाँ एक ग्राहक एक पुष्टि की प्रतीक्षा कर रहा है; गोदाम, जो पहले से conveyor पर मौजूद parcels के लिए क्षतिग्रस्त labels फिर से छापता है; और एक रात का batch जो 200,000 निर्धारित subscription ऑर्डरों के लिए labels पहले से बनाता है।

हर रात 1 बजे batch job कतार पर 200,000 संदेश डालता है। workers उन्हें लगभग 500 प्रति मिनट की दर से निपटाते हैं, इसलिए backlog साफ़ होने में छह घंटे से अधिक लगते हैं। 2 बजे, एक गोदाम कर्मचारी एक फटा label scan करता है और एक पुनर्मुद्रण माँगता है। वह request लगभग 170,000 batch संदेशों के पीछे बैठता है, और parcel truck चूक जाता है। 3 बजे checkout करने वाला एक ग्राहक एक ऐसी पुष्टि के लिए घंटों प्रतीक्षा करता है जो सामान्यतः सेकंड लेती है।

एक सादी कतार [first in, first out (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)) है: यह हर संदेश को समान रूप से तत्काल मानती है। workers जोड़ना मदद करता है, लेकिन आपको सबसे बुरे उछाल को तुरंत साफ़ करने को पर्याप्त क्षमता चाहिए होगी, और वह क्षमता दिन के अधिकांश समय निष्क्रिय बैठेगी। आप वास्तव में जो चाहते हैं वह यह है कि पुनर्मुद्रण और checkout batch से आगे निकल जाएँ।

## संदर्भ और प्रभावी कारक

- **सारा काम समान रूप से तत्काल नहीं।** कुछ requests के साथ एक व्यक्ति प्रतीक्षा कर रहा है, एक समय-सीमा वाला अनुबंध है, या पैसा जुड़ा है; दूसरे घंटों प्रतीक्षा कर सकते हैं।
- **क्षमता सीमित और महँगी है।** काम के हर वर्ग के लिए पूरी गति पर सबसे बुरे-मामले उछाल का प्रावधान करना व्यर्थ है।
- **उछाल असमान हैं।** कम-प्राथमिकता काम अक्सर बड़े batches में आता है जो एक साझा FIFO कतार को डुबो देगा।
- **भुखमरी एक वास्तविक जोखिम है।** अगर उच्च-प्राथमिकता काम कभी नहीं रुकता, तो कम-प्राथमिकता काम शायद कभी न चले।
- **brokers भिन्न हैं।** कुछ message brokers मूल रूप से प्राथमिकता से क्रमबद्ध करते हैं; कई cloud कतारें नहीं करतीं, और केवल FIFO या सर्वोत्तम-प्रयास क्रम देती हैं।
- **प्राथमिकता विश्वसनीय होनी चाहिए।** अगर कोई भी उत्पादक सब कुछ तत्काल चिह्नित कर सकता है, तो प्राथमिकता का कोई अर्थ नहीं रहता।

## समाधान

हर संदेश के साथ एक प्राथमिकता जोड़ें और उपभोक्ताओं को उच्च प्राथमिकताओं को वरीयता देने दें। दो सामान्य कार्यान्वयन हैं।

**प्राथमिकता क्रम वाली एक अकेली कतार।** broker संदेशों को प्राथमिकता से क्रमबद्ध रखता है, इसलिए एक उपभोक्ता हमेशा सबसे तत्काल उपलब्ध संदेश प्राप्त करता है। आंतरिक रूप से यह क्लासिक [priority queue](https://en.wikipedia.org/wiki/Priority_queue) डेटा संरचना है, आमतौर पर एक heap। यह उत्पादकों और उपभोक्ताओं के लिए सरल है, लेकिन इसे broker समर्थन चाहिए, और अधिकांश brokers समवर्तिता के तहत केवल सख़्त क्रम का अनुमान लगाते हैं।

**कई कतारें, प्रति प्राथमिकता एक।** उत्पादक हर संदेश को उसकी प्राथमिकता की कतार पर route करते हैं। उपभोक्ता फिर या तो:

- **प्रति कतार अलग pools** के रूप में चलते हैं, ऐसे आकार में कि उच्च-प्राथमिकता pool के पास उसके अपेक्षित भार के सापेक्ष अधिक क्षमता हो; या
- **एक साझा pool** के रूप में चलते हैं जो पहले उच्च-प्राथमिकता कतार जाँचता है और केवल तब निचली पर गिरता है जब ऊँची ख़ाली हों, या जो कतारों को एक भारित अनुपात में पढ़ता है।

अलग pools मज़बूत अलगाव देते हैं और स्वतंत्र रूप से scale करने में आसान हैं। एक साझा pool क्षमता अधिक कुशलता से उपयोग करता है लेकिन निचले स्तरों को भूखा रखने से बचने के लिए एक निष्पक्ष चयन नीति चाहिए।

प्रतिभागी हैं:

- **उत्पादक**: request बनाता है और बिज़नेस नियमों के आधार पर उसकी प्राथमिकता सौंपता है, कॉलर की पसंद पर नहीं।
- **Router**: संदेश को सही कतार में रखता है, या वह प्राथमिकता विशेषता सेट करता है जिससे broker क्रमबद्ध करता है। यह अक्सर एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) है।
- **कतारें**: एक क्रमबद्ध कतार, या प्रति प्राथमिकता स्तर एक कतार।
- **उपभोक्ता**: एक चयन नीति के अनुसार काम लेते हैं: सख़्त प्राथमिकता, भारित, या aging के साथ सख़्त।
- **नीति स्वामी**: वह व्यक्ति या कॉन्फ़िगरेशन जो तय करता है कि हर प्राथमिकता का क्या मतलब है, अक्सर प्रति स्तर एक लक्ष्य latency के रूप में व्यक्त।

[starvation](https://en.wikipedia.org/wiki/Starvation_(computer_science)) से बचने के लिए, अधिकांश production डिज़ाइन दो सुरक्षा उपायों में से एक उपयोग करते हैं: [aging](https://en.wikipedia.org/wiki/Aging_(scheduling)), जहाँ प्रतीक्षारत काम धीरे-धीरे प्राथमिकता पाता है, या भारित चयन, जहाँ हर स्तर को उपभोक्ता ध्यान का कुछ हिस्सा गारंटीकृत है।

## संरचना

```mermaid
flowchart LR
    Checkout[Checkout] --> Router
    Warehouse[Warehouse reprints] --> Router
    Batch[Nightly batch] --> Router
    Router{Assign priority} -->|high| QH[[High queue]]
    Router -->|normal| QN[[Normal queue]]
    Router -->|low| QL[[Low queue]]
    QH --> Pool[Shared worker pool]
    QN --> Pool
    QL --> Pool
    QH --> Dedicated[Dedicated high-priority workers]
```

उत्पादक कभी सीधे एक कतार नहीं चुनते; वे request का वर्णन करते हैं और router बिज़नेस नियमों से एक प्राथमिकता सौंपता है। साझा worker pool अपनी चयन नीति के अनुसार कतारों को poll करता है, इसलिए यह पहले उच्च कतार ख़ाली करता है जबकि फिर भी निम्न कतार को एक गारंटीकृत हिस्सा देता है। उच्च कतार पर एक छोटा समर्पित pool तत्काल काम के लिए एक latency न्यूनतम रखता है तब भी जब साझा pool एक लंबे चलने वाले कम-प्राथमिकता job में व्यस्त हो। हर कतार की गहराई और सबसे पुराने संदेश की आयु [ऑटोस्केलिंग](../ऑटोस्केलिंग/) के लिए अलग संकेत हैं।

## उदाहरण

यह TypeScript worker एक सख़्त override के साथ भारित चयन उपयोग करके तीन कतारों से पढ़ता है: अगर उच्च कतार ने अपने लक्ष्य से अधिक प्रतीक्षा की है, तो worker भार की परवाह किए बिना अगली बार उसे सेवा देता है। queue client एक पतला interface है, इसलिए वही लॉजिक किसी भी broker के साथ काम करता है जो receive, complete, और abandon ऑपरेशन देता है।

```typescript
type Priority = "high" | "normal" | "low";

interface QueueMessage<T> {
  id: string;
  body: T;
  enqueuedAt: number; // epoch ms
}

interface QueueClient<T> {
  receive(): Promise<QueueMessage<T> | undefined>; // undefined when empty
  peekOldestEnqueuedAt(): Promise<number | undefined>;
  complete(message: QueueMessage<T>): Promise<void>;
  abandon(message: QueueMessage<T>): Promise<void>; // makes it visible again for retry
}

interface TierConfig<T> {
  priority: Priority;
  queue: QueueClient<T>;
  weight: number;      // share of attention when every tier has work
  maxWaitMs: number;   // latency target; exceeding it forces this tier next
}

export class PriorityWorker<T> {
  private credits = new Map<Priority, number>();

  constructor(
    private readonly tiers: TierConfig<T>[], // ordered from highest to lowest priority
    private readonly handle: (body: T, priority: Priority) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {
    for (const t of tiers) this.credits.set(t.priority, 0);
  }

  async runOnce(): Promise<boolean> {
    const order = await this.selectionOrder();
    for (const tier of order) {
      const message = await tier.queue.receive();
      if (!message) {
        this.credits.set(tier.priority, 0); // an empty tier forfeits its share this round
        continue;
      }
      this.credits.set(tier.priority, (this.credits.get(tier.priority) ?? 0) - 1);
      try {
        await this.handle(message.body, tier.priority);
        await tier.queue.complete(message);
      } catch (error) {
        await tier.queue.abandon(message);
        console.error(`failed ${tier.priority} message ${message.id}`, error);
      }
      return true;
    }
    return false; // nothing to do anywhere
  }

  private async selectionOrder(): Promise<TierConfig<T>[]> {
    // 1. Any tier past its latency target goes first, highest priority first.
    const now = this.now();
    const overdue: TierConfig<T>[] = [];
    for (const tier of this.tiers) {
      const oldest = await tier.queue.peekOldestEnqueuedAt();
      if (oldest !== undefined && now - oldest > tier.maxWaitMs) overdue.push(tier);
    }

    // 2. Otherwise, weighted round robin: refill credits when all are spent.
    if ([...this.credits.values()].every((c) => c <= 0)) {
      for (const t of this.tiers) this.credits.set(t.priority, t.weight);
    }
    const byCredit = [...this.tiers].sort(
      (a, b) => (this.credits.get(b.priority) ?? 0) - (this.credits.get(a.priority) ?? 0),
    );
    return [...overdue, ...byCredit.filter((t) => !overdue.includes(t))];
  }
}
```

उत्पादक स्वयं एक स्तर नहीं चुनते। एक छोटा routing फ़ंक्शन बिज़नेस नियमों को एक स्थान पर encode करता है:

```typescript
interface LabelRequest {
  orderId: string;
  source: "checkout" | "warehouse-reprint" | "subscription-batch";
  carrier: string;
}

function priorityFor(request: LabelRequest): Priority {
  switch (request.source) {
    case "warehouse-reprint": return "high";   // parcel is physically waiting
    case "checkout": return "normal";          // customer is waiting, seconds matter
    case "subscription-batch": return "low";   // due tomorrow
  }
}

declare const queues: Record<Priority, QueueClient<LabelRequest> & { send(body: LabelRequest): Promise<void> }>;
declare function generateLabel(request: LabelRequest): Promise<void>;

export async function requestLabel(request: LabelRequest): Promise<void> {
  await queues[priorityFor(request)].send(request);
}

const worker = new PriorityWorker<LabelRequest>(
  [
    { priority: "high", queue: queues.high, weight: 6, maxWaitMs: 30_000 },
    { priority: "normal", queue: queues.normal, weight: 3, maxWaitMs: 60_000 },
    { priority: "low", queue: queues.low, weight: 1, maxWaitMs: 8 * 60 * 60_000 },
  ],
  (request) => generateLabel(request),
);

export async function runWorker(signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const didWork = await worker.runOnce();
    if (!didWork) await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
```

6, 3, और 1 के भार के साथ, एक worker जो तीनों कतारें व्यस्त देखता है अपना लगभग 60, 30, और 10 प्रतिशत समय हर एक पर बिताता है, इसलिए batch फिर भी रात भर आगे बढ़ता है। प्रति-स्तर `maxWaitMs` एक कठोर गारंटी जोड़ता है: अगर पुनर्मुद्रण 30 सेकंड से आगे जमा होने लगें, तो वे पहले जाते हैं चाहे भार कुछ भी कहें। ध्यान दें कि निम्न स्तर का आठ-घंटे का लक्ष्य अभी भी सुनिश्चित करता है कि वह कभी अनिश्चित काल तक भूखा न रहे।

## कब उपयोग करें

- अलग requests की वास्तव में अलग तात्कालिकता है, और आप इसे एक बिज़नेस नियम के रूप में कह सकते हैं (ग्राहक प्रतीक्षा में, अनुबंधित समय-सीमा, भुगतान स्तर, परिचालन आपातकाल)।
- कम-तात्कालिकता काम के बड़े उछाल latency-संवेदनशील काम के साथ infrastructure साझा करते हैं।
- आप अलग response समय प्रतिबद्धताओं वाले सेवा स्तर देते हैं और चाहते हैं कि एक प्लेटफ़ॉर्म उन सबकी सेवा करे।
- चरम के दौरान हर request को शीर्ष गति पर सेवा देने को पर्याप्त क्षमता का प्रावधान बहुत महँगा है।

## कब उपयोग न करें

- सारे काम की एक ही तात्कालिकता है। [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के साथ एक सादी FIFO कतार सरल और निष्पक्ष है।
- एक ही entity के संदेशों को क्रम में संसाधित करना होगा। प्राथमिकताएँ डिज़ाइन से संदेशों का क्रम बदलती हैं; [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/) उपयोग करें और संबंधित संदेशों को एक प्राथमिकता में रखें।
- वास्तविक समस्या यह है कि कुल माँग कुल क्षमता से अधिक है। प्राथमिकताएँ केवल तय करती हैं कि कौन प्रतीक्षा करता है; आपको अभी भी [ऑटोस्केलिंग](../ऑटोस्केलिंग/), [थ्रॉटलिंग](../थ्रॉटलिंग/), या [लोड शेडिंग](../लोड-शेडिंग/) चाहिए।
- प्राथमिकता अविश्वसनीय कॉलरों द्वारा बिना सीमाओं के चुनी जाती है। हर कोई अपने requests को तत्काल चिह्नित करेगा।
- काम synchronous है और कॉलर connection पर प्रतीक्षा कर रहा है। वहाँ एक कतार की तुलना में request प्रवेश और [रेट लिमिटिंग](../रेट-लिमिटिंग/) बेहतर उपकरण हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उछाल के दौरान तत्काल काम अपना latency लक्ष्य पूरा करता है | aging या भार के बिना कम-प्राथमिकता काम भूखा रह सकता है |
| क्षमता को कुल चरम भार के बजाय तत्काल भार के लिए आकार दिया जा सकता है | चलाने को अधिक कतारें, अधिक उपभोक्ता, और अधिक कॉन्फ़िगरेशन |
| साझा infrastructure पर स्तरित सेवा स्तरों का समर्थन करता है | वैश्विक क्रम तोड़ता है; संबंधित संदेश क्रम से बाहर संसाधित हो सकते हैं |
| बिज़नेस प्राथमिकताओं को स्पष्ट और audit योग्य बनाता है | मूल broker प्राथमिकताएँ समवर्तिता के तहत अक्सर अनुमानित होती हैं |
| अलग कतारें स्वतंत्र metrics और scaling संकेत देती हैं | उत्पादकों के शासित न होने पर प्राथमिकता मुद्रास्फीति योजना को खोखला करती है |

केंद्रीय तनाव तत्काल काम के लिए उत्तरदायित्व और बाक़ी सब के लिए निष्पक्षता के बीच है। सख़्त प्राथमिकता शीर्ष स्तर को सबसे अच्छी latency देती है लेकिन एक निरंतर उछाल के दौरान निचले स्तर को हमेशा के लिए भूखा रख सकती है। भारित या aging नीतियाँ निचले स्तर की रक्षा करती हैं लेकिन तत्काल काम के प्रतीक्षा करते समय कुछ कम-प्राथमिकता काम चलने देती हैं। इसे हर स्तर के लिए, सबसे निचले सहित, एक latency लक्ष्य बताकर, ऐसे भार चुनकर जो अपेक्षित भार पर सभी लक्ष्य पूरे करें, और हर कतार में सबसे पुराने संदेश की आयु की निगरानी करके हल करें, केवल कतार गहराई नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्तरों की संख्या छोटी रखें।** दो या तीन स्तरों के बारे में तर्क करना आसान है। दस स्तर सटीकता का झूठा एहसास देते हैं और क्षमता योजना कठिन बनाते हैं।
- **प्राथमिकता विश्वसनीय पक्ष पर सौंपें।** प्राथमिकता को request के स्रोत, ग्राहक स्तर, या समय-सीमा से आपके नियंत्रण वाले एक router में निकालें, और किसी भी कॉलर-प्रदत्त प्राथमिकता को मान्य करें।
- **लंबे चलने वाले कम-प्राथमिकता jobs पर नज़र रखें।** एक साझा worker जिसने अभी एक 20-मिनट का कम-प्राथमिकता job शुरू किया है उसे बीच में नहीं रोक सकता। jobs छोटे रखें, बड़े बाँटें, या उच्च स्तर के लिए समर्पित workers आरक्षित करें।
- **अपना broker जानें।** RabbitMQ प्रति-कतार प्राथमिकताओं का समर्थन करता है जब कतार एक अधिकतम प्राथमिकता के साथ घोषित हो। JMS संदेश प्राथमिकता स्तर 0 से 9 परिभाषित करता है, जिनका brokers सर्वोत्तम-प्रयास आधार पर सम्मान करते हैं। Amazon SQS और Azure Service Bus कतारों में कोई संदेश प्राथमिकता नहीं, इसलिए बहु-कतार दृष्टिकोण (या प्रति प्राथमिकता filtered subscriptions वाले Service Bus topics) सामान्य उत्तर है।
- **पुनःप्रयास अपनी प्राथमिकता रखते हैं।** एक विफल उच्च-प्राथमिकता संदेश जो निम्न कतार पर वापस जाता है अपना लक्ष्य चूक जाएगा। dead-lettered संदेशों को भी एक प्राथमिकता-जागरूक पथ चाहिए ([डेड लेटर चैनल](../डेड-लेटर-चैनल/) देखें)।
- **स्तरों को स्वतंत्र रूप से scale करें।** प्रति-कतार गहराई और संदेश आयु को autoscaling inputs के रूप में उपयोग करें; उच्च स्तर को आमतौर पर पहले scale होना होता है।
- **एक कृत्रिम उछाल से टेस्ट करें।** निम्न कतार को एक बड़े batch से भरें, उच्च-प्राथमिकता संदेश टपकाएँ, और assert करें कि उच्च-प्राथमिकता latency लक्ष्य के भीतर रहे जबकि batch फिर भी पूरा हो।

## ज्ञात उपयोग

- रैबिटएमक्यू प्राथमिकता कतारें, `x-max-priority` कतार argument के ज़रिए सक्षम।
- जावा मैसेज सर्विस (JMS) API, जिसके संदेश 0 से 9 तक एक प्राथमिकता ढोते हैं जिसे Apache ActiveMQ जैसे brokers क्रम के लिए उपयोग करते हैं।
- साइडकिक, Ruby job processor, जो सख़्ती से क्रमबद्ध और भारित कतार सूचियों का समर्थन करता है।
- ऑपरेटिंग सिस्टम प्रक्रिया schedulers, जो दशकों से प्राथमिकता वर्ग और aging उपयोग करते रहे हैं; cloud पैटर्न वही विचार संदेश processing पर लागू करता है।

## संबंधित पैटर्न

- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): एक बफ़र से उछालों को समतल करता है; प्राथमिकता कतार इस पर एक राय जोड़ती है कि कौन सा बफ़र्ड काम पहले जाता है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक कतार के उपभोग को scale करता है; हर प्राथमिकता स्तर को आमतौर पर प्रतिस्पर्धी उपभोक्ता सेवा देते हैं।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): सीमित करता है कि एक tenant या कॉलर कितना काम जमा कर सकता है; प्राथमिकताएँ स्वीकार किए गए का क्रम तय करती हैं।
- [लोड शेडिंग](../लोड-शेडिंग/): अतिभारित होने पर काम गिराता है, आमतौर पर सबसे कम प्राथमिकता से शुरू करके।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): हर संदेश को उसकी प्राथमिकता की कतार पर route करता है।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): जब एक स्तर अपने latency लक्ष्य से पीछे पड़ता है तो उपभोक्ता जोड़ता है।
- [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/): एक समूह के भीतर क्रम बनाए रखता है; यह प्राथमिकता पुनर्क्रम से टकराता है जब तक एक समूह एक स्तर में न रहे।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Priority Queue pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Microsoft, “Queue-Based Load Leveling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/>
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, और Clifford Stein, *Introduction to Algorithms*, चौथा संस्करण, MIT Press, 2022। अध्याय 6 heaps और priority queues को कवर करता है।
- David Yanacek, “Avoiding insurmountable queue backlogs”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- RabbitMQ दस्तावेज़ीकरण, “Priority Support in Queues”। <https://www.rabbitmq.com/docs/priority>
- Wikipedia, “Priority queue”। <https://en.wikipedia.org/wiki/Priority_queue>
- Wikipedia, “Aging (scheduling)”। <https://en.wikipedia.org/wiki/Aging_(scheduling)>
