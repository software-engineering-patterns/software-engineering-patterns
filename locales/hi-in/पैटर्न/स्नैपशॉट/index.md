---
title: स्नैपशॉट
slug: स्नैपशॉट
category: data
kind: pattern
summary: एक event-sourced aggregate की गणना की गई स्थिति को समय-समय पर सहेजें ताकि उसे load करना केवल snapshot के बाद दर्ज इवेंट्स को फिर से चलाए।
aliases:
  - स्नैपशॉट
  - एग्रीगेट स्नैपशॉट
  - इवेंट सोर्सिंग स्नैपशॉट
  - Snapshot
  - Aggregate Snapshot
  - Event Sourcing Snapshot
tags:
  - event-sourcing
  - performance
  - persistence
  - domain-driven-design
related:
  - इवेंट-सोर्सिंग
  - एग्रीगेट
  - मेमेंटो
  - मटीरियलाइज़्ड-व्यू
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - वर्ज़न्ड-वैल्यू
  - डोमेन-इवेंट
---
# स्नैपशॉट

## सारांश

एक event-sourced सिस्टम में, एक aggregate की वर्तमान स्थिति उसकी stream में हर इवेंट को फिर से चलाकर फिर से बनाई जाती है। एक snapshot एक ज्ञात stream स्थिति पर उस फिर से बनी स्थिति की एक सहेजी प्रति है। aggregate load करने के लिए, आप नवीनतम snapshot पढ़ते हैं और केवल उसके बाद आए इवेंट्स फिर से चलाते हैं, जो stream के पूरे इतिहास के साथ बढ़ने वाले एक load को ऐसे में बदलता है जो केवल हाल की गतिविधि के साथ बढ़ता है।

## अन्य नाम

एग्रीगेट स्नैपशॉट (aggregate snapshot), इवेंट सोर्सिंग स्नैपशॉट (event sourcing snapshot)। कुछ frameworks संग्रहीत record को एक “snapshot event” कहते हैं, हालाँकि यह एक domain इवेंट नहीं है और इसे कभी ऐसा नहीं माना जाना चाहिए।

## उद्देश्य

एक दीर्घकालिक event-sourced aggregate को फिर से hydrate करने की लागत सीमित करें, इवेंट stream को सत्य के एकमात्र स्रोत के रूप में छोड़े बिना।

## समस्या

[इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) के साथ बनी एक गोदाम inventory सर्विस की कल्पना करें। हर stock-keeping unit (SKU) अपनी stream वाला एक [एग्रीगेट](../एग्रीगेट/) है: `StockReceived`, `StockReserved`, `ReservationReleased`, `StockShipped`, `StockAdjusted`। एक धीमी चलने वाली item प्रति वर्ष कुछ सौ इवेंट्स जमा करती है और एक millisecond में load होती है। एक व्यस्त वितरण केंद्र में एक लोकप्रिय item प्रति दिन सैकड़ों इवेंट्स जमा करती है। दो वर्ष में, उसकी stream में 200,000 इवेंट्स हैं।

उस SKU के विरुद्ध हर command, चाहे checkout से एक आरक्षण हो या dock से एक shipment पुष्टि, पूरी stream पढ़कर और उसे हाथ में वर्तमान मात्रा में fold करके शुरू होता है। [event store](https://en.wikipedia.org/wiki/Event_store) से 200,000 इवेंट्स पढ़ना, उन्हें deserialize करना, और उन्हें लागू करना कई सौ milliseconds लेता है। checkout latency चढ़ती है। बदतर, सबसे गर्म items load करने में सबसे धीमे हैं, इसलिए काम ठीक वहाँ केंद्रित होता है जहाँ traffic सबसे भारी है, और [optimistic concurrency](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) संघर्षों की खिड़की चौड़ी होती है क्योंकि हर command stream पढ़ने और उसमें जोड़ने के बीच अधिक समय बिताता है।

मॉडल में कुछ ग़लत नहीं। इवेंट्स सही हैं और fold सही है। समस्या पूरी तरह यह है कि लंबे समय तक रहने और अक्सर बदलने वाले aggregates के लिए replay लागत असीमित बढ़ती है।

## संदर्भ और प्रभावी कारक

- **इवेंट stream सत्य का स्रोत है।** आप जो भी जोड़ें उसे इससे प्रतिस्पर्धा नहीं करनी चाहिए। अगर snapshot और इवेंट्स असहमत हैं, तो इवेंट्स जीतते हैं।
- **replay लागत stream लंबाई के अनुपात में है।** अधिकांश aggregates की छोटी streams हैं और उन्हें कभी मदद की ज़रूरत नहीं; कुछ की बहुत लंबी हैं।
- **aggregate का in-memory आकार समय के साथ बदलता है।** नए fields, नाम बदले fields, और इवेंट handlers में ठीक किए bugs सभी बदलते हैं कि “वर्तमान स्थिति” का क्या अर्थ है। इवेंट्स स्थिर तथ्य हैं; एक serialized स्थिति object नहीं।
- **writes सस्ते रहने चाहिए।** हर command पर एक snapshot लेना थोड़े लाभ के लिए write काम और भंडारण दोगुना करता है।
- **concurrency नियंत्रण stream version पर निर्भर करता है।** aggregate को अभी भी वह सटीक version जानना होगा जिस पर उसे load किया गया था ताकि उसके अगले append को उसके विरुद्ध जाँचा जा सके।
- **परिचालन सरलता मायने रखती है।** हर अतिरिक्त भंडार, पृष्ठभूमि job, और versioning नियम कुछ ऐसा है जो भटक या टूट सकता है।

## समाधान

इवेंट stream के साथ, एक snapshot भंडार रखें जो, प्रति aggregate, एक दिए गए stream version पर serialized स्थिति रखता है। loading एक दो-चरण प्रक्रिया बनती है: नवीनतम snapshot लाएँ, फिर snapshot के version प्लस एक से इवेंट्स पढ़ें और लागू करें। एक snapshot सहेजना एक नीति के तहत लिया गया एक अनुकूलन है, कभी ऐसा चरण नहीं जिस पर सहीपन निर्भर करता है।

प्रतिभागी हैं:

- **Aggregate**: जानता है कि इवेंट्स को अपनी स्थिति पर कैसे लागू करना है, और उस स्थिति को एक सादे, serialize योग्य object के रूप में कैसे export और import करना है।
- **Event store**: प्रति aggregate append-only stream, प्रति इवेंट एक version number के साथ।
- **Snapshot भंडार**: aggregate पहचानकर्ता द्वारा keyed, नवीनतम (या नवीनतम कुछ) snapshots रखता हुआ, हर एक उस stream version के साथ tagged जिसे वह प्रतिबिंबित करता है और स्थिति format के लिए एक schema version।
- **Snapshot नीति**: तय करती है कि snapshot कब लेना है, उदाहरण के लिए हर N इवेंट्स, जब replay ने एक सीमा से अधिक समय लिया, या माह के अंत जैसी एक व्यावसायिक सीमा पर।
- **Repository**: वह [रिपॉज़िटरी](../रिपॉज़िटरी/) जो यह सब छिपाता है। कॉलर पहचानकर्ता द्वारा एक aggregate माँगते हैं और कभी नहीं देखते कि वह एक snapshot से आया या नहीं।

दो नियम पैटर्न को सुरक्षित रखते हैं। पहला, एक snapshot जो पढ़ा नहीं जा सकता (ग़ायब, दूषित, या एक पुराने schema version द्वारा लिखा) त्याग दिया जाता है और aggregate पूरी stream से फिर से बनाया जाता है। दूसरा, snapshots फेंकने योग्य हैं: आप उन्हें किसी भी समय पूरी तरह हटा सकते हैं और सिस्टम फिर भी काम करता है, केवल धीमा।

यह [मेमेंटो](../मेमेंटो/) पैटर्न से भिन्न है, जो एक object की स्थिति पकड़ता है ताकि आप उसे बाद में पुनर्स्थापित कर सकें, उदाहरण के लिए undo का समर्थन करने के लिए। एक memento आमतौर पर इतिहास को बदलता है; एक snapshot एक पूर्ण इतिहास के ऊपर बैठता है और केवल वर्तमान तक का पथ छोटा करता है। यह एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) से भी भिन्न है, जो queries के लिए आकार दिया एक read-पक्ष projection है, अक्सर कई aggregates में फैला। एक snapshot एक aggregate की निर्णय-लेने वाली स्थिति का एक write-पक्ष cache है।

## संरचना

```mermaid
sequenceDiagram
    participant H as Command handler
    participant R as Repository
    participant S as Snapshot store
    participant E as Event store
    H->>R: load(skuId)
    R->>S: latest snapshot for skuId
    S-->>R: state at version 199,800
    R->>E: read events after 199,800
    E-->>R: 200 events
    R-->>H: aggregate at version 200,000
    H->>R: save(aggregate)
    R->>E: append new events, expected version 200,000
    R->>S: save snapshot (policy says yes)
```

command handler केवल repository से बात करता है। repository एक snapshot पढ़ता है अगर मौजूद हो, stream की पूँछ फिर से चलाता है, और अपने version के साथ एक पूरी तरह वर्तमान aggregate लौटाता है। save पर, यह एक अपेक्षित-version जाँच के साथ नए इवेंट्स जोड़ता है और फिर, अगर नीति सहमत हो, एक ताज़ा snapshot लिखता है। snapshot write इवेंट्स commit होने के बाद होता है, और इसकी विफलता उठाने के बजाय log की जाती है, क्योंकि इवेंट्स पहले से सुरक्षित हैं।

## उदाहरण

inventory aggregate `toSnapshot` और `fromSnapshot` उजागर करता है ताकि repository उसकी स्थिति सहेज और पुनर्स्थापित कर सके। स्थिति एक सादा object है, जान-बूझकर class से अलग, ताकि serialization स्पष्ट हो।

```typescript
type InventoryEvent =
  | { type: "StockReceived"; quantity: number }
  | { type: "StockReserved"; reservationId: string; quantity: number }
  | { type: "ReservationReleased"; reservationId: string }
  | { type: "StockShipped"; reservationId: string };

interface InventoryState {
  onHand: number;
  reservations: Record<string, number>;
}

const SNAPSHOT_SCHEMA_VERSION = 2; // bump whenever InventoryState changes shape

export class InventoryItem {
  private state: InventoryState = { onHand: 0, reservations: {} };
  private pending: InventoryEvent[] = [];

  private constructor(public readonly skuId: string, public version: number) {}

  static empty(skuId: string): InventoryItem {
    return new InventoryItem(skuId, 0);
  }

  static fromSnapshot(skuId: string, state: InventoryState, version: number): InventoryItem {
    const item = new InventoryItem(skuId, version);
    item.state = structuredClone(state);
    return item;
  }

  toSnapshot(): InventoryState {
    return structuredClone(this.state);
  }

  get available(): number {
    const reserved = Object.values(this.state.reservations).reduce((a, b) => a + b, 0);
    return this.state.onHand - reserved;
  }

  reserve(reservationId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("Quantity must be positive");
    if (quantity > this.available) throw new Error(`Only ${this.available} available`);
    this.raise({ type: "StockReserved", reservationId, quantity });
  }

  apply(event: InventoryEvent): void {
    const s = this.state;
    switch (event.type) {
      case "StockReceived":
        s.onHand += event.quantity;
        break;
      case "StockReserved":
        s.reservations[event.reservationId] = event.quantity;
        break;
      case "ReservationReleased":
        delete s.reservations[event.reservationId];
        break;
      case "StockShipped":
        s.onHand -= s.reservations[event.reservationId] ?? 0;
        delete s.reservations[event.reservationId];
        break;
    }
  }

  takePending(): InventoryEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  private raise(event: InventoryEvent): void {
    this.apply(event);
    this.pending.push(event);
  }
}
```

repository snapshot नीति और fallback नियमों का स्वामी है। event store और snapshot भंडार छोटे इंटरफ़ेस हैं ताकि उदाहरण किसी विशेष उत्पाद पर निर्भर न हो।

```typescript
interface StoredEvent { version: number; event: InventoryEvent }

interface EventStore {
  read(streamId: string, afterVersion: number): AsyncIterable<StoredEvent>;
  append(streamId: string, events: InventoryEvent[], expectedVersion: number): Promise<number>;
}

interface SnapshotRecord {
  streamId: string;
  version: number;
  schemaVersion: number;
  state: unknown;
  takenAt: string;
}

interface SnapshotStore {
  latest(streamId: string): Promise<SnapshotRecord | undefined>;
  save(record: SnapshotRecord): Promise<void>;
}

export class InventoryRepository {
  constructor(
    private readonly events: EventStore,
    private readonly snapshots: SnapshotStore,
    private readonly snapshotEvery = 500,
  ) {}

  async load(skuId: string): Promise<InventoryItem> {
    const streamId = `inventory-${skuId}`;
    const snapshot = await this.snapshots.latest(streamId).catch(() => undefined);

    const item =
      snapshot && snapshot.schemaVersion === SNAPSHOT_SCHEMA_VERSION
        ? InventoryItem.fromSnapshot(skuId, snapshot.state as InventoryState, snapshot.version)
        : InventoryItem.empty(skuId); // stale or missing snapshot: replay everything

    for await (const { version, event } of this.events.read(streamId, item.version)) {
      item.apply(event);
      item.version = version;
    }
    return item;
  }

  async save(item: InventoryItem): Promise<void> {
    const streamId = `inventory-${item.skuId}`;
    const events = item.takePending();
    if (events.length === 0) return;

    const before = item.version;
    item.version = await this.events.append(streamId, events, before);

    // Snapshot when this save crossed a multiple of snapshotEvery.
    if (Math.floor(item.version / this.snapshotEvery) > Math.floor(before / this.snapshotEvery)) {
      try {
        await this.snapshots.save({
          streamId,
          version: item.version,
          schemaVersion: SNAPSHOT_SCHEMA_VERSION,
          state: item.toSnapshot(),
          takenAt: new Date().toISOString(),
        });
      } catch (error) {
        console.warn(`snapshot failed for ${streamId}; events are safe`, error);
      }
    }
  }
}
```

इसका उपयोग करने वाला एक command handler snapshots के बिना वाले से अलग नहीं दिखता, जो बात है।

```typescript
async function reserveStock(
  repo: InventoryRepository,
  skuId: string,
  reservationId: string,
  quantity: number,
): Promise<void> {
  const item = await repo.load(skuId);
  item.reserve(reservationId, quantity);
  await repo.save(item); // throws on a version conflict; the caller retries the command
}
```

तीन विवरण मायने रखते हैं। schema version जाँच का मतलब है कि एक नया `InventoryState` आकार deploy करना कचरा load करने के बजाय ताज़ा snapshots लिखे जाने तक चुपचाप पूर्ण replay पर लौटता है। snapshot केवल append सफल होने के बाद लिखा जाता है, इसलिए यह कभी अस्वीकार किए इवेंट्स को प्रतिबिंबित नहीं करता। और “एक गुणज पार किया” टेस्ट सुनिश्चित करता है कि एक snapshot लिया जाए भले ही एक अकेला save कई इवेंट्स जोड़े और सटीक सीमा को छोड़ दे।

## कब उपयोग करें

- कुछ aggregates की streams इतनी लंबी हैं कि उन्हें load करना latency या throughput को मापने योग्य रूप से चोट पहुँचाता है, और आपने इसे मापा है।
- लंबी streams domain का एक स्वाभाविक परिणाम हैं, जैसे एक बैंक खाता, एक stock item, या एक लंबी चलने वाली subscription, न कि एक मॉडलिंग ग़लती।
- aggregate की स्थिति अपने इतिहास की तुलना में संक्षिप्त है, इसलिए एक snapshot उन इवेंट्स से पढ़ने में बहुत सस्ता है जिन्हें यह बदलता है।
- आपको उन aggregates के लिए तेज़ cold starts चाहिए जो actor-शैली या stateful सेवाओं द्वारा memory में load होते हैं।

## कब उपयोग न करें

- आपकी streams छोटी हैं। एक अच्छी तरह मॉडल किए सिस्टम में अधिकांश aggregates के दसियों या सैकड़ों इवेंट्स हैं, और replay पहले से तेज़ है।
- stream लंबी है क्योंकि aggregate सीमा ग़लत है। एक “खाता” जो दस वर्षों का हर transaction रखता है लेखा अवधियों के एक अनुक्रम के रूप में बेहतर मॉडल हो सकता है, हर एक अपनी stream जो एक आगे ले जाए शेष के साथ बंद होती है।
- आपको query-अनुकूल read मॉडल चाहिए। इसके बजाय एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) या projection बनाएँ; snapshots write पक्ष के लिए हैं।
- स्थिति format लगातार बदलता है और आप snapshots को version और अमान्य करने का अनुशासन वहन नहीं कर सकते।
- एक archive या retention नीति के विकल्प के रूप में। snapshots आपको पुराने इवेंट्स हटाने नहीं देते जब तक आप जान-बूझकर उसे एक अलग डिज़ाइन निर्णय के रूप में न अपनाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दीर्घकालिक aggregates के लिए load समय लगभग स्थिर बनता है | चलाने, backup करने, और निगरानी करने के लिए एक दूसरा भंडार |
| पूरा इवेंट इतिहास सत्य के स्रोत के रूप में रखता है | snapshot schema को aggregate के कोड के साथ version करना होगा |
| बाद में, repository के पीछे, कॉलरों को बदले बिना जोड़ा जा सकता है | एक त्रुटिपूर्ण snapshot इवेंट handlers में एक bug को तब तक छिपा सकता है जब तक snapshot त्यागा न जाए |
| पढ़ो-फिर-जोड़ो खिड़की छोटी करता है, concurrency संघर्ष घटाता हुआ | अतिरिक्त write काम और भंडारण, साथ में tune करने के लिए एक नीति |
| फेंकने योग्य: snapshots हटाएँ और सिस्टम उन्हें फिर से बनाता है | टीमों को ख़राब aggregate सीमाएँ ठीक करना छोड़ने के लिए लुभाता है |

केंद्रीय तनाव load गति और सत्य के एक स्रोत होने की शुद्धता के बीच है। हर snapshot आपके कोड के एक विशेष version द्वारा इवेंट्स की एक cached व्याख्या है। जब वह कोड बदलता है, तो cache ऐसे तरीक़ों से ग़लत हो सकता है जो देखने में कठिन हैं, क्योंकि एक snapshot उस replay को छिपाता है जिसने अंतर उजागर किया होता। snapshots को सख़्ती से एक cache के रूप में मानकर तनाव को प्रबंधनीय रखें: उन्हें version करें, उन्हें स्वतंत्र रूप से त्यागें, tests में इवेंट्स से फिर से बनाएँ, और किसी व्यावसायिक तर्क को एक snapshot के अस्तित्व पर निर्भर न होने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले मापें।** प्रति load फिर से चलाए इवेंट्स की संख्या और load अवधि ट्रैक करें। केवल उन stream श्रेणियों का snapshot लें जहाँ संख्याएँ इसे उचित ठहराती हैं।
- **snapshot format को version करें।** हर snapshot के साथ एक schema version संग्रहीत करें और अज्ञात या पुराने version वाले snapshots को अनदेखा करें। पुराने snapshots को upcast करना संभव है लेकिन आमतौर पर लायक़ नहीं; फिर से बनाना सरल है।
- **अगर writes गर्म हैं तो asynchronously snapshot लें।** इवेंट stream की सदस्यता लेने वाला एक पृष्ठभूमि worker snapshots को अलग से लिख सकता है ताकि command पथ कभी उनके लिए भुगतान न करे।
- **एक नहीं, कुछ रखें।** प्रति stream अंतिम दो या तीन snapshots रखना आपको पूर्ण replay के बिना एक ख़राब से उबरने देता है।
- **दोनों पथ टेस्ट करें।** एक property-शैली टेस्ट जो पूर्ण replay से और snapshot प्लस पूँछ से एक aggregate बनाता है, और परिणामों की तुलना करता है, गणना की गई लेकिन serialize न की गई स्थिति पकड़ता है।
- **व्युत्पन्न और क्षणिक डेटा बाहर रखें।** केवल वही serialize करें जो aggregate को निर्णय लेने के लिए चाहिए। caches, injected सेवाएँ, और लंबित इवेंट्स एक snapshot में नहीं आते।
- **खाते बंद करना एक विकल्प है।** कई domains की स्वाभाविक अवधियाँ हैं। एक सारांश इवेंट के साथ एक stream समाप्त करना और एक नई शुरू करना एक अलग snapshot भंडार के बिना streams को छोटा रखता है, जो अक्सर साफ़ विकल्प है।

## ज्ञात उपयोग

- एक्सॉन Framework event-sourced aggregates के लिए कॉन्फ़िगर करने योग्य snapshot triggers का समर्थन करता है, उदाहरण के लिए इवेंट्स की एक सीमा संख्या के बाद।
- अक्का Persistence, और उसका open-source fork Apache Pekko Persistence, persistent actors को recovery तेज़ करने के लिए snapshots सहेजने देते हैं।
- मार्टन, PostgreSQL पर .NET document डेटाबेस और event store, aggregate projections संग्रहीत कर सकता है जो snapshots के रूप में काम करते हैं।
- इवेंटस्टोरडीबी (अब KurrentDB) उपयोगकर्ता आमतौर पर प्रति aggregate एक अलग stream में snapshots रखते हैं; vendor का blog लाभ-हानि पर चर्चा करता है।

## संबंधित पैटर्न

- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): वह पैटर्न जिसे snapshots अनुकूलित करते हैं; event sourcing के बिना फिर से चलाने को कुछ नहीं।
- [एग्रीगेट](../एग्रीगेट/): वह इकाई जिसका snapshot लिया जाता है; एक अच्छी aggregate सीमा अक्सर snapshots को अनावश्यक बनाती है।
- [मेमेंटो](../मेमेंटो/): बाद में पुनर्स्थापना के लिए object स्थिति पकड़ता है, आमतौर पर इतिहास का सारांश देने के बजाय उसे बदलता है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): एक read-पक्ष पहले से गणना किया परिणाम, अक्सर कई aggregates में फैला, जहाँ एक snapshot एक aggregate के write पक्ष की सेवा करता है।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): snapshot में संग्रहीत stream version वह है जो अगले append को जाँच योग्य बनाता है।
- [डोमेन इवेंट](../डोमेन-इवेंट/): वे तथ्य जिनका snapshot सारांश देता है; एक snapshot स्वयं कभी एक domain इवेंट नहीं है।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): एक मान को उसे उत्पन्न करने वाले version के साथ जोड़ने का सामान्य विचार।

## संदर्भ और आगे पढ़ने के लिए

- Greg Young, “CQRS Documents”, 2010, जो event भंडारण और rolling snapshots पर चर्चा करता है। <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, “Event Sourcing”, martinfowler.com, 2005। <https://martinfowler.com/eaaDev/EventSourcing.html>
- Microsoft, “Event Sourcing pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Oskar Dudycz, “Snapshots in Event Sourcing”, Event Store (Kurrent) blog, 2021। <https://www.kurrent.io/blog/snapshots-in-event-sourcing>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। event-sourced aggregates और उनके persistence को कवर करती है।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Marten दस्तावेज़ीकरण, “Aggregate Projections”। <https://martendb.io/events/projections/aggregate-projections.html>
