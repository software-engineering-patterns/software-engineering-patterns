---
title: एक्टिव ऑब्जेक्ट
slug: एक्टिव-ऑब्जेक्ट
category: concurrency
kind: pattern
summary: एक object को उसका अपना नियंत्रण thread और एक request कतार दें, ताकि कॉलर उसके methods को asynchronously invoke करें और एक future वापस पाएँ जबकि object उन्हें एक समय में एक चलाता है।
aliases:
  - सक्रिय वस्तु
  - एक्टिव ऑब्जेक्ट
  - समवर्ती वस्तु
  - Active Object
  - Concurrent Object
tags:
  - concurrency
  - asynchronous
  - posa2
  - futures
related:
  - मॉनिटर-ऑब्जेक्ट
  - फ़्यूचर-और-प्रॉमिस
  - एक्टर-मॉडल
  - कमांड
  - प्रॉक्सी
  - प्रोड्यूसर-कंज़्यूमर
  - हाफ़-सिंक-हाफ़-एसिंक
  - थ्रेड-पूल
---
# एक्टिव ऑब्जेक्ट

## सारांश

एक सक्रिय वस्तु एक method को कॉल करने को उसे चलाने से अलग करती है। एक proxy हर कॉल को एक request object में बदलता है, उसे एक कतार पर रखता है, और तुरंत कॉलर को एक future सौंपता है। object के अपने नियंत्रण thread पर चलने वाला एक scheduler कतार से requests लेता है और उन्हें वास्तविक कार्यान्वयन के विरुद्ध एक समय में एक निष्पादित करता है, इसलिए कार्यान्वयन को कभी lock की ज़रूरत नहीं होती।

## अन्य नाम

समवर्ती वस्तु (Concurrent Object), POSA2 में सूचीबद्ध उपनाम। कई actor libraries भी अपने actors को सक्रिय वस्तुओं के रूप में वर्णित करती हैं।

## उद्देश्य

method invocation को method निष्पादन से अलग करें, ताकि clients एक object को बिना रुके समवर्ती रूप से कॉल कर सकें, जबकि object उन कॉलों को अपने thread में क्रमिक रूप से संसाधित करता है और उन्हें चलाने का क्रम तय कर सकता है।

## समस्या

एक online दुकान की inventory सर्विस की कल्पना करें। Checkout, returns desk, warehouse scanner app, और एक रात का restock job सभी एक ही SKUs के स्टॉक स्तर बदलते हैं। हर ऑपरेशन वर्तमान मात्रा पढ़ता है, एक नियम जाँचता है (“शून्य से नीचे कभी न बेचें”, “marketplace orders के लिए पाँच इकाइयाँ रोकें”), नई मात्रा डेटाबेस में लिखता है, और एक इवेंट प्रकाशित करता है।

एक multithreaded runtime में, दो checkouts एक ही क्षण में “3 इकाइयाँ बचीं” पढ़ सकते हैं और दोनों 2 बेच सकते हैं। Node.js में आप सोच सकते हैं कि अकेला thread आपकी रक्षा करता है, लेकिन ऐसा नहीं: हर ऑपरेशन डेटाबेस write की प्रतीक्षा करता है, और जब वह प्रतीक्षा करता है, तो एक और ऑपरेशन चलकर पुरानी मात्रा पढ़ता है। किसी भी तरह आपके पास एक [race condition](https://en.wikipedia.org/wiki/Race_condition) है।

स्पष्ट सुधार हर method के चारों ओर एक lock है। यह तब तक काम करता है जब तक methods दिलचस्प न हो जाएँ। स्टॉक से बाहर एक item के लिए एक आरक्षण को विफल होने के बजाय restock job की प्रतीक्षा करनी चाहिए। request पथ पर कॉलरों को डेटाबेस धीमा होने पर रुकना नहीं चाहिए। और हर नया method एक और स्थान है जहाँ कोई lock लेना भूल सकता है, या ग़लत क्रम में दो locks ले सकता है।

आप जो चाहते हैं वह यह है कि inventory एक काउंटर के पीछे एक अकेले क्लर्क की तरह व्यवहार करे: हर कोई एक request पर्ची छोड़ता है और एक दावा टिकट पाता है, और क्लर्क पर्चियों पर उस क्रम में काम करता है जो क्लर्क चुनता है।

## संदर्भ और प्रभावी कारक

- **कॉलरों को रुकना नहीं चाहिए।** request handlers काम भेजकर दूसरी चीज़ों पर आगे बढ़ना चाहते हैं, परिणाम बाद में एकत्र करते हुए।
- **स्थिति सरल रहनी चाहिए।** स्टॉक स्तरों का मालिक कोड लिखना और टेस्ट करना आसान है अगर वह मान सके कि उसके चलते समय कुछ और स्थिति को नहीं छूता।
- **कुछ कॉलों को एक स्थिति की प्रतीक्षा करनी होगी।** एक आरक्षण को स्टॉक आने तक प्रतीक्षा करनी पड़ सकती है, और उस प्रतीक्षा को असंबंधित कॉलों को नहीं रोकना चाहिए।
- **क्रम मायने रखता है, लेकिन हमेशा पहले-आओ-पहले-पाओ नहीं।** restocks को उनकी प्रतीक्षा कर रहे आरक्षणों से आगे कूदना चाहिए।
- **समवर्तिता का ओवरहेड है।** प्रति कॉल एक कतार, एक scheduler, और एक context switch एक सीधी method कॉल से अधिक लागत है।

## समाधान

object को एक सार्वजनिक चेहरे में बाँटें जिसे कॉलर देखते हैं और एक निजी engine में जो काम करता है, एक कतार से जुड़े।

प्रतिभागी हैं:

- **Proxy**: वास्तविक object जैसे ही methods उजागर करता है। हर method अपने arguments को एक method request में पैक करता है, उसे कतार में डालता है, और एक [future](https://en.wikipedia.org/wiki/Futures_and_promises) (TypeScript में एक `Promise`) लौटाता है। यह क्लासिक अर्थ में एक [प्रॉक्सी](../प्रॉक्सी/) है।
- **Method request**: एक [कमांड](../कमांड/) object जो कॉल के arguments, एक guard जो बताता है कि क्या कॉल अभी चल सकती है, और उसे चलाने वाला कोड रखता है।
- **Activation सूची**: लंबित method requests की कतार।
- **Scheduler**: सक्रिय वस्तु के नियंत्रण thread में चलता है। यह बार-बार activation सूची से एक चलाने योग्य request चुनता है (जिसका guard सत्य हो) और उसे निष्पादित करता है।
- **Servant**: वास्तविक कार्यान्वयन। केवल scheduler इसे कॉल करता है, एक समय में एक request, इसलिए यह सादी, असमकालिक स्थिति रखता है।
- **Future**: अंतिम परिणाम या त्रुटि के लिए कॉलर का handle।

guard वह है जो इसे एक class के सामने एक कतार से अधिक बनाता है। एक method request जिसकी पूर्व-शर्त असत्य है सूची पर रहता है जबकि बाद के requests चलते हैं, और scheduler हर स्थिति बदलाव के बाद उसे फिर से जाँचता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Proxy
    participant A as Activation list
    participant S as Scheduler
    participant V as Servant
    C->>P: reserve(order, sku, qty)
    P->>A: enqueue(MethodRequest)
    P-->>C: Promise
    S->>A: take next runnable request
    A-->>S: MethodRequest (guard true)
    S->>V: reserve(order, sku, qty)
    V-->>S: reservation id
    S-->>C: resolve Promise
```

client की कॉल proxy द्वारा request कतार में डालते ही लौट आती है। तब से client केवल एक future रखता है। scheduler, जो servant का मालिक है, उन requests को कतार से निकालता है जिनके guards पास होते हैं, उन्हें बारी-बारी से चलाता है, और हर future को निपटाता है। जिन requests के guards विफल होते हैं वे तब तक कतार में रहते हैं जब तक एक बाद का request servant की स्थिति नहीं बदलता।

## उदाहरण

यह उदाहरण inventory ऑपरेशनों को एक async scheduler लूप में क्रमबद्ध करता है। servant के methods डेटाबेस writes की प्रतीक्षा करते हैं, और scheduler अगला शुरू करने से पहले हर एक के पूरा होने की प्रतीक्षा करता है, इसलिए कोई दो ऑपरेशन कभी आपस में नहीं मिलते। आरक्षण वैकल्पिक रूप से स्टॉक आने की प्रतीक्षा कर सकते हैं।

```typescript
interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Runnable {
  readonly name: string;
  canRun(): boolean;
  run(): Promise<void>;
  fail(reason: unknown): void;
}

class MethodRequest<T> implements Runnable {
  private readonly result = deferred<T>();

  constructor(
    readonly name: string,
    private readonly body: () => Promise<T>,
    private readonly guard: () => boolean = () => true,
  ) {}

  get promise(): Promise<T> {
    return this.result.promise;
  }

  canRun(): boolean {
    return this.guard();
  }

  async run(): Promise<void> {
    try {
      this.result.resolve(await this.body());
    } catch (error) {
      this.result.reject(error);
    }
  }

  fail(reason: unknown): void {
    this.result.reject(reason);
  }
}

export class QueueFullError extends Error {}

class Scheduler {
  private readonly activationList: Runnable[] = [];
  private wake: (() => void) | undefined;
  private stopped = false;
  private readonly loop: Promise<void>;

  constructor(private readonly capacity: number) {
    this.loop = this.dispatch();
  }

  submit<T>(request: MethodRequest<T>): Promise<T> {
    if (this.stopped) return Promise.reject(new Error("scheduler stopped"));
    if (this.activationList.length >= this.capacity) {
      return Promise.reject(new QueueFullError(`${request.name}: activation list full`));
    }
    this.activationList.push(request);
    this.nudge();
    return request.promise;
  }

  // Re-check guards, for example after a deadline passes.
  nudge(): void {
    this.wake?.();
    this.wake = undefined;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.nudge();
    await this.loop;
    for (const pending of this.activationList.splice(0)) {
      pending.fail(new Error("scheduler stopped"));
    }
  }

  private async dispatch(): Promise<void> {
    while (!this.stopped) {
      const index = this.activationList.findIndex((r) => r.canRun());
      if (index >= 0) {
        const [next] = this.activationList.splice(index, 1);
        await next!.run(); // one request at a time, even across awaits
        continue;
      }
      await new Promise<void>((resolve) => (this.wake = resolve));
    }
  }
}

interface StockStore {
  saveLevel(sku: string, quantity: number): Promise<void>;
  saveReservation(orderId: string, sku: string, quantity: number): Promise<string>;
}

export class InsufficientStockError extends Error {}

// The servant: plain state, no locks.
class InventoryServant {
  private readonly levels = new Map<string, number>();

  constructor(private readonly store: StockStore) {}

  available(sku: string): number {
    return this.levels.get(sku) ?? 0;
  }

  async restock(sku: string, quantity: number): Promise<number> {
    const next = this.available(sku) + quantity;
    await this.store.saveLevel(sku, next);
    this.levels.set(sku, next);
    return next;
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<string> {
    const current = this.available(sku);
    if (current < quantity) {
      throw new InsufficientStockError(`${sku}: wanted ${quantity}, have ${current}`);
    }
    await this.store.saveLevel(sku, current - quantity);
    this.levels.set(sku, current - quantity);
    return this.store.saveReservation(orderId, sku, quantity);
  }
}

// The proxy: the only thing callers see.
export class Inventory {
  constructor(
    private readonly servant: InventoryServant,
    private readonly scheduler: Scheduler,
  ) {}

  restock(sku: string, quantity: number): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("restock", () => this.servant.restock(sku, quantity)),
    );
  }

  reserve(orderId: string, sku: string, quantity: number, waitMs = 0): Promise<string> {
    const deadline = Date.now() + waitMs;
    if (waitMs > 0) setTimeout(() => this.scheduler.nudge(), waitMs);
    return this.scheduler.submit(
      new MethodRequest(
        "reserve",
        () => this.servant.reserve(orderId, sku, quantity),
        // Run when stock is there, or when it is time to give up and fail.
        () => this.servant.available(sku) >= quantity || Date.now() >= deadline,
      ),
    );
  }

  available(sku: string): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("available", async () => this.servant.available(sku)),
    );
  }

  shutdown(): Promise<void> {
    return this.scheduler.stop();
  }
}

export function createInventory(store: StockStore): Inventory {
  return new Inventory(new InventoryServant(store), new Scheduler(10_000));
}
```

यहाँ यह उपयोग में है। दो checkouts अंतिम इकाइयों के लिए दौड़ते हैं, और एक backorder एक क्षण बाद आने वाले restock की प्रतीक्षा करता है।

```typescript
const store: StockStore = {
  async saveLevel() {
    await new Promise((r) => setTimeout(r, 20)); // simulated database latency
  },
  async saveReservation(orderId) {
    return `res-${orderId}`;
  },
};

const inventory = createInventory(store);
await inventory.restock("SKU-BLUE-MUG", 3);

const results = await Promise.allSettled([
  inventory.reserve("A-100", "SKU-BLUE-MUG", 2),
  inventory.reserve("A-101", "SKU-BLUE-MUG", 2),          // fails: only 1 left
  inventory.reserve("A-102", "SKU-BLUE-MUG", 4, 5_000),   // waits for stock
  (async () => {
    await new Promise((r) => setTimeout(r, 100));
    return inventory.restock("SKU-BLUE-MUG", 10);
  })(),
]);

console.log(results.map((r) => r.status)); // fulfilled, rejected, fulfilled, fulfilled
console.log(await inventory.available("SKU-BLUE-MUG")); // 7
await inventory.shutdown();
```

servant `reserve` के बीच में एक 20 ms write की प्रतीक्षा करता है, जो ठीक वह जगह है जहाँ एक भोली async class एक दूसरे आरक्षण को बासी स्टॉक पढ़ने देगी। यहाँ यह नहीं हो सकता, क्योंकि scheduler वर्तमान के निपटने तक अगला request शुरू नहीं करता। backorder (`A-102`) activation सूची पर बैठता है जबकि दूसरा काम चलता है, और restock का आगमन उसके guard को सत्य बनाता है।

## कब उपयोग करें

- कई कॉलर एक stateful component पर ऑपरेशन invoke करते हैं, और आप चाहते हैं कि component का कोड ऐसे लिखा जाए जैसे वह single-threaded हो।
- कॉलरों को रुकने के बजाय एक future वापस मिलना चाहिए, उदाहरण के लिए एक UI thread जिसे प्रतिक्रियाशील रहना है या अपने timeout वाला एक request handler।
- कुछ ऑपरेशनों की पूर्व-शर्तें हैं जो बाद में सत्य हो सकती हैं, और आप चाहते हैं कि वे दूसरे ऑपरेशनों को रोके बिना प्रतीक्षा करें।
- आप निष्पादन क्रम को इसके बजाय एक नीति (प्राथमिकता, निष्पक्षता, समय-सीमा) से नियंत्रित करना चाहते हैं कि जिसने पहले lock पकड़ा।
- object एक ऐसे संसाधन को लपेटता है जिसे केवल एक thread से छुआ जाना चाहिए, जैसे एक UI toolkit, एक hardware device, या एक non-thread-safe client library।

## कब उपयोग न करें

- ऑपरेशन छोटे हैं और विवाद कम है। एक [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) या एक सरल lock प्रति कॉल एक कतार और एक context switch से कहीं कम लागत है।
- कॉलरों को परिणाम तुरंत चाहिए और वे वैसे भी अगली पंक्ति पर future की प्रतीक्षा करेंगे; आपने latency जोड़ी है और कुछ नहीं पाया।
- काम CPU-बद्ध और समानांतर करने योग्य है। एक सक्रिय वस्तु एक समय में एक request चलाती है; इसके बजाय एक [थ्रेड पूल](../थ्रेड-पूल/) या [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) उपयोग करें।
- आपको कई स्वतंत्र components चाहिए जो हर एक अपनी स्थिति क्रमबद्ध करें और एक-दूसरे को संदेश भेजें। वह एक हाथ से बनी सक्रिय वस्तु के बजाय, अपने पर्यवेक्षण और पते के साथ, [एक्टर मॉडल](../एक्टर-मॉडल/) है।
- स्थिति एक डेटाबेस में रहती है जो पहले से ट्रांज़ैक्शन या [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) देता है; memory में क्रमबद्ध करना उस काम को दोहराता है और दो instances चलाते ही टूटता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| servant कोड को locks की ज़रूरत नहीं और उसके बारे में तर्क करना आसान है | हर कॉल allocation, कतार, और एक thread या task hop के लिए भुगतान करती है |
| कॉलर कभी servant पर नहीं रुकते | परिणाम बाद में आते हैं; कॉलरों को futures और त्रुटियाँ asynchronously संभालनी होंगी |
| guards कॉलों को दूसरों को रोके बिना पूर्व-शर्तों की प्रतीक्षा करने देते हैं | एक guard जो कभी सत्य नहीं होता एक request को हमेशा कतार में छोड़ता है जब तक आप समय-सीमाएँ न जोड़ें |
| scheduler क्रम नीतियाँ लागू कर सकता है | एक scheduler एक throughput छत और विवाद का एक अकेला बिंदु है |
| servant को अपने आप, synchronously टेस्ट करना आसान | debugging कठिन है: stack traces कतार पर रुकते हैं |

केंद्रीय तनाव object के अंदर सरलता और उसके किनारों पर लागत के बीच है। सारे समकालन को एक कतार में ले जाना servant को तुच्छ रूप से सही बनाता है, लेकिन हर कॉलर अब asynchrony से निपटता है, और कतार bottleneck बनती है। एक सक्रिय वस्तु तब उपयोग करें जब जटिल, stateful लॉजिक का सहीपन हर कॉल की latency से अधिक मूल्यवान हो, और activation सूची को सीमित करें ताकि कॉलरों की बाढ़ बिना सीमा के कतार में जाने के बजाय अस्वीकार हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **activation सूची को सीमित करें।** एक असीमित कतार memory ख़त्म होने तक अधिभार छिपाती है। एक स्पष्ट त्रुटि से अस्वीकार करें, जैसा `QueueFullError` करता है, और कॉलरों को [लोड शेडिंग](../लोड-शेडिंग/) लागू करने या पीछे हटने दें।
- **guards को समय-सीमाएँ दें।** बिना timeout वाला एक guarded request होने की प्रतीक्षा में एक leak है। उदाहरण समय-सीमा बीतने पर scheduler को धक्का देता है ताकि request चलकर साफ़ विफल हो सके।
- **चलाने योग्य requests के लिए स्कैनिंग O(n) है।** कतार में सैकड़ों requests के लिए यह ठीक है। अधिक के लिए, प्रति guard स्थिति अलग कतारें रखें और केवल उन्हें फिर से जाँचें जिन्हें एक स्थिति बदलाव प्रभावित कर सकता है।
- **वास्तविक threads।** Java या C++ में, scheduler एक समर्पित thread पर चलता है और activation सूची एक thread-safe कतार है। JavaScript में आप servant को एक worker (`worker_threads` या एक Web Worker) में रख सकते हैं और `postMessage` को activation सूची के रूप में उपयोग कर सकते हैं, जो arguments कॉपी करने की क़ीमत पर कॉलर के साथ वास्तविक समानांतरता जोड़ता है।
- **servant से proxy में वापस कॉल करके उसकी प्रतीक्षा न करें।** scheduler वर्तमान request चलाने में व्यस्त है, इसलिए नेस्टेड request कभी शुरू नहीं हो सकता: एक स्व-deadlock।
- **servant को सीधे टेस्ट करें।** यह एक सादी class है; इसके नियमों को synchronously unit-test करें और क्रम और guard व्यवहार के लिए कुछ एकीकरण tests रखें।

## ज्ञात उपयोग

- लैवेंडर और श्मिट संचार gateways में और एसीई (ADAPTIVE Communication Environment) C++ framework में इसके उपयोग से पैटर्न का वर्णन करते हैं, जो सक्रिय वस्तुएँ बनाने के लिए `ACE_Task` और `ACE_Activation_Queue` देता है।
- एंड्रॉइड के `Looper` और `Handler` एक thread को एक सक्रिय वस्तु में बदलते हैं: दूसरे threads handler को संदेश भेजते हैं, और looper उन्हें अपने thread पर चलाता है।
- स्विंग (`SwingUtilities.invokeLater`) और डब्ल्यूपीएफ़ (`Dispatcher.InvokeAsync`) जैसे UI toolkits UI thread को एक सक्रिय वस्तु बनाते हैं जो सारी widget स्थिति की मालिक है।
- अक्का और माइक्रोसॉफ़्ट ऑर्लियन्स जैसे actor runtimes विचार को सामान्यीकृत करते हैं: हर actor एक mailbox और एक अकेले तार्किक thread वाली एक सक्रिय वस्तु है।

## संबंधित पैटर्न

- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): synchronous विकल्प। कॉलर इसे object के thread को सौंपने के बजाय एक lock के तहत अपने thread पर method चलाते हैं।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): वह परिणाम handle जो हर सक्रिय वस्तु method लौटाता है।
- [कमांड](../कमांड/): method request एक guard वाला एक command object है।
- [प्रॉक्सी](../प्रॉक्सी/): पैटर्न का client-सामने आधा हिस्सा।
- [एक्टर मॉडल](../एक्टर-मॉडल/): कई सक्रिय वस्तुएँ जो केवल संदेशों से संवाद करती हैं, पते और पर्यवेक्षण के साथ।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): activation सूची एक अकेले उपभोक्ता वाली एक producer-consumer कतार है।
- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): अक्सर asynchronous और synchronous आधों के बीच कतार परत के रूप में सक्रिय वस्तुएँ उपयोग करता है।
- [थ्रेड पूल](../थ्रेड-पूल/): जब requests स्वतंत्र हों और आप क्रमबद्धता के बजाय समानांतरता चाहें तो आप इसकी ओर हाथ बढ़ाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> अध्याय 5 Active Object को कवर करता है।
- R. Greg Lavender और Douglas C. Schmidt, “Active Object: An Object Behavioral Pattern for Concurrent Programming”, *Pattern Languages of Program Design 2* में, John Vlissides, James Coplien, और Norman Kerth द्वारा संपादित, Addison-Wesley, 1996। <https://www.dre.vanderbilt.edu/~schmidt/PDF/Act-Obj.pdf>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999।
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। <https://jcip.net/>
- Android Developers, “Looper” API संदर्भ। <https://developer.android.com/reference/android/os/Looper>
- Node.js दस्तावेज़ीकरण, “Worker threads”। <https://nodejs.org/api/worker_threads.html>
- Wikipedia, “Active object”। <https://en.wikipedia.org/wiki/Active_object>
