---
title: ट्रेसर बुलेट
slug: ट्रेसर-बुलेट
category: organizational
kind: pattern
summary: पहले सिस्टम की हर layer से होकर एक पतला, production-गुणवत्ता वाला पथ बनाएँ, देखें कि यह कहाँ लगता है, और उस वास्तविक कोड को बढ़ाकर अपना निशाना समायोजित करें।
aliases:
  - ट्रेसर बुलेट
  - अनुरेखक गोली
  - ट्रेसर कोड
  - ट्रेसर बुलेट विकास
  - Tracer Bullet
  - Tracer Code
  - Tracer Bullet Development
tags:
  - agile
  - incremental-delivery
  - architecture
  - risk-reduction
related:
  - वॉकिंग-स्केलेटन
  - स्पाइक
  - मिनिमम-वायबल-प्रोडक्ट
  - वर्टिकल-स्लाइस-आर्किटेक्चर
  - कंटीन्यूअस-इंटीग्रेशन
  - बिग-डिज़ाइन-अप-फ़्रंट
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
---
# ट्रेसर बुलेट

## सारांश

एक tracer bullet वास्तविक, production-गुणवत्ता कोड का एक पतला टुकड़ा है जो एक नए सिस्टम की हर layer से end to end चलता है: user interface, API, domain तर्क, भंडारण, और बाहरी integrations। यह बहुत कम करता है, लेकिन वास्तव में करता है, ताकि आप तुरंत देख सकें कि architecture लक्ष्य पर लगती है या नहीं। फिर आप कोड को फेंकने के बजाय रखते हैं और इसे सुविधा दर सुविधा मोटा करते हैं।

## अन्य नाम

ट्रेसर कोड (Tracer code), ट्रेसर बुलेट विकास (tracer bullet development)। Andrew Hunt और David Thomas ने *The Pragmatic Programmer* में शब्द प्रस्तुत किया। विचार Alistair Cockburn के [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) से भारी रूप से मेल खाता है; अंतर नीचे कवर किए गए हैं।

## उद्देश्य

किसी भी layer को गहराई में बनाने से पहले पूरे सिस्टम से होकर एक संकीर्ण लेकिन वास्तविक पथ बनाकर, इस पर तेज़, ठोस प्रतिक्रिया पाएँ कि एक नए सिस्टम के टुकड़े एक साथ फ़िट होते हैं या नहीं और परिणाम वह है या नहीं जो users चाहते हैं।

## समस्या

आपकी टीम एक online store के लिए एक shipment-tracking सुविधा शुरू कर रही है। ग्राहकों को एक order पृष्ठ खोलकर देखना चाहिए कि उनका parcel कहाँ है। काम एक React पृष्ठ, एक नए REST endpoint, एक orders database, एक carrier के tracking API, status अद्यतनों के लिए एक message queue, और एक नए cluster पर deployment को छूता है।

स्वाभाविक योजना काम को layer द्वारा बाँटना है। एक व्यक्ति पूरा database schema डिज़ाइन करता है, दूसरा एक पूर्ण carrier client लिखता है जो carrier द्वारा प्रदान हर endpoint को कवर करता है, तीसरा mocked data के साथ UI बनाता है। छह सप्ताह बाद आप integrate करते हैं। तब आप पाते हैं कि carrier समय क्षेत्रों के बिना timestamps लौटाता है, queue अद्यतन क्रम से बाहर वितरित करती है, UI एक ऐसे field की अपेक्षा करता है जो API कभी प्रदान नहीं करता, और cluster की network नीति carrier को बाहर जाने वाली calls रोकती है। हर layer समाप्त थी; सिस्टम काम नहीं करता। इससे भी बुरा, छह सप्ताह तक किसी ने एक ग्राहक को कुछ नहीं दिखाया, इसलिए आप यह भी नहीं जानते कि “मेरा parcel कहाँ है” सही प्रश्न भी था या नहीं।

मूल कठिनाई यह है कि आप अंधेरे में गोली चला रहे हैं। आवश्यकताएँ अस्पष्ट हैं, technologies टीम के लिए नई हैं, और घटकों के बीच की परस्पर क्रियाएँ वह जगह हैं जहाँ वास्तविक जोखिम रहता है। सब कुछ पहले से निर्दिष्ट करना उस अनिश्चितता को नहीं हटाता; यह केवल उस क्षण को टालता है जब आप इसे खोजते हैं।

## संदर्भ और प्रभावी कारक

- **integration जोखिम सबसे बड़ा अज्ञात है।** अलग-अलग घटक आमतौर पर समझे जाते हैं। वे वास्तविक network स्थितियों में, वास्तविक data प्रारूपों के साथ, एक साथ कैसे व्यवहार करते हैं, यह नहीं।
- **आवश्यकताएँ धुँधली हैं।** users अक्सर नहीं बता सकते कि वे क्या चाहते हैं जब तक वे कुछ चलता न देखें।
- **फेंकने योग्य काम महँगा है।** prototypes आपको चीज़ें सिखाते हैं, फिर फेंक दिए जाते हैं। अगर सीख उस कोड में रह सके जिसे आप रखते हैं, तो आप फिर से काम बचाते हैं।
- **हितधारक दृश्यमान प्रगति चाहते हैं।** एक चलता end-to-end पथ एक समाप्त schema से कहीं अधिक विश्वसनीय है।
- **पतला कोड अभी भी अच्छा कोड हो सकता है।** production गुणवत्ता का मतलब परीक्षण, त्रुटि संचालन, और logging है, पूर्णता नहीं। आप शुरुआत में पहले वाले सभी चाहते हैं और बाद वाले में से लगभग कुछ नहीं।
- **पहला पथ जगहों पर ग़लत होगा।** दृष्टिकोण केवल तब काम करता है जब टीम निशाना समायोजित करने को विफलता नहीं, सामान्य के रूप में स्वीकार करे।

## समाधान

Hunt और Thomas तोपख़ाने से छवि उधार लेते हैं। tracer rounds साधारण गोला-बारूद के बीच भरे जाते हैं और उड़ते समय चमकते हैं, ताकि एक तोपची देखे कि गोलियाँ वास्तव में कहाँ लगती हैं और पहले से सब कुछ गणना करने के बजाय वास्तविक समय में सुधार करे ([tracer ammunition](https://en.wikipedia.org/wiki/Tracer_ammunition) देखें)। software में, tracer कोड का पहला टुकड़ा है जो वास्तविक technologies और वास्तविक deployment लक्ष्य का उपयोग करके हर प्रमुख घटक को जोड़ता है।

उस पथ को इन नियमों से बनाएँ:

- **हर layer को छुएँ।** tracer user के click से database और बाहरी सर्विस तक जाता है और वापस आता है। एक layer छोड़ना उद्देश्य को विफल करता है, क्योंकि वह layer वह जगह है जहाँ आश्चर्य प्रतीक्षा कर रहा है।
- **इसे दुबला रखें, नक़ली नहीं।** एक happy path, न्यूनतम fields, और सरल algorithms के साथ एक परिदृश्य लागू करें। जो ज़रूरी है वह hard-code करें, लेकिन hard-coding को वास्तविक interfaces के पीछे रखें।
- **इसे production मानकों तक लिखें।** परीक्षण, त्रुटि संचालन, संरचित logging, और एक वास्तविक build pipeline। यह कोड वह skeleton है जिसे आप बढ़ाएँगे, एक खाका नहीं।
- **इसे दिखाएँ और मापें।** users को पथ का demo दें, इसे एक वास्तविक परिवेश में देखें, और जो सीखें इकट्ठा करें।
- **समायोजित करें और मोटा करें।** उन हिस्सों को बदलें जो चूक गए। फिर पथ को बढ़ाकर अगली सुविधा जोड़ें, कभी एक समानांतर बनाकर नहीं।

प्रतिभागी हैं:

- **Tracer पथ**: सभी घटकों से होकर न्यूनतम end-to-end टुकड़ा।
- **घटक सीमाएँ**: layers के बीच के interfaces, जिन्हें tracer चलाता है और जो कार्यान्वयनों के बढ़ने के साथ जगह पर रहते हैं।
- **प्रतिक्रिया loop**: demos, स्वचालित end-to-end परीक्षण, और production telemetry जो आपको बताते हैं कि गोली कहाँ लगी।
- **टीम**: वे चुनते हैं कि अगले round को क्या मारना चाहिए, इसके आधार पर कि पिछले ने क्या प्रकट किया।

### यह अपने पड़ोसियों से कैसे भिन्न है

एक [स्पाइक](../स्पाइक/) एक प्रश्न का उत्तर देने के लिए लिखा और फिर फेंक दिया गया अनुसंधान कोड है। एक tracer bullet रखी जाती है। एक [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) एक architecture और deployment लेंस से देखी पहली tracer bullet है: Cockburn एक छोटे end-to-end function और उसके इर्द-गिर्द build और deploy machinery पर ज़ोर देते हैं। tracer bullet विकास ऐसे पथों के साथ सिस्टम बढ़ाने और हर एक के बाद निशाना सुधारने की निरंतर आदत है। एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) ग्राहकों के साथ एक व्यावसायिक परिकल्पना का परीक्षण करता है और इसमें बिल्कुल कोड शामिल न हो सकता; एक tracer bullet एक तकनीकी और कार्यात्मक परिकल्पना का परीक्षण करती है और हमेशा वास्तविक कोड शामिल करती है। अंत में, *The Pragmatic Programmer* स्वयं tracer कोड को prototyping से भ्रमित करने के विरुद्ध चेतावनी देती है: एक prototype एक सिस्टम के एक पहलू की खोज करता है और फेंकने योग्य है, जबकि tracer कोड अंतिम product का एक वास्तविक, भले अधूरा, हिस्सा है।

## संरचना

```mermaid
flowchart LR
    UI[Order page] --> API[GET /orders/:id/tracking]
    API --> SVC[TrackingService]
    SVC --> DB[(Orders table)]
    SVC --> CARRIER[Carrier API adapter]
    CARRIER --> EXT[Carrier sandbox]
    TEST[End-to-end test] -. fires through .-> UI
    SVC -. logs and metrics .-> OBS[Observability]
```

end-to-end परीक्षण order पृष्ठ और endpoint से एक अनुरोध चलाता है, जो वास्तविक database से एक order पढ़ता है और carrier sandbox से एक status माँगता है। हर तीर वास्तविक transport पर एक वास्तविक call है। हर box के पीछे सबसे पतला कार्यान्वयन बैठता है जो काम करता है: एक carrier, एक status field, कोई caching नहीं। logs और metrics दिखाते हैं कि यह कहाँ लगता है और कहाँ चूकता है, और अगली पुनरावृत्ति उस box को मोटा करती है जो सबसे कमज़ोर साबित हुआ।

## उदाहरण

यह TypeScript tracer Node के अंतर्निहित HTTP server और `fetch` का उपयोग करके, एक carrier के लिए shipment tracking end to end वितरित करता है। interfaces वे हैं जिन्हें टीम रखने की अपेक्षा करती है; कार्यान्वयन जानबूझकर पतले हैं।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Domain types: start with the fields the first screen needs, nothing more.
export interface TrackingStatus {
  orderId: string;
  carrier: "acme-parcel";
  state: "label-created" | "in-transit" | "delivered" | "unknown";
  lastUpdatedAt: string; // ISO 8601, always UTC
}

export interface OrderRepository {
  findTrackingNumber(orderId: string): Promise<string | undefined>;
}

export interface CarrierClient {
  fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">>;
}

// Thin but real: talks to the actual database through a pooled client.
export class PgOrderRepository implements OrderRepository {
  constructor(private readonly db: { query(sql: string, args: unknown[]): Promise<{ rows: any[] }> }) {}

  async findTrackingNumber(orderId: string): Promise<string | undefined> {
    const { rows } = await this.db.query(
      "select tracking_number from orders where id = $1",
      [orderId],
    );
    return rows[0]?.tracking_number ?? undefined;
  }
}

// Thin but real: one carrier, one endpoint, explicit time zone handling.
export class AcmeParcelClient implements CarrierClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">> {
    const response = await fetch(`${this.baseUrl}/v2/shipments/${encodeURIComponent(trackingNumber)}`, {
      headers: { authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`carrier responded ${response.status}`);
    const body = (await response.json()) as { status: string; updated: string; tz_offset: string };
    return {
      carrier: "acme-parcel",
      state: mapAcmeState(body.status),
      // The tracer revealed that the carrier sends local time plus a separate offset.
      lastUpdatedAt: new Date(`${body.updated}${body.tz_offset}`).toISOString(),
    };
  }
}

function mapAcmeState(raw: string): TrackingStatus["state"] {
  switch (raw) {
    case "LBL": return "label-created";
    case "TRN": return "in-transit";
    case "DLV": return "delivered";
    default: return "unknown";
  }
}

export class TrackingService {
  constructor(private readonly orders: OrderRepository, private readonly carrier: CarrierClient) {}

  async statusFor(orderId: string): Promise<TrackingStatus | undefined> {
    const trackingNumber = await this.orders.findTrackingNumber(orderId);
    if (!trackingNumber) return undefined;
    const status = await this.carrier.fetchStatus(trackingNumber);
    return { orderId, ...status };
  }
}

export function trackingHandler(service: TrackingService) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const match = /^\/orders\/([\w-]+)\/tracking$/.exec(req.url ?? "");
    if (req.method !== "GET" || !match) {
      res.writeHead(404).end();
      return;
    }
    try {
      const status = await service.statusFor(match[1]);
      if (!status) {
        res.writeHead(404, { "content-type": "application/json" }).end('{"error":"no shipment"}');
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(status));
    } catch (error) {
      console.error(JSON.stringify({ event: "tracking.failed", orderId: match[1], error: String(error) }));
      res.writeHead(502, { "content-type": "application/json" }).end('{"error":"carrier unavailable"}');
    }
  };
}
```

wiring और end-to-end परीक्षण भी tracer का हिस्सा हैं। परीक्षण pipeline में एक seeded database और carrier के sandbox के विरुद्ध चलता है, इसलिए हर commit गोली को फिर से चलाता है।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

test("an order with a shipment shows its tracking status end to end", async () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    "insert into orders (id, tracking_number) values ($1, $2) on conflict (id) do nothing",
    ["ord-1001", process.env.SANDBOX_TRACKING_NUMBER],
  );

  const service = new TrackingService(
    new PgOrderRepository(pool),
    new AcmeParcelClient(process.env.CARRIER_SANDBOX_URL!, process.env.CARRIER_API_KEY!),
  );
  const server = createServer(trackingHandler(service)).listen(0);
  const { port } = server.address() as { port: number };

  try {
    const response = await fetch(`http://localhost:${port}/orders/ord-1001/tracking`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as TrackingStatus;
    assert.equal(body.orderId, "ord-1001");
    assert.match(body.lastUpdatedAt, /Z$/);
  } finally {
    server.close();
    await pool.end();
  }
});
```

ध्यान दें कि tracer क्या छोड़ता है: एक दूसरा carrier, caching, queue पर push अद्यतन, retries, और pagination। इनमें से हर एक बाद का round बनता है, इस पथ में जोड़ा गया। यह भी ध्यान दें कि इसने पहले से क्या पकड़ा: carrier के payload में समय क्षेत्र की विचित्रता, जिसे एक mocked client integration सप्ताह तक छिपा देता।

## कब उपयोग करें

- आप कुछ नया बना रहे हैं जहाँ आवश्यकताएँ अस्पष्ट हैं और users को प्रतिक्रिया देने से पहले इसे चलता देखना होगा।
- सिस्टम कई technologies या टीमों में फैला है, और सबसे जोखिम भरा हिस्सा यह है कि टुकड़े कैसे जुड़ते हैं।
- आप एक अपरिचित framework, platform, या तृतीय-पक्ष API अपना रहे हैं और वास्तविक कोड के अंदर इसके तेज़ किनारे खोजना चाहते हैं।
- हितधारकों को प्रति layer प्रतिशत-पूर्ण reports के बजाय प्रगति का शुरुआती, ईमानदार सबूत चाहिए।
- आप चाहते हैं कि build, परीक्षण, और deployment pipeline आख़िरी के बजाय पहले सप्ताह से मौजूद हो।

## कब उपयोग न करें

- आपको एक संकीर्ण तकनीकी प्रश्न का उत्तर देना है, जैसे कि एक library एक प्रारूप parse कर सकती है या नहीं। एक [स्पाइक](../स्पाइक/) लिखें और इसे फेंक दें।
- architecture अच्छी तरह चला हुआ है और टीम ने उसी प्रकार का सिस्टम कई बार बनाया है। एक tracer थोड़ा जोड़ता है जो टीम पहले से नहीं जानती।
- आप users के साथ रूप-रंग या एक व्यावसायिक विचार की खोज कर रहे हैं और कोड रखने का इरादा नहीं रखते। एक paper prototype या एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) प्रयोग सस्ता है।
- एक बाहरी बाधा, जैसे एक नियामक, किसी भी कोड लिखे जाने से पहले एक पूरी तरह निर्दिष्ट डिज़ाइन मजबूर करती है। आप अभी भी उस डिज़ाइन के अंदर tracers बना सकते हैं, लेकिन वे इसे आकार नहीं देंगे।
- टीम tracer को “done” मानने से ख़ुद को रोक नहीं सकती। अगर एक पतला पथ इसे मोटा करने के समय के बिना अंतिम product के रूप में ship होगा, तो आप तकनीकी ऋण बना रहे हैं, tracer नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| महीनों के बजाय दिनों में integration समस्याएँ सामने लाता है | शुरुआती कोड अनुमानों से आकार लेता है जिन्हें दर्दनाक संशोधन की ज़रूरत हो सकती है |
| users जल्दी कुछ वास्तविक देखते और उस पर प्रतिक्रिया देते हैं | एक दृश्यमान demo को लगभग समाप्त product समझा जा सकता है |
| सीख उस कोड में रहती है जिसे आप रखते हैं, इसलिए कम काम फेंका जाता है | पहले दिन से production मानक चाहिए, जो शुरुआत में धीमा लगता है |
| pipeline, deployment, और observability शुरुआत से मौजूद हैं | उन विशेषज्ञों में बाँटना कठिन जो एक layer के स्वामी होना पसंद करते हैं |
| हर सुविधा एक काम करते पथ को बढ़ाती है, इसलिए सिस्टम हमेशा integrated है | अगर टीम प्रश्न करना बंद कर दे तो पहले पथ के interfaces बहुत जल्दी कठोर हो सकते हैं |

केंद्रीय तनाव कोड रखने और लचीले रहने के बीच है। क्योंकि आप tracer रखते हैं, इसके शुरुआती निर्णय वज़न रखते हैं, फिर भी वे निर्णय उस सबसे कम जानकारी के साथ लिए गए जो आपके पास कभी होगी। प्रथा इसे tracer को इतना पतला रखकर हल करती है कि इसे बदलना सस्ता हो, और हर round को निशाना सुधारने के अवसर के रूप में मानकर। टीमें दोनों चरम सीमाओं पर मुसीबत में पड़ती हैं: वे या तो पहले पथ को एक कठोर ढाँचे में चमकाती हैं जिसके इर्द-गिर्द बाद की सुविधाओं को मुड़ना पड़ता है, या वे इसे एक फेंकने योग्य prototype की तरह मानती हैं और इसे कभी production मानकों तक नहीं लातीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले सबसे जोखिम भरा पथ चुनें।** पहले tracer को उस integration को पार करना चाहिए जिसके बारे में आप सबसे कम निश्चित हैं, न कि उसे जो सबसे अच्छा demo देता है।
- **वास्तविक infrastructure उपयोग करें।** tracer को एक ऐसे परिवेश में deploy करें जो production जैसा हो। कई integration आश्चर्य network नीतियाँ, secrets, और certificates हैं।
- **interfaces के पीछे hard-code करें।** अगर आपको एक निश्चित विनिमय दर या एक अकेला carrier चाहिए, तो इसे वास्तविक interface के एक कार्यान्वयन के अंदर रखें ताकि बाद में इसे बदलना एक class को छुए।
- **एक end-to-end परीक्षण रखें।** tracer के काम करने को साबित करने वाला परीक्षण पूरे पथ के लिए regression परीक्षण बनता है, और यह [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) में चलता है।
- **ऊर्ध्वाधर रूप से बढ़ें।** बाद के काम को आगे के end-to-end टुकड़ों के रूप में व्यवस्थित करें; [वर्टिकल स्लाइस आर्किटेक्चर](../वर्टिकल-स्लाइस-आर्किटेक्चर/) इसके लिए एक स्वाभाविक कोड संरचना है।
- **अटकलबाज़ी वाली layers का विरोध करें।** tracer में “क्योंकि हमें इसकी ज़रूरत होगी” एक caching tier या plugin सिस्टम न जोड़ें। वह विचार का उलटा है; [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) देखें।

## संबंधित पैटर्न

- [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/): पहला tracer, build और deployment पर विशेष ध्यान के साथ; दोनों शब्द अक्सर परस्पर उपयोग होते हैं।
- [स्पाइक](../स्पाइक/): फेंकने योग्य अनुसंधान कोड; इसे एक ऐसे प्रश्न का उत्तर देने के लिए उपयोग करें जिसका उत्तर tracer सस्ते में नहीं दे सकता।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): ग्राहकों के साथ एक व्यावसायिक परिकल्पना का परीक्षण करता है; एक tracer परीक्षण करता है कि सिस्टम एक साथ टिकता है या नहीं।
- [वर्टिकल स्लाइस आर्किटेक्चर](../वर्टिकल-स्लाइस-आर्किटेक्चर/): एक कोड संगठन जो एक समय में एक end-to-end पथ से सिस्टम बढ़ाने के अनुकूल है।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): हर commit पर tracer पथ को हरा रखता है।
- [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/): वह दृष्टिकोण जिसके विरुद्ध tracer bullets धकेलती हैं, जहाँ कुछ भी चलने से पहले हर layer निर्दिष्ट होती है।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): tracer को दुबला रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Andrew Hunt और David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999। मूल “Tracer Bullets” खंड।
- David Thomas और Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। tracer bullets और prototypes की संशोधित चर्चा। <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004। Walking Skeleton रणनीति का वर्णन करती है।
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। हर project को स्वीकृति परीक्षणों द्वारा चालित एक end-to-end walking skeleton से शुरू करती है।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010।
- Wikipedia, “Iterative and incremental development”। <https://en.wikipedia.org/wiki/Iterative_and_incremental_development>
- Wikipedia, “Software prototyping”, फेंकने योग्य और विकासवादी prototypes के बीच विरोधाभास के लिए। <https://en.wikipedia.org/wiki/Software_prototyping>
