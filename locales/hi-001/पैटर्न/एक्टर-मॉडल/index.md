---
title: एक्टर मॉडल
slug: एक्टर-मॉडल
category: concurrency
kind: pattern
summary: एक समवर्ती सिस्टम को actors से बनाएँ, हर एक निजी स्थिति और एक mailbox का स्वामी, जो केवल एक-दूसरे को asynchronous संदेश भेजकर संवाद करते हैं और एक समय में एक संदेश संभालते हैं।
aliases:
  - एक्टर मॉडल
  - अभिनेता मॉडल
  - एक्टर्स
  - Actor Model
  - Actors
tags:
  - message-passing
  - isolation
  - distributed-systems
  - fault-tolerance
related:
  - कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस
  - एक्टिव-ऑब्जेक्ट
  - लेट-इट-क्रैश
  - सुपरवाइज़र-ट्री
  - सिंगुलर-अपडेट-क्यू
  - साझा-परिवर्तनशील-स्टेट
  - फ़्यूचर-और-प्रॉमिस
  - इवेंट-सोर्सिंग
---
# एक्टर मॉडल

## सारांश

एक actor निजी स्थिति, एक पते, और एक mailbox वाली गणना की एक इकाई है। actors कभी memory साझा नहीं करते; वे एक-दूसरे को asynchronous संदेश भेजते हैं, और हर actor अपना mailbox एक समय में एक संदेश संसाधित करता है। क्योंकि केवल actor अपनी स्थिति छूता है, और केवल क्रमिक रूप से, locking bugs का एक पूरा वर्ग ग़ायब हो जाता है, और वही programming मॉडल एक प्रक्रिया से मशीनों के एक cluster तक फैलता है।

## अन्य नाम

एक्टर्स (Actors)। एरलैंग और एलिक्सिर उन्हें processes कहते हैं, माइक्रोसॉफ़्ट ऑर्लियन्स अपने प्रकार को “grains” या virtual actors कहता है, और कुछ प्लेटफ़ॉर्म (Cloudflare Durable Objects, Dapr actors) अपने नामों के तहत actor-जैसी इकाइयाँ देते हैं।

## उद्देश्य

[साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/) और locks को स्थिति के अलग, single-threaded स्वामियों से बदलकर समवर्तिता को सुरक्षित बनाएँ जो केवल संदेशों के ज़रिए संवाद करते हैं, ताकि सिस्टम स्वाभाविक रूप से scale out करे और विफलताओं को सीमित करे।

## समस्या

एक flash sale के दौरान एक inventory सर्विस पर विचार करें। प्रति सेकंड सैकड़ों checkout requests उन्हीं कुछ SKUs को आरक्षित करने की कोशिश करते हैं। पहला version एक साधारण async फ़ंक्शन है:

```typescript
async function reserve(sku: string, quantity: number): Promise<boolean> {
  const stock = await db.getAvailable(sku);
  if (stock < quantity) return false;
  await db.setAvailable(sku, stock - quantity); // another request may have read the same stock
  return true;
}
```

दो requests एक ही क्षण में “3 बचे” पढ़ते हैं, दोनों तय करते हैं कि वे आगे बढ़ सकते हैं, और दोनों “2 बचे” लिखते हैं। दुकान ने अब चार kettles बेच दिए हैं जो उसके पास नहीं हैं। यह एक [lost update](https://en.wikipedia.org/wiki/Lost_update) है, और यह single-threaded Node.js में भी होता है, क्योंकि हर `await` एक बिंदु है जहाँ एक और request चल सकता है।

सामान्य सुधारों की लागतें हैं। एक डेटाबेस row lock requests को क्रमबद्ध करता है, लेकिन प्रति प्रतीक्षारत request एक connection रखता है और तब deadlock होता है जब एक ऑर्डर दो SKUs को दूसरे के विपरीत क्रम में आरक्षित करता है। एक वितरित lock एक नेटवर्क round trip और एक नया विफलता mode जोड़ता है। आशावादी पुनःप्रयास ठीक उसी विवाद के तहत लड़खड़ाते हैं जो एक flash sale बनाती है। और इनमें से कोई भी अगली आवश्यकता में मदद नहीं करता: हर SKU के आरक्षणों को गति के लिए memory में रखें, कई मशीनों में फैलाएँ, और उनमें से एक के crash से बचें।

## संदर्भ और प्रभावी कारक

- **स्थिति गर्म और विवादित है।** इकाइयों की एक छोटी संख्या (एक लोकप्रिय SKU, एक chat room, एक game lobby, एक bank खाता) अधिकांश traffic प्राप्त करती है।
- **locks ख़राब संयोजित होते हैं।** दो locks लेने वाला कोड deadlock कर सकता है, और एक भूलने वाला कोड डेटा दूषित करता है।
- **क्रमिक कोड के बारे में तर्क करना आसान है।** developers “जाँचें, फिर कार्य करें” सही करते हैं जब बीच में कुछ और नहीं चल सकता।
- **सिस्टम एक मशीन से बड़े हो जाते हैं।** आप एक ही मॉडल चाहते हैं चाहे दूसरा पक्ष उसी प्रक्रिया में हो या दूसरे node पर, जो [location transparency](https://en.wikipedia.org/wiki/Location_transparency) है।
- **विफलताएँ स्थानीय रहनी चाहिए।** एक ग्राहक के ऑर्डर से ट्रिगर एक bug को हर दूसरे ग्राहक की स्थिति को नीचे नहीं ले जाना चाहिए।
- **संदेश asynchronous हैं।** एक भेजने वाला जो हर उत्तर की प्रतीक्षा करता है अधिकांश लाभ खो देता है, फिर भी कई संवाद स्वाभाविक रूप से request-reply हैं।

## समाधान

सिस्टम को actors की एक आबादी के रूप में मॉडल करें। कार्ल हेविट, पीटर बिशप, और रिचर्ड स्टीगर ने 1973 में मॉडल प्रस्तुत किया, और गुल अघा की 1986 की पुस्तक ने इसे एक औपचारिक आधार दिया। एक संदेश के उत्तर में, एक actor केवल तीन चीज़ें कर सकता है:

1. उन actors को संदेशों की एक सीमित संख्या भेजें जिनके पते वह जानता है।
2. नए actors की एक सीमित संख्या बनाएँ।
3. तय करें कि वह अगला संदेश कैसे संभालेगा, जिसका व्यवहार में मतलब अपनी निजी स्थिति अपडेट करना है।

बाक़ी सब उस नियम से निकलता है। एक actor की स्थिति केवल उसके mailbox के ज़रिए पहुँच योग्य है, और actor एक समय में एक संदेश संभालता है, इसलिए उसके अंदर कभी एक दूसरा thread या एक दूसरा in-flight request नहीं होता। पारस्परिक बहिष्करण locks से नहीं, संरचना से आता है। भेजने वाले प्रतीक्षा नहीं करते: `tell` संदेश mailbox में डालकर लौटता है। जब एक उत्तर आवश्यक हो, तो request एक उत्तर पता रखता है, और कॉलर आमतौर पर उसे एक [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) में लपेटता है, एक सहायक जिसे अक्सर `ask` कहा जाता है।

प्रतिभागी हैं:

- **Actor**: निजी स्थिति और एक व्यवहार जो एक संदेश संभालता है।
- **Mailbox**: actor की प्रतीक्षा कर रहे संदेशों की एक कतार।
- **Actor संदर्भ (पता)**: दूसरे कोड के पास एकमात्र handle; यह भेजने का समर्थन करता है और कुछ नहीं।
- **Actor सिस्टम (runtime)**: actors बनाता है, उन्हें threads पर schedule करता है, संदेश route करता है, और, वितरित runtimes में, actors को nodes पर रखता है।
- **Supervisor**: एक parent actor या runtime नीति जो तय करती है कि एक actor विफल होने पर क्या होता है, आमतौर पर उसे ताज़ा स्थिति के साथ restart करना, जैसे [लेट इट क्रैश](../लेट-इट-क्रैश/) और [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/) में।

सामान्य runtimes गारंटी देते हैं कि एक भेजने वाले से एक प्राप्तकर्ता तक संदेश भेजे गए क्रम में आते हैं, और इससे अधिक कुछ नहीं। मशीनों के बीच delivery अधिकतम एक बार है जब तक आप स्वयं स्वीकृति और पुनःप्रयास न जोड़ें।

## संरचना

```mermaid
flowchart LR
    C1[Checkout request A] -- reserve --> MB
    C2[Checkout request B] -- reserve --> MB
    C3[Restock job] -- restock --> MB
    subgraph A[Actor: inventory/KETTLE-01]
        MB[(Mailbox)] --> B[Behavior: one message at a time]
        B --> S[(Private state: available, reservations)]
    end
    B -- reply --> C1
    B -- reply --> C2
    SUP[Supervisor] -. restarts on failure .-> A
```

कई भेजने वाले एक mailbox में समवर्ती रूप से संदेश डालते हैं, और वही एकमात्र साझा संरचना है। actor mailbox को क्रमिक रूप से ख़ाली करता है, अपनी निजी स्थिति पढ़ता और लिखता है, और संदेश वापस भेजकर उत्तर देता है। अगर एक संदेश संभालना विफल होता है, तो supervisor एक आधी-अपडेट स्थिति को अगले संदेश की सेवा करने देने के बजाय actor की स्थिति को एक ताज़ा instance से बदलता है।

## उदाहरण

निम्नलिखित न्यूनतम actor runtime आवश्यक बातें दिखाने के लिए पर्याप्त है: पते, mailboxes, `await` के पार भी क्रमिक प्रसंस्करण, एक dead-letter पथ के साथ सीमित mailboxes, एक विफलता-पर-restart पर्यवेक्षण नीति, और request-reply के लिए एक `ask` सहायक।

```typescript
export interface ActorRef<M> {
  readonly address: string;
  tell(message: M): void;
}

export interface Actor<M> {
  receive(message: M, self: ActorRef<M>): void | Promise<void>;
}

class Mailbox<M> implements ActorRef<M> {
  private readonly queue: M[] = [];
  private draining = false;
  private actor: Actor<M>;

  constructor(
    readonly address: string,
    private readonly create: () => Actor<M>,
    private readonly system: ActorSystem,
    private readonly capacity: number,
  ) {
    this.actor = create();
  }

  tell(message: M): void {
    if (this.queue.length >= this.capacity) {
      this.system.deadLetter(this.address, message);
      return;
    }
    this.queue.push(message);
    if (!this.draining) {
      this.draining = true;
      queueMicrotask(() => void this.drain());
    }
  }

  private async drain(): Promise<void> {
    while (this.queue.length > 0) {
      const message = this.queue.shift() as M;
      try {
        await this.actor.receive(message, this); // the next message waits, even across awaits
      } catch (error) {
        this.system.reportFailure(this.address, error);
        this.actor = this.create(); // supervision: discard possibly corrupt state
      }
    }
    this.draining = false;
  }
}

export class ActorSystem {
  private readonly actors = new Map<string, ActorRef<unknown>>();

  spawn<M>(address: string, create: () => Actor<M>, capacity = 10_000): ActorRef<M> {
    if (this.actors.has(address)) throw new Error(`Actor ${address} already exists`);
    const ref = new Mailbox<M>(address, create, this, capacity);
    this.actors.set(address, ref);
    return ref;
  }

  lookup<M>(address: string): ActorRef<M> | undefined {
    return this.actors.get(address) as ActorRef<M> | undefined;
  }

  deadLetter(address: string, message: unknown): void {
    console.warn(`dead letter for ${address}`, message);
  }

  reportFailure(address: string, error: unknown): void {
    console.error(`actor ${address} failed; restarting`, error);
  }
}

export type ReplyTo<R> = (reply: R) => void;

export function ask<M, R>(target: ActorRef<M>, build: (replyTo: ReplyTo<R>) => M, timeoutMs = 1_000): Promise<R> {
  const { promise, resolve, reject } = Promise.withResolvers<R>();
  const timer = setTimeout(() => reject(new Error(`ask to ${target.address} timed out`)), timeoutMs);
  target.tell(build((reply) => {
    clearTimeout(timer);
    resolve(reply);
  }));
  return promise;
}
```

अब inventory actor। ध्यान दें कि यह एक आरक्षण के बीच में एक स्थायी journal write की प्रतीक्षा करता है, ठीक वहाँ जहाँ ऊपर का सादा फ़ंक्शन ग़लत हुआ। mailbox गारंटी देता है कि इस SKU के लिए कोई दूसरा संदेश write पूरा होने और स्थिति अपडेट होने तक नहीं संभाला जाता।

```typescript
type ReserveResult =
  | { ok: true; remaining: number }
  | { ok: false; reason: "insufficient-stock" | "duplicate-order" };

type InventoryMessage =
  | { type: "reserve"; orderId: string; quantity: number; replyTo: ReplyTo<ReserveResult> }
  | { type: "release"; orderId: string }
  | { type: "restock"; quantity: number };

interface ReservationJournal {
  append(entry: { sku: string; orderId: string; delta: number }): Promise<void>;
}

class SkuInventory implements Actor<InventoryMessage> {
  private readonly reservations = new Map<string, number>();

  constructor(
    private readonly sku: string,
    private available: number,
    private readonly journal: ReservationJournal,
  ) {}

  async receive(message: InventoryMessage): Promise<void> {
    switch (message.type) {
      case "reserve": {
        if (this.reservations.has(message.orderId)) {
          return message.replyTo({ ok: false, reason: "duplicate-order" });
        }
        if (this.available < message.quantity) {
          return message.replyTo({ ok: false, reason: "insufficient-stock" });
        }
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: -message.quantity });
        this.available -= message.quantity;
        this.reservations.set(message.orderId, message.quantity);
        return message.replyTo({ ok: true, remaining: this.available });
      }
      case "release": {
        const quantity = this.reservations.get(message.orderId);
        if (quantity === undefined) return;
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: quantity });
        this.reservations.delete(message.orderId);
        this.available += quantity;
        return;
      }
      case "restock":
        this.available += message.quantity;
        return;
    }
  }
}
```

पाँच ख़रीदार तीन kettles के लिए दौड़ते हैं। कहीं भी कोई locks नहीं दिखते, और ठीक तीन आरक्षण सफल होते हैं:

```typescript
declare const journal: ReservationJournal;
declare function loadAvailable(sku: string): number; // from the last snapshot plus journal

const system = new ActorSystem();
const kettle = system.spawn<InventoryMessage>(
  "inventory/KETTLE-01",
  () => new SkuInventory("KETTLE-01", loadAvailable("KETTLE-01"), journal),
);

const results = await Promise.all(
  ["o-101", "o-102", "o-103", "o-104", "o-105"].map((orderId) =>
    ask<InventoryMessage, ReserveResult>(kettle, (replyTo) => ({ type: "reserve", orderId, quantity: 1, replyTo })),
  ),
);

console.log(results.filter((r) => r.ok).length); // 3
```

`spawn` को दी गई factory पुनर्प्राप्ति पथ भी है: जब actor विफल होता है, तो runtime उसे फिर से कॉल करता है, और नया instance journal से अपनी स्थिति फिर से load करता है, जहाँ actors और [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) स्वाभाविक रूप से एक साथ फ़िट होते हैं।

## कब उपयोग करें

- कई स्वतंत्र इकाइयाँ (खाते, carts, devices, game sessions, chat rooms) हर एक commands की एक धारा प्राप्त करती हैं और उन्हें सुसंगत प्रति-इकाई स्थिति चाहिए।
- विवाद कुछ गर्म इकाइयों पर केंद्रित होता है, और आप एक वैश्विक lock के बिना प्रति-इकाई क्रमबद्धता चाहते हैं।
- सिस्टम को मशीनों के पार scale करना होगा, और आप स्थानीय और दूरस्थ रूप से एक ही programming मॉडल चाहते हैं।
- विफलताओं को अलग करके प्रभावित component को restart करके स्वचालित रूप से पुनर्प्राप्त किया जाना चाहिए।
- कार्यभार स्वाभाविक रूप से इवेंट-चालित है: उपयोगकर्ताओं, devices, या दूसरी सर्विसों से संदेश स्थिति बदलाव और आगे के संदेश ट्रिगर करते हैं।

## कब उपयोग न करें

- समस्या एक बड़े array या dataset पर डेटा समानांतरता है। [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) या एक parallel collection उपयोग करें; actors मदद किए बिना messaging ओवरहेड जोड़ते हैं।
- एक ऑपरेशन को कई इकाइयों में एक परमाणु बदलाव चाहिए। actors केवल प्रति-actor संगति देते हैं; cross-actor invariants को एक [सागा](../सागा/) या एक transactional store चाहिए।
- आपका सिस्टम एक ऐसे डेटाबेस पर एक सीधी request-response CRUD सर्विस है जो पहले से समवर्तिता अच्छी तरह संभालता है।
- आपको हर जगह सख़्त request-reply चाहिए। अगर हर संदेश के बाद एक `ask` आता है जो कॉलर को रोकता है, तो आपने अतिरिक्त चरणों के साथ धीमी दूरस्थ प्रक्रिया कॉलें बनाई हैं।
- टीम debugging और अवलोकनीयता tooling में निवेश नहीं कर सकती जिसकी asynchronous संदेश प्रवाहों को ज़रूरत है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| actor स्थिति के चारों ओर कोई locks नहीं; उस स्थिति पर races निर्माण से असंभव हैं | हर actor एक क्रमबद्धता बिंदु है और एक bottleneck बन सकता है |
| एक अकेली प्रक्रिया से एक cluster तक एक मॉडल | asynchronous प्रवाहों को call stacks से trace और debug करना कठिन है |
| विफलताएँ supervisors द्वारा सीमित और पुनर्प्राप्त की जाती हैं | कोई वैश्विक संगति नहीं; बहु-actor invariants को अतिरिक्त protocols चाहिए |
| प्रति-इकाई स्थिति के लिए स्वाभाविक फ़िट, गति के लिए memory में रखी | असीमित mailboxes memory ख़त्म होने तक अधिभार छिपाते हैं |
| प्रति-इकाई throughput का अनुमान लगाना आसान, क्योंकि एक actor एक समय में एक संदेश संभालता है | संदेश क्रम केवल प्रति भेजने वाला-प्राप्तकर्ता जोड़ी गारंटीकृत है |

केंद्रीय तनाव अलगाव और समन्वय के बीच है। अलगाव वह है जो actors को सुरक्षित और scalable बनाता है: हर एक अपनी स्थिति के साथ एक छोटा क्रमिक program है। actors में फैली हर आवश्यकता दूसरी ओर खींचती है और उसे स्पष्ट protocols से पूरा करना होगा, जैसे request-reply, sagas, या आम सहमति। actors तब सबसे अच्छा काम करते हैं जब आप उनकी सीमाएँ उन रेखाओं पर चुनते हैं जहाँ आपके domain में पहले से स्वतंत्र संगति है, आमतौर पर प्रति aggregate या इकाई एक actor, ताकि अधिकांश संदेशों को सही होने के लिए केवल एक actor चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **mailboxes सीमित करें।** एक असीमित mailbox अधिभार को memory वृद्धि और latency में बदलता है। इसे सीमित करें, और तय करें कि भरा होने पर क्या होता है: dead letters में गिराएँ, भेजने वाले को अस्वीकार करें, या [बैकप्रेशर](../बैकप्रेशर/) लागू करें।
- **एक actor के अंदर कभी blocking न करें।** एक synchronous sleep या एक blocking I/O कॉल उसके पीछे हर संदेश को रोकती है। कुछ threads पर कई actors schedule करने वाले runtimes में, यह दूसरे actors को भी रोकती है।
- **awaits के साथ सावधान रहें।** उदाहरण actor को `await` के पार व्यस्त रखता है, जो सुरक्षित डिफ़ॉल्ट है। कुछ runtimes इसके बजाय एक actor को प्रतीक्षा करते समय दूसरे संदेश संसाधित करने देते हैं (“reentrancy”); वह throughput सुधारता है और ऐसी interleavings फिर से प्रस्तुत करता है जिनके बारे में आपको तर्क करना होगा।
- **अपरिवर्तनीय संदेश भेजें।** अगर एक संदेश एक परिवर्तनशील object रखता है जिसे भेजने वाला बदलता रहता है, तो आपके पास फिर से साझा स्थिति है।
- **संदेशों को idempotent बनाएँ।** वितरित actor runtimes अधिकतम एक बार या कम से कम एक बार deliver कर सकते हैं; एक ऑर्डर या request पहचानकर्ता रखें, जैसा ऊपर `orderId` करता है, ताकि पुनःप्रयास हानिरहित हों।
- **पहचान सावधानी से चुनें।** ऑर्लियन्स जैसे virtual actor runtimes एक actor को पहचान से माँग पर सक्रिय करते हैं, जो स्पष्ट जीवनचक्र प्रबंधन हटाता है। क्लासिक runtimes को आपसे actors को स्वयं spawn, locate, और stop करने की अपेक्षा है।
- **actors को state machines के रूप में टेस्ट करें।** एक अकेले actor instance को संदेशों का एक अनुक्रम दें और उत्तरों और स्थिति पर assert करें; क्रमिक गारंटी इन tests को नियतात्मक बनाती है।

## ज्ञात उपयोग

- बीम virtual machine पर एरलैंग और एलिक्सिर, जहाँ हल्की processes, mailboxes, links, और OTP supervisors भाषा का मूल हैं। एरिक्सन ने इस पर telecom switches बनाए, और व्हाट्सऐप ने अपना messaging backend एरलैंग पर बनाया।
- अक्का, JVM के लिए actor toolkit, Scala और Java सर्विसों के लिए उपयोग होता है।
- माइक्रोसॉफ़्ट ऑर्लियन्स, जिसने .NET के लिए virtual actors प्रस्तुत किए और Halo online सर्विसों में उपयोग हुआ।
- गो, .NET, और कोटलिन के लिए प्रोटो.एक्टर, और डैपर का actor building block।
- रे, जो stateful वितरित पाइथन कार्यभारों के लिए actors देता है।
- क्लाउडफ़्लेयर ड्यूरेबल ऑब्जेक्ट्स, पहचान से संबोधित single-threaded stateful objects।

## संबंधित पैटर्न

- [कम्युनिकेटिंग सीक्वेंशियल प्रोसेस](../कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस/): भी संदेश भेजना, लेकिन processes अनाम हैं और नामित channels से बात करती हैं, आमतौर पर synchronous सौंपने के साथ; actors नामित हैं और mailboxes को asynchronously भेजते हैं।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): एक object जिसकी method कॉलें कतार में डाली जाती हैं और उसके अपने thread पर निष्पादित होती हैं, futures लौटाते हुए; एक अकेले actor का एक object-oriented संबंधी।
- [लेट इट क्रैश](../लेट-इट-क्रैश/): त्रुटि-संचालन दर्शन जिसे actor पर्यवेक्षण व्यावहारिक बनाता है।
- [सुपरवाइज़र ट्री](../सुपरवाइज़र-ट्री/): actors को पदानुक्रमों में व्यवस्थित करता है जो विफल children को restart करते हैं।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): स्थिति अपडेट करने वाली एक कतार और एक thread, एक अकेले component पर लागू वही विचार।
- [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/): वह समस्या जिसे actors हटाते हैं।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): एक actor के उत्तर की प्रतीक्षा करने का सामान्य तरीक़ा।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): एक स्थायी journal जिससे एक restart हुआ actor अपनी स्थिति फिर से बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Carl Hewitt, Peter Bishop, और Richard Steiger, “A Universal Modular ACTOR Formalism for Artificial Intelligence”, Proceedings of the 3rd International Joint Conference on Artificial Intelligence (IJCAI), 1973।
- Gul Agha, *Actors: A Model of Concurrent Computation in Distributed Systems*, MIT Press, 1986।
- Joe Armstrong, “Making reliable distributed systems in the presence of software errors”, PhD शोध-प्रबंध, Royal Institute of Technology (KTH), Stockholm, 2003।
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, दूसरा संस्करण, Pragmatic Bookshelf, 2013।
- Vaughn Vernon, *Reactive Messaging Patterns with the Actor Model*, Addison-Wesley, 2015।
- Philip A. Bernstein, Sergey Bykov, Alan Geller, Gabriel Kliot, और Jorgen Thelin, “Orleans: Distributed Virtual Actors for Programmability and Scalability”, Microsoft Research Technical Report MSR-TR-2014-41, 2014।
- Microsoft, “Microsoft Orleans overview”। <https://learn.microsoft.com/en-us/dotnet/orleans/overview>
- Erlang/OTP दस्तावेज़ीकरण, “Design Principles”। <https://www.erlang.org/doc/system/design_principles.html>
- Akka दस्तावेज़ीकरण, “Introduction to Actors”। <https://doc.akka.io/libraries/akka-core/current/typed/actors.html>
- Wikipedia, “Actor model”। <https://en.wikipedia.org/wiki/Actor_model>
