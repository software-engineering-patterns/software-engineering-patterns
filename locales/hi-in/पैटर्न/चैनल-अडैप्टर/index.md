---
title: चैनल अडैप्टर
slug: चैनल-अडैप्टर
category: enterprise-integration
kind: pattern
summary: messaging के बारे में कुछ न जानने वाले एप्लिकेशन को एक messaging सिस्टम से जोड़ें, उनके बीच एक adapter रखकर जो एप्लिकेशन के डेटा और इवेंट को संदेशों में, और संदेशों को एप्लिकेशन पर कॉल में बदलता है।
aliases:
  - चैनल एडैप्टर
  - कनेक्टर
  - Channel Adapter
  - Connector
  - Source and sink connector
tags:
  - messaging
  - integration
  - legacy-systems
  - adapters
related:
  - मैसेजिंग-ब्रिज
  - मैसेजिंग-गेटवे
  - मैसेज-ट्रांसलेटर
  - सर्विस-एक्टिवेटर
  - अडैप्टर
  - एंटी-करप्शन-लेयर
  - पोलिंग-कंज़्यूमर
  - मैसेज-एंडपॉइंट
---
# चैनल अडैप्टर

## सारांश

एक Channel Adapter एक ऐसे एप्लिकेशन के बगल में बैठता है जो कभी messaging के लिए नहीं बना था और उसे एक messaging सिस्टम से जोड़ता है। बाहर जाते समय, यह एप्लिकेशन (उसका डेटाबेस, उसकी API, उसकी फ़ाइलें, उसका यूज़र इंटरफ़ेस) देखता है और जो देखता है उसे संदेशों के रूप में प्रकाशित करता है। अंदर आते समय, यह संदेशों का उपभोग करता है और एप्लिकेशन को उसी इंटरफ़ेस के ज़रिए चलाता है जो एप्लिकेशन पहले से देता है। एप्लिकेशन अपरिवर्तित रहता है; adapter दोनों भाषाएँ बोलता है।

## अन्य नाम

कनेक्टर (connector)। Kafka Connect और समान टूल बाहर जाने वाले adapters को “source connectors” और अंदर आने वाले adapters को “sink connectors” कहते हैं। Spring Integration और Apache Camel सीधे channel adapter शब्द उपयोग करते हैं।

## उद्देश्य

एक एप्लिकेशन को संशोधित किए बिना messaging में भाग लेने दें, एप्लिकेशन के अपने इंटरफ़ेस और messaging सिस्टम के चैनलों के बीच एक समर्पित घटक रखकर।

## समस्या

एक खुदरा विक्रेता पंद्रह साल पहले ख़रीदा एक गोदाम प्रबंधन सिस्टम (WMS) चलाता है। यह काम करता है, गोदाम कर्मचारी इसे जानते हैं, और कोई इसका कोड नहीं बदल सकता। यह एक SQL डेटाबेस और स्टॉक आरक्षण बनाने के लिए एक छोटी HTTP API उजागर करता है। कंपनी में बाकी सब कुछ [message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) पर चला गया है: ऑर्डर सर्विस `OrderPlaced` प्रकाशित करती है, ग्राहक सूचना सर्विस tracking नंबर ईमेल करने के लिए `ShipmentDispatched` की प्रतीक्षा करती है।

WMS कुछ भी प्रकाशित नहीं कर सकता। जब एक packer एक पार्सल scan करता है तो शिपमेंट उसकी `shipments` टेबल में पंक्तियों के रूप में प्रकट होते हैं। यह कुछ भी उपभोग भी नहीं कर सकता: स्टॉक आरक्षित करने का एकमात्र तरीक़ा उसकी API को कॉल करना है।

स्पष्ट जुगाड़ ख़राब हैं। ऑर्डर सर्विस को सीधे WMS API कॉल करना सिखाना उसे एक legacy इंटरफ़ेस और WMS की उपलब्धता से जोड़ता है। सूचना सर्विस से WMS डेटाबेस को poll करवाना एक मालिकाना स्कीमा का ज्ञान एक आधुनिक सर्विस में फैलाता है, और शिपमेंट डेटा चाहने वाला अगला उपभोक्ता उसे फिर से poll करेगा। WMS बदलना संभव नहीं।

## संदर्भ और प्रभावी कारक

- **एप्लिकेशन बदल नहीं सकता या नहीं बदलना चाहिए।** यह एक विक्रेता प्रोडक्ट, एक legacy सिस्टम, या दूसरी प्राथमिकताओं वाली दूसरी टीम के स्वामित्व वाला एक सिस्टम है।
- **एप्लिकेशन का कोई इंटरफ़ेस है।** एक डेटाबेस, एक API, फ़ाइलें, एक command-line टूल, यहाँ तक कि scrape करने को एक स्क्रीन। कुछ देखा या चलाया जा सकता है।
- **उपभोक्ता संदेश चाहते हैं, वह इंटरफ़ेस नहीं।** वे एप्लिकेशन के आंतरिक भागों से स्वतंत्र, चैनलों पर सुपरिभाषित इवेंट और कमांड चाहते हैं।
- **एप्लिकेशन का डेटा मॉडल लीक होता है।** एक सीमा के बिना, मालिकाना टेबल और फ़ील्ड नाम हर उपभोक्ता में फैल जाते हैं।
- **अवलोकन अपूर्ण है।** polling मध्यवर्ती स्टेट चूकता है और देरी जोड़ता है; triggers और change logs को डेटाबेस विशेषाधिकार चाहिए; APIs शायद वह उजागर न करें जो आपको चाहिए।
- **दोनों तरफ़ विफलताएँ।** adapter को एप्लिकेशन के बंद होने, messaging सिस्टम के बंद होने, और पढ़ने और प्रकाशित करने के बीच crashes का सामना करना होगा।

## समाधान

एक अलग घटक बनाएँ, channel adapter, जो एप्लिकेशन का इंटरफ़ेस और messaging सिस्टम की API दोनों जानता है। एक बाहर जाने वाला (source) adapter एप्लिकेशन में प्रासंगिक बदलाव पहचानता है और उन्हें संदेशों के रूप में प्रकाशित करता है। एक अंदर आने वाला (sink) adapter एक चैनल से संदेश प्राप्त करता है और उन्हें एप्लिकेशन पर कॉल में बदलता है। एप्लिकेशन कभी एक संदेश नहीं देखता।

Hohpe और Woolf अलग परतों पर adapters वर्णित करते हैं: यूज़र इंटरफ़ेस (screen scraping, अंतिम उपाय), बिज़नेस लॉजिक (एप्लिकेशन की API कॉल करना), और डेटा (उसके डेटाबेस को सीधे पढ़ना या लिखना)। वह सबसे ऊँची परत पसंद करें जो आपको वह देती है जो आपको चाहिए, क्योंकि यह एप्लिकेशन के अपने नियमों का सम्मान करती है, और डेटा परत पर केवल तब उतरें जब API जानकारी उजागर नहीं करती।

प्रतिभागी हैं:

- **एप्लिकेशन**: messaging से अनजान। एक API, डेटाबेस, फ़ाइलें, या स्क्रीन देता है।
- **Channel adapter**: एक प्रक्रिया (या एक कॉन्फ़िगर किया connector) जो दोनों कनेक्शन रखती है।
- **बदलाव पहचानकर्ता** (बाहर जाने वाला): एक checkpoint वाला poller, [change data capture](https://en.wikipedia.org/wiki/Change_data_capture) उपयोग करने वाला एक डेटाबेस change log पाठक, एक फ़ाइल watcher, या एक webhook प्राप्तकर्ता।
- **Message translator**: एप्लिकेशन के मॉडल और चैनल के संदेश फ़ॉर्मेट के बीच मैप करता है। अक्सर adapter में अंतर्निहित, कभी-कभी downstream एक अलग [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/)।
- **चैनल**: बाहर जाने वाले और अंदर आने वाले चैनल जिन पर adapter प्रकाशित करता है और जिनसे उपभोग करता है।
- **Checkpoint भंडार**: याद रखता है कि बाहर जाने वाले adapter ने कितना पढ़ा है, ताकि restarts न छोड़ें न बाढ़ लाएँ।

यह अपने पड़ोसियों से कैसे भिन्न है? एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) आपके नियंत्रण वाले एप्लिकेशन के *अंदर* रहता है और उस एप्लिकेशन के बाकी कोड से messaging API छिपाता है। एक channel adapter एक ऐसे एप्लिकेशन के *बाहर* बैठता है जिसे आप बदल नहीं सकते। एक [मैसेजिंग ब्रिज](../मैसेजिंग-ब्रिज/) दो messaging सिस्टम को एक-दूसरे से जोड़ता है, जबकि एक channel adapter एक messaging सिस्टम को एक एप्लिकेशन से जोड़ता है। और ऑब्जेक्ट-स्तरीय [अडैप्टर](../अडैप्टर/) पैटर्न एक प्रोग्राम के भीतर एक क्लास इंटरफ़ेस को दूसरे में बदलता है; channel adapter वही विचार पूरे सिस्टम के पैमाने पर लागू करता है।

## संरचना

```mermaid
flowchart LR
    subgraph WMS[Warehouse management system]
        DB[(shipments table)]
        API[Reservation HTTP API]
    end
    subgraph Adapter[WMS channel adapter]
        OUT[Outbound poller + translator]
        IN[Inbound consumer + translator]
        CP[(checkpoint)]
    end
    DB --> OUT
    OUT --> CP
    OUT --> T1[(warehouse.shipments.dispatched)]
    T2[(warehouse.reservations.requested)] --> IN
    IN --> API
    T1 --> N[Notification service]
    O[Order service] --> T2
```

बाहर जाने वाला आधा अपने checkpoint के बाद बदली पंक्तियों के लिए shipments टेबल को poll करता है, हर एक को एक `ShipmentDispatched` संदेश में अनुवाद करता है, उसे प्रकाशित करता है, और फिर checkpoint आगे बढ़ाता है। अंदर आने वाला आधा आरक्षण कमांड उपभोग करता है, उन्हें WMS API के अनुरोध फ़ॉर्मेट में अनुवाद करता है, API कॉल करता है, और स्वीकार करता है। न ऑर्डर सर्विस न सूचना सर्विस जानती है कि एक WMS, एक SQL टेबल, या एक legacy API मौजूद है।

## उदाहरण

नीचे का बाहर जाने वाला adapter एक संयुक्त checkpoint (टाइमस्टैम्प और आइडेंटिफ़ायर) के साथ poll करता है ताकि एक टाइमस्टैम्प साझा करने वाली पंक्तियाँ छूटें नहीं, और checkpoint आगे बढ़ाने से पहले प्रकाशित करता है ताकि एक crash एक अंतराल के बजाय एक पुनः भेजने का कारण बने।

```typescript
interface WmsShipmentRow {
  SHIP_ID: number;
  ORD_REF: string;
  CARRIER_CD: string;
  TRACK_NO: string | null;
  STATUS_CD: "PK" | "DS" | "CN"; // packed, dispatched, canceled
  UPD_TS: Date;
}

interface WmsDatabase {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface Checkpoint { updatedAt: string; shipId: number }
interface CheckpointStore {
  load(name: string): Promise<Checkpoint | undefined>;
  save(name: string, checkpoint: Checkpoint): Promise<void>;
}

interface Publisher {
  publish(channel: string, message: { id: string; type: string; body: unknown }): Promise<void>;
}

interface ShipmentDispatched {
  orderId: string;
  shipmentId: string;
  carrier: string;
  trackingNumber: string;
  dispatchedAt: string;
}

const CARRIERS: Record<string, string> = { UP: "ups", FX: "fedex", DH: "dhl" };

function toShipmentDispatched(row: WmsShipmentRow): ShipmentDispatched | undefined {
  if (row.STATUS_CD !== "DS" || row.TRACK_NO === null) return undefined;
  return {
    orderId: row.ORD_REF.trim(),
    shipmentId: `wms-${row.SHIP_ID}`,
    carrier: CARRIERS[row.CARRIER_CD] ?? "other",
    trackingNumber: row.TRACK_NO.trim(),
    dispatchedAt: row.UPD_TS.toISOString(),
  };
}

export class ShipmentSourceAdapter {
  private static readonly NAME = "wms-shipments";

  constructor(
    private readonly wms: WmsDatabase,
    private readonly checkpoints: CheckpointStore,
    private readonly publisher: Publisher,
    private readonly pollIntervalMs = 5_000,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    let checkpoint =
      (await this.checkpoints.load(ShipmentSourceAdapter.NAME)) ?? { updatedAt: new Date(0).toISOString(), shipId: 0 };

    while (!signal.aborted) {
      const rows = await this.wms.query<WmsShipmentRow>(
        `select SHIP_ID, ORD_REF, CARRIER_CD, TRACK_NO, STATUS_CD, UPD_TS
           from SHIPMENTS
          where (UPD_TS > $1) or (UPD_TS = $1 and SHIP_ID > $2)
          order by UPD_TS, SHIP_ID
          fetch first 200 rows only`,
        [new Date(checkpoint.updatedAt), checkpoint.shipId],
      );

      for (const row of rows) {
        const event = toShipmentDispatched(row);
        if (event) {
          await this.publisher.publish("warehouse.shipments.dispatched", {
            id: `${event.shipmentId}:dispatched`, // stable id lets consumers drop resends
            type: "ShipmentDispatched",
            body: event,
          });
        }
        checkpoint = { updatedAt: row.UPD_TS.toISOString(), shipId: row.SHIP_ID };
        await this.checkpoints.save(ShipmentSourceAdapter.NAME, checkpoint);
      }

      if (rows.length < 200) await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
    }
  }
}
```

अंदर आने वाला आधा आरक्षण कमांड उपभोग करता है और WMS API कॉल करता है। यह त्रुटियों का भी अनुवाद करता है: WMS से एक 409 का मतलब “पहले से आरक्षित” है, जो एक कम-से-कम-एक-बार उपभोक्ता के लिए सफलता है।

```typescript
interface ReserveStock {
  reservationId: string;
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

interface CommandConsumer<T> {
  subscribe(channel: string, handler: (command: T) => Promise<void>): void;
}

export class ReservationSinkAdapter {
  constructor(private readonly wmsBaseUrl: string, private readonly apiKey: string) {}

  attach(consumer: CommandConsumer<ReserveStock>): void {
    consumer.subscribe("warehouse.reservations.requested", (command) => this.reserve(command));
  }

  private async reserve(command: ReserveStock): Promise<void> {
    const response = await fetch(`${this.wmsBaseUrl}/api/v1/rsv`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify({
        RSV_REF: command.reservationId,
        ORD_REF: command.orderId,
        ITEMS: command.lines.map((l) => ({ ITEM_NO: l.sku, QTY: l.quantity })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok || response.status === 409) return; // 409: duplicate RSV_REF, already done
    throw new Error(`WMS reservation failed with HTTP ${response.status}`); // broker redelivers
  }
}

// Wiring, in the adapter's own process.
declare const wmsDb: WmsDatabase;
declare const checkpointStore: CheckpointStore;
declare const busPublisher: Publisher;
declare const reservationConsumer: CommandConsumer<ReserveStock>;

const shutdown = new AbortController();
new ReservationSinkAdapter("https://wms.internal.example.com", "wms-api-key-from-vault").attach(reservationConsumer);
void new ShipmentSourceAdapter(wmsDb, checkpointStore, busPublisher).run(shutdown.signal);
```

legacy नाम (`SHIP_ID`, `ORD_REF`, `RSV_REF`) कभी adapter से बाहर नहीं जाते। यह adapter का एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के रूप में दोहरा काम करना है।

## कब उपयोग करें

- आपको एक पैकेज्ड, legacy, या तृतीय-पक्ष एप्लिकेशन एकीकृत करना होगा जिसे आप बदल नहीं सकते लेकिन जिसमें एक डेटाबेस, API, फ़ाइल drop, या यूज़र इंटरफ़ेस है।
- कई उपभोक्ताओं को एक ही सिस्टम से डेटा चाहिए, और आप चाहते हैं कि हर उपभोक्ता के उसे poll करने के बजाय एक adapter उसे एक बार प्रकाशित करे।
- आप एक बाहरी सिस्टम के मालिकाना मॉडल को अपनी सर्विस से बाहर रखना चाहते हैं।
- आप धीरे-धीरे एक सिस्टम से दूर migrate कर रहे हैं और इस बीच उसे संदेश भेजने और प्राप्त करने की ज़रूरत है।
- मानक sources और sinks (डेटाबेस, object storage, search indexes, SaaS APIs) कस्टम कोड के बजाय तैयार connectors से जोड़े जा सकते हैं।

## कब उपयोग न करें

- जब आप एप्लिकेशन के मालिक हैं और उसे बदल सकते हैं। उसके डेटाबेस को बाहर से reverse-engineer करने के बजाय उसके अंदर से एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) के ज़रिए संदेश प्रकाशित करें, आदर्श रूप से एक outbox के साथ।
- जब आप दो messaging सिस्टम जोड़ रहे हैं। वह एक [मैसेजिंग ब्रिज](../मैसेजिंग-ब्रिज/) है।
- जब एक अकेले उपभोक्ता को एक synchronous query चाहिए। एक सीधा API कॉल एक asynchronous adapter से सरल हो सकता है।
- जब डेटाबेस को सीधे पढ़ना बिज़नेस नियमों या लाइसेंसिंग शर्तों को बायपास करेगा, और विक्रेता की API वह नहीं दे सकती जो आपको चाहिए। एक ऐसा डेटा-स्तरीय adapter बनाने से पहले विक्रेता से बात करें जिस पर आपको पछतावा होगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एप्लिकेशन को बदले बिना एकीकृत करता है | deploy, निगरानी, और चलाते रखने को एक और घटक |
| मालिकाना मॉडल को उपभोक्ताओं से बाहर रखता है | जब विक्रेता स्कीमा बदलता है तो डेटा-स्तरीय adapters टूटते हैं |
| एक adapter कई उपभोक्ताओं की सेवा करता है | polling latency और भार जोड़ता है; change data capture को विशेषाधिकार चाहिए |
| आम सिस्टम के लिए तैयार connectors मौजूद हैं | adapter केवल वही प्रकाशित कर सकता है जो वह देख सकता है; इरादा अक्सर खो जाता है |
| legacy सिस्टम की विफलताओं को bus से अलग करता है | crashes के आसपास डुप्लिकेट और अंतराल संभव हैं और उनके लिए डिज़ाइन करना होगा |

केंद्रीय तनाव ग़ैर-दख़लंदाज़ी और निष्ठा के बीच है। आप एप्लिकेशन को जितना कम छूते हैं, उतना कम जानते हैं कि उसके अंदर वास्तव में क्या हुआ। एक पंक्ति जिसकी स्थिति `PK` से `DS` बदली, आपको अंतिम स्टेट बताती है, यह नहीं कि एक packer ने बीच में एक ग़लती सुधारी। ऊँची-परत adapters (API, एप्लिकेशन इवेंट) अधिक अर्थ ढोते हैं लेकिन अधिक सहयोग चाहते हैं; निचली-परत adapters (डेटाबेस, फ़ाइलें) हमेशा उपलब्ध हैं लेकिन केवल डेटा देखते हैं। वह सबसे ऊँची परत चुनें जो एप्लिकेशन अनुमति देता है, और स्वीकार करें कि एक channel adapter भरोसे की एक सीमा है: जो आप पढ़ते हैं उसे सत्यापित करें, क्योंकि एप्लिकेशन ने कभी किसी से वादा नहीं किया कि वह बाहरी पाठकों के लिए सुसंगत होगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रकाशन के बाद checkpoint करें।** checkpoint को केवल संदेश की पुष्टि के बाद आगे बढ़ाएँ। आपको कभी-कभार डुप्लिकेट मिलेंगे, कभी अंतराल नहीं, और उपभोक्ताओं को idempotent होना चाहिए।
- **संयुक्त checkpoints उपयोग करें।** अकेला एक टाइमस्टैम्प उन पंक्तियों को छोड़ देता है जो poll सीमाओं के पार एक टाइमस्टैम्प साझा करती हैं। इसे एक अद्वितीय, बढ़ती key के साथ जोड़ें।
- **घड़ी और ट्रांज़ैक्शन दृश्यता से सावधान रहें।** एक पहले के टाइमस्टैम्प के साथ देर से commit हुई पंक्ति checkpoint के पीछे खिसक सकती है। एक छोटी overlap खिड़की, एक डेटाबेस sequence, या ट्रांज़ैक्शन लॉग से change data capture उपयोग करें।
- **अनुवाद को किनारे पर रखें।** adapter के अंदर एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) पर मैप करें, ताकि उपभोक्ता कभी legacy कोड न देखें।
- **अंदर आने वाले पक्ष को idempotent बनाएँ।** एप्लिकेशन को एक स्थिर संदर्भ पास करें (जैसे ऊपर `RSV_REF`) ताकि फिर से पहुँचाई कमांड डुप्लिकेट प्रभाव न बनाएँ।
- **एप्लिकेशन की क्षमता का सम्मान करें।** एक अंदर आने वाला adapter एक backlog के दौरान एक legacy सिस्टम को अभिभूत कर सकता है। समवर्तिता और दर सीमित करें।
- **स्वास्थ्य उजागर करें।** lag (अंतिम सफल poll के बाद का समय, checkpoint आयु) को metrics के रूप में रिपोर्ट करें; एक चुप adapter एक शांत बिज़नेस दिन जैसा ही दिखता है।

## ज्ञात उपयोग

- काफ़्का कनेक्ट (Kafka Connect) source connectors चलाता है जो बाहरी सिस्टम से Kafka topics में पढ़ते हैं और sink connectors जो topics को बाहरी सिस्टम में लिखते हैं।
- डिबेज़ियम (Debezium) source connectors का एक समूह है जो डेटाबेस ट्रांज़ैक्शन लॉग को change event streams में बदलता है।
- स्प्रिंग इंटीग्रेशन (Spring Integration) फ़ाइलों, JDBC, HTTP, मेल, और कई दूसरे सिस्टम के लिए अंदर आने वाले और बाहर जाने वाले channel adapters देता है।
- अपाचे कैमल (Apache Camel) के घटक routes और सैकड़ों बाहरी तकनीकों के बीच channel adapters के रूप में कार्य करते हैं।

## संबंधित पैटर्न

- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): आपके स्वामित्व वाले कोड के लिए एप्लिकेशन-के-अंदर समकक्ष।
- [मैसेजिंग ब्रिज](../मैसेजिंग-ब्रिज/): messaging सिस्टम को messaging सिस्टम से जोड़ता है, जबकि adapter एप्लिकेशन को messaging सिस्टम से जोड़ता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): फ़ॉर्मेट बदलता है; आमतौर पर adapter में अंतर्निहित।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): एक चैनल को आपके नियंत्रण वाले एप्लिकेशन के अंदर एक सर्विस से जोड़ता है, बहुत कुछ एक अंदर आने वाले adapter की तरह।
- [अडैप्टर](../अडैप्टर/): उसी विचार का ऑब्जेक्ट-स्तरीय पैटर्न।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): legacy मॉडल को adapter के पीछे रखने की डोमेन-मॉडलिंग प्रेरणा।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): वह polling तकनीक जिसे एक बाहर जाने वाला adapter अक्सर एप्लिकेशन के विरुद्ध उपयोग करता है।
- [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/): सामान्य अवधारणा; एक channel adapter एक ऐसे एप्लिकेशन के लिए एक endpoint है जिसके पास कोई नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Channel Adapter”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelAdapter.html>
- Apache Kafka दस्तावेज़ीकरण, “Kafka Connect”। <https://kafka.apache.org/documentation/#connect>
- Confluent दस्तावेज़ीकरण, “Kafka Connect”। <https://docs.confluent.io/platform/current/connect/index.html>
- Debezium दस्तावेज़ीकरण। <https://debezium.io/documentation/reference/stable/index.html>
- Spring Integration संदर्भ, “Channel Adapter”। <https://docs.spring.io/spring-integration/reference/channel-adapter.html>
- Apache Camel दस्तावेज़ीकरण, “Channel Adapter”। <https://camel.apache.org/components/latest/eips/channel-adapter.html>
- Microsoft, “Anti-corruption Layer pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Wikipedia, “Change data capture”। <https://en.wikipedia.org/wiki/Change_data_capture>
