---
title: बॉकिंग
slug: बॉकिंग
category: concurrency
kind: pattern
summary: जब एक object से कुछ ऐसा करने को कहा जाए जो वह अपनी वर्तमान स्थिति में नहीं कर सकता या करने की ज़रूरत नहीं, तो वह प्रतीक्षा करने या ज़ोर से विफल होने के बजाय तुरंत लौट आता है।
aliases:
  - बॉकिंग
  - ठिठकना
  - बॉकिंग पैटर्न
  - Balking
  - Balking Pattern
tags:
  - concurrency
  - state-dependence
  - idempotence
  - scheduling
related:
  - गार्डेड-सस्पेंशन
  - स्टेट
  - फ़ेल-फ़ास्ट
  - रिक्वेस्ट-कोअलेसिंग
  - लोड-शेडिंग
  - थ्रॉटलिंग
  - मॉनिटर-ऑब्जेक्ट
  - आइडेम्पोटेंट-रिसीवर
---
# बॉकिंग

## सारांश

ठिठकना इस प्रश्न का सबसे सरल उत्तर है कि “जब एक object से ग़लत स्थिति में कार्य करने को कहा जाए तो उसे क्या करना चाहिए?”: कुछ नहीं। object अपनी स्थिति जाँचता है, और अगर request अभी अर्थपूर्ण नहीं है (job पहले से चल रहा है, दस्तावेज़ पहले से सहेजा गया है, सर्विस बंद हो रही है), तो वह तुरंत लौटता है, आमतौर पर एक ऐसे परिणाम के साथ जो यह बताता है। कोई प्रतीक्षा नहीं, कोई कतार नहीं, पूरी तरह सामान्य स्थिति के लिए कोई exception नहीं।

## अन्य नाम

बॉकिंग पैटर्न (Balking pattern)। नाम baseball से आता है, जहाँ एक pitcher जो एक गति शुरू करके फिर रुक जाता है उसे balk करना कहा जाता है।

## उद्देश्य

एक object को सस्ते में और तुरंत एक request अस्वीकार करने दें जब उसकी वर्तमान स्थिति request को अनावश्यक या असंभव बनाती है, ताकि कॉलर कभी उस काम पर न रुकें, उसे न दोहराएँ, या उसे दूषित न करें जो पहले से हाथ में है।

## समस्या

एक online दुकान अपने stock स्तरों को एक warehouse management सिस्टम के साथ समकालित रखती है। एक sync एक cursor से warehouse का change feed पढ़ता है और नई stock गिनतियाँ catalog में लिखता है। तीन चीज़ें एक sync ट्रिगर करती हैं: हर पाँच मिनट में एक timer, एक webhook जो warehouse stock बदलने पर भेजता है, और admin screen में एक “अभी Sync करें” बटन।

एक व्यस्त दोपहर में warehouse एक मिनट में चालीस webhooks भेजता है, जबकि timer चलता है और एक operator बटन दो बार दबाता है। हर ट्रिगर `sync()` कॉल करता है। क्योंकि हर sync कई `await` बिंदुओं (cursor लाना, बदलाव लाना, डेटाबेस में लिखना) में फैला है, वे आपस में मिलते हैं। दो syncs एक ही cursor पढ़ते हैं, दोनों एक ही batch लागू करते हैं, और दूसरे नंबर पर पूरा होने वाला एक नए के ऊपर एक पुराना cursor लिखता है। अगला run पहले से लागू बदलावों को फिर से चलाता है। इस बीच warehouse API `429 Too Many Requests` लौटाने लगता है।

प्रतीक्षा मदद नहीं करेगी: एक कॉलर जो एक चलते sync के पीछे केवल वही sync फिर से चलाने के लिए पंक्ति लगाता है कुछ हासिल नहीं करता, क्योंकि चलता sync वैसे भी वह सब उठा लेगा जिसकी कॉलर को परवाह थी। अतिरिक्त कॉलरों को जो चाहिए वह एक तेज़, ईमानदार “पहले से कर रहा हूँ” है।

## संदर्भ और प्रभावी कारक

- **कुछ requests केवल कुछ स्थितियों में अर्थपूर्ण हैं।** एक साफ़ दस्तावेज़ सहेजना, एक चलता job शुरू करना, या एक बंद connection बंद करना, इनमें करने को कुछ नहीं।
- **डुप्लिकेट काम हानिकारक है।** यह पैसा ख़र्च करता है, दर सीमाओं से टकराता है, या स्वयं से race करता है।
- **प्रतीक्षा निरर्थक है** जब प्रगति में काम कॉलर की ज़रूरत पूरी करेगा, या जब स्थिति कभी नहीं बदल सकती (एक रुकी सर्विस)।
- **कॉलरों को पहले से स्थिति जानने की ज़रूरत नहीं होनी चाहिए।** एक timer या webhook को आँख बंद करके चलने में सक्षम होना चाहिए।
- **मौन अस्वीकृति bugs छिपा सकती है।** अगर एक request जो चलना *चाहिए* बार-बार ठिठकता है, तो आपको ध्यान देना होगा।
- **जाँच और स्थिति बदलाव परमाणु होने चाहिए।** दो कॉलर जो दोनों “निष्क्रिय” देखते हैं और दोनों शुरू करते हैं पैटर्न को विफल करते हैं।

## समाधान

object को एक स्पष्ट स्थिति और हर स्थिति-निर्भर method के शीर्ष पर एक guard दें:

1. स्थिति जाँचें।
2. अगर उस स्थिति में request अनुचित है, तो तुरंत लौटें, आदर्श रूप से एक ऐसे परिणाम के साथ जो कॉलर को बताए कि वह ठिठका और क्यों।
3. अन्यथा, जाँच के **उसी परमाणु चरण में** नई स्थिति पर जाएँ (उदाहरण के लिए, निष्क्रिय से चालू), फिर काम करें।
4. पूरा होने पर, सफलता या विफलता, उस स्थिति पर वापस जाएँ जो requests स्वीकार करती है।

एक multithreaded भाषा में, चरण 1 और 3 एक synchronized खंड के अंदर या एक compare-and-set के रूप में होते हैं। JavaScript में, उन्हें synchronously, पहले `await` से पहले होना चाहिए, ताकि कोई दूसरा कॉलर बीच में न चल सके।

प्रतिभागी हैं:

- **ठिठकने वाला object**: स्थिति और सुरक्षित methods का स्वामी।
- **स्थिति**: अक्सर एक छोटी [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) जैसे निष्क्रिय, चालू, रुका, बंद।
- **Guard**: वह शर्त जो तय करती है कि एक request आगे बढ़े या ठिठके।
- **Clients**: कॉलर जो किसी भी समय method invoke कर सकते हैं और उन्हें एक ठिठक परिणाम संभालना होगा।

ठिठकना [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/) का सहोदर है। दोनों एक पूर्व-शर्त जाँचते हैं। संरक्षित निलंबन तब तक प्रतीक्षा करता है जब तक शर्त सत्य न हो जाए; ठिठकना तुरंत हार मान लेता है। ठिठकना तब चुनें जब प्रतीक्षा बेकार हो या कॉलर के पास करने को बेहतर चीज़ें हों।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Running: sync requested (claimed atomically)
    Running --> Running: sync requested, balks with already-running
    Running --> Idle: sync finished or failed
    Idle --> Paused: pause
    Paused --> Paused: sync requested, balks with paused
    Paused --> Idle: resume
```

केवल एक संक्रमण वास्तविक काम करता है: निष्क्रिय से चालू। object के चालू या रुके होने पर आने वाला हर दूसरा request एक self-loop लेता है और तुरंत लौटता है। काम के अंदर जो भी हो, एक `finally` खंड निष्क्रिय में वापस संक्रमण की गारंटी देता है, इसलिए एक विफल sync कभी object को चालू में अटका नहीं छोड़ता।

## उदाहरण

synchronizer एक discriminated union लौटाता है, ताकि कॉलर एक पूरे sync को एक ठिठक से अलग बता सकें और कारण log या प्रदर्शित कर सकें।

```typescript
export interface StockChange { sku: string; onHand: number }
export interface WarehouseApi {
  latestCursor(): Promise<string>;
  changesSince(cursor: string | undefined): Promise<{ items: StockChange[]; cursor: string }>;
}
export interface CatalogRepository {
  applyStockLevels(changes: StockChange[]): Promise<void>;
}

export type SyncOutcome =
  | { status: "completed"; updatedSkus: number; cursor: string }
  | { status: "balked"; reason: "already-running" | "paused" | "up-to-date" };

export class InventorySynchronizer {
  private state: "idle" | "running" | "paused" = "idle";
  private cursor: string | undefined;
  balkCount = 0;

  constructor(
    private readonly warehouse: WarehouseApi,
    private readonly catalog: CatalogRepository,
  ) {}

  async syncNow(): Promise<SyncOutcome> {
    // Check and claim synchronously, before any await, so no other caller can interleave.
    if (this.state === "paused") return this.balk("paused");
    if (this.state === "running") return this.balk("already-running");
    this.state = "running";

    try {
      const head = await this.warehouse.latestCursor();
      if (head === this.cursor) return this.balk("up-to-date");

      const { items, cursor } = await this.warehouse.changesSince(this.cursor);
      await this.catalog.applyStockLevels(items);
      this.cursor = cursor;
      return { status: "completed", updatedSkus: items.length, cursor };
    } finally {
      // Back to idle on success, balk, or error; never overwrite a pause requested meanwhile.
      if (this.state === "running") this.state = "idle";
    }
  }

  pause(): void {
    this.state = "paused"; // a sync in flight finishes; new requests balk
  }

  resume(): void {
    if (this.state === "paused") this.state = "idle";
  }

  private balk(reason: "already-running" | "paused" | "up-to-date"): SyncOutcome {
    this.balkCount++;
    return { status: "balked", reason };
  }
}
```

तीन बहुत अलग कॉलर एक ही method उपयोग करते हैं, और हर एक एक ठिठक को अपने तरीक़े से संभालता है।

```typescript
const sync = new InventorySynchronizer(warehouseClient, catalogRepository);

// 1. Timer: fire blindly; a balk is routine.
setInterval(() => {
  sync.syncNow().catch((error) => logger.error("scheduled stock sync failed", { error }));
}, 5 * 60 * 1_000);

// 2. Webhook: acknowledge fast whatever happens; the warehouse only needs a 2xx.
export async function handleStockChangedWebhook(): Promise<{ status: number }> {
  void sync.syncNow().catch((error) => logger.error("webhook stock sync failed", { error }));
  return { status: 202 };
}

// 3. Admin button: tell the operator what happened.
export async function handleSyncButton(): Promise<{ status: number; message: string }> {
  const outcome = await sync.syncNow();
  if (outcome.status === "completed") {
    return { status: 200, message: `Updated ${outcome.updatedSkus} SKUs` };
  }
  const messages = {
    "already-running": "A sync is already running. Refresh in a minute.",
    paused: "Stock sync is paused for maintenance.",
    "up-to-date": "Stock is already up to date.",
  } as const;
  return { status: 409, message: messages[outcome.reason] };
}

declare const warehouseClient: WarehouseApi;
declare const catalogRepository: CatalogRepository;
declare const logger: { error(message: string, fields: object): void };
```

एक मिनट में चालीस webhooks अब मुट्ठी भर syncs उत्पन्न करते हैं, कभी एक साथ दो नहीं, और cursor केवल आगे बढ़ता है।

## कब उपयोग करें

- एक method को उन ट्रिगरों द्वारा बार-बार invoke किया जा सकता है जिन्हें आप नियंत्रित नहीं करते (timers, webhooks, उपयोगकर्ता clicks), और उसे समवर्ती रूप से या अनावश्यक रूप से चलाना फ़िज़ूल या असुरक्षित है।
- प्रगति में काम फिर से पूछने वाले को संतुष्ट करेगा, इसलिए प्रतीक्षा करने को कुछ नहीं।
- एक ऑपरेशन के पास वर्तमान स्थिति में करने को कुछ नहीं: एक अपरिवर्तित दस्तावेज़ सहेजना, एक ख़ाली buffer flush करना, एक शुरू हो चुका component शुरू करना।
- एक component बंद हो रहा है या रुका है और उसे कॉलरों को रोके बिना नया काम अस्वीकार करना चाहिए।
- कॉलर समझदारी से एक “अभी नहीं” उत्तर को अनदेखा या रिपोर्ट कर सकते हैं।

## कब उपयोग न करें

- कॉलर को काम का परिणाम चाहिए। स्थिति की प्रतीक्षा करने के लिए [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/) उपयोग करें, या [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) से प्रगति में परिणाम साझा करें।
- हर request अलग डेटा रखता है जिसे संसाधित करना होगा। ठिठकना उसे गिरा देगा; इसके बजाय उसे कतार में डालें ([प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/) देखें)।
- वास्तविक समस्या request दर है, स्थिति नहीं। प्रति समय खिड़की कॉलें सीमित करना [रेट लिमिटिंग](../रेट-लिमिटिंग/) या [थ्रॉटलिंग](../थ्रॉटलिंग/) है; ठिठकना object की स्थिति के बारे में है, घड़ी के नहीं।
- अस्वीकृति एक programming त्रुटि दर्शाती है, जैसे एक बंद stream पर `write` कॉल करना। वह [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) के अनुसार एक exception का हक़दार है।
- एक run के दौरान आने वाला एक request ऐसी ख़बर रखता है जो run से छूट सकती है। सादा ठिठकना उसे खो देता है; नीचे वर्णित “एक बार फिर चलाएँ” प्रकार उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉलर कभी पहले से प्रगति में एक ऑपरेशन पर नहीं रुकते | requests गिराए जाते हैं, जो ग़लत है अगर वे अद्वितीय डेटा रखते हैं |
| बिना कतार के डुप्लिकेट और ओवरलैप होते काम को रोकता है | मौन ठिठक एक अटकी स्थिति छिपा सकते हैं; metrics चाहिए |
| बहुत सस्ता: एक स्थिति जाँच | run के बीच आने वाला एक ट्रिगर छूट सकता है जब तक आप एक rerun flag न जोड़ें |
| स्थिति-निर्भर व्यवहार को स्पष्ट और परीक्षण योग्य बनाता है | कॉलरों को सफलता और विफलता के अलावा एक तीसरा परिणाम संभालना होगा |
| ट्रिगरों को method स्तर पर [idempotent](https://en.wikipedia.org/wiki/Idempotence) व्यवहार देता है | check-and-claim परमाणु होना चाहिए, threaded कोड में एक सूक्ष्म आवश्यकता |

केंद्रीय तनाव प्रतिक्रियाशीलता और पूर्णता के बीच है। ठिठकना हर कॉलर को तेज़ और सिस्टम को शांत रखता है, requests की अनदेखी की क़ीमत पर। यह ठीक सही है जब अनदेखा request अनावश्यक हो, और ठीक ग़लत जब न हो। परीक्षण सरल है: अगर पहले से प्रगति में काम देर से आए कॉलर की चाहत को पूरी तरह कवर करता है, तो ठिठकें। अगर देर से आया कॉलर कुछ ऐसा जानता है जो चलता काम नहीं जानता, तो या तो प्रतीक्षा करें, कतार में डालें, या फिर से चलाना याद रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **परमाणु जाँच और दावा।** Java या C# में, एक `synchronized` खंड या एक `AtomicBoolean.compareAndSet(false, true)` उपयोग करें। JavaScript में, सुनिश्चित करें कि जाँच और स्थिति बदलाव के बीच कोई `await` न बैठे।
- **हमेशा छोड़ें।** स्थिति को `finally` में रीसेट करें, वरना एक अकेली exception object को हमेशा के लिए ठिठकता छोड़ती है।
- **एक-बार-फिर-चलाएँ प्रकार।** अगर एक ट्रिगर ऐसी ख़बर के साथ आ सकता है जो चलते sync से छूट सकती है (cursor पढ़े जाने के ठीक बाद committed एक बदलाव), तो “already-running” के साथ ठिठकते समय एक `pendingRerun` flag सेट करें, और अगर flag सेट है तो चलते sync को एक बार और लूप करने दें। यह एक run के दौरान कितने भी ट्रिगरों को ठीक एक follow-up run में समेटता है।
- **एक कारण लौटाएँ।** एक boolean “क्या यह चला” कुछ नहीं से बेहतर है; logs और उपयोगकर्ता interfaces के लिए एक कारण कोड और भी बेहतर है।
- **ठिठक गिनें।** कारण के अनुसार ठिठक गिनतियाँ निर्यात करें। बिना पूर्णताओं के लगातार बढ़ती “already-running” गिनती का मतलब है कि एक sync अटका है।
- **प्रक्रियाओं के पार, एक साझा flag पर ठिठकें।** कई instances के साथ, एक in-memory flag केवल एक प्रक्रिया के भीतर ओवरलैप रोकता है। एक lease या [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/) उपयोग करें और जब आप उसे प्राप्त न कर सकें तो ठिठकें।
- **races को टेस्ट करें।** पहले की प्रतीक्षा किए बिना method को दो बार कॉल करें, और assert करें कि दूसरा ठिठकता है और काम एक बार चला।

## ज्ञात उपयोग

- जावा का `Thread.start()` एक ऐसे thread को शुरू करने से मना करता है जो पहले ही शुरू हो चुका है; यह चुपचाप लौटने के बजाय exception फेंकता है, जो ठिठकने और तेज़ी से विफल होने के बीच की रेखा दिखाता है।
- टेक्स्ट editors और IDEs buffer dirty न होने पर एक autosave छोड़ देते हैं।
- क्रॉन-शैली job schedulers आमतौर पर एक “अभी भी चल रहा हो तो छोड़ें” ओवरलैप नीति देते हैं, उदाहरण के लिए क्यूबरनेटीज़ CronJob का `concurrencyPolicy: Forbid`, जो पिछले के अभी भी सक्रिय रहते एक नया run छोड़ देता है।
- कैशिंग libraries में पृष्ठभूमि refresh loops एक ही key के लिए एक पहले से प्रगति में होने पर refresh छोड़ देते हैं।

## संबंधित पैटर्न

- [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/): प्रतीक्षा करने वाला विकल्प; वही guard, विपरीत प्रतिक्रिया।
- [स्टेट](../स्टेट/): उन स्थितियों को व्यवस्थित करने का एक साफ़ तरीक़ा जो तय करती हैं कि कब ठिठकना है।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): डुप्लिकेट कॉलरों को अस्वीकार करने के बजाय, उन्हें प्रगति में परिणाम सौंपें।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): जब अस्वीकृति एक bug का संकेत दे, तो चुपचाप ठिठकने के बजाय exception फेंकें।
- [लोड शेडिंग](../लोड-शेडिंग/): object की स्थिति के बजाय समग्र भार के कारण काम अस्वीकार करता है।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): सीमित करता है कि समय के साथ काम कितनी बार होता है; ठिठकना इसे स्थिति से सीमित करता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): वे synchronized methods देता है जिनमें threaded ठिठक guards आमतौर पर रहते हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): प्राप्त करने वाले पक्ष पर दोहराए संदेशों को हानिरहित बनाता है, डुप्लिकेट ट्रिगरों के विरुद्ध एक पूरक रक्षा।

## संदर्भ और आगे पढ़ने के लिए

- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998। अपने समवर्तिता पैटर्नों में Balking को सूचीबद्ध करती है।
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999, अध्याय 3, “State Dependence”। guarded methods के साथ balking पर चर्चा करती है।
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 14, “Building Custom Synchronizers”। <https://jcip.net/>
- Kubernetes दस्तावेज़ीकरण, “CronJob”। <https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/>
- Wikipedia, “Balking pattern”। <https://en.wikipedia.org/wiki/Balking_pattern>
- Wikipedia, “Guarded suspension”। <https://en.wikipedia.org/wiki/Guarded_suspension>
