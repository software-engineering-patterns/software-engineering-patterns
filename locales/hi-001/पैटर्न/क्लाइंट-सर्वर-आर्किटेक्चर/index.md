---
title: क्लाइंट-सर्वर आर्किटेक्चर
slug: क्लाइंट-सर्वर-आर्किटेक्चर
category: architecture
kind: pattern
summary: एक सिस्टम को ऐसे सर्वर में बाँटें जो संसाधनों के मालिक हैं और सेवाएँ देते हैं, और ऐसे क्लाइंट में जो एक नेटवर्क पर उन सेवाओं का अनुरोध करते हैं।
aliases:
  - क्लाइंट-सर्वर आर्किटेक्चर
  - क्लाइंट-सर्वर मॉडल
  - Client-server model
  - Client/server
tags:
  - architecture-style
  - distributed-systems
  - networking
related:
  - पीयर-टू-पीयर-आर्किटेक्चर
  - लेयर्ड-आर्किटेक्चर
  - ब्रोकर
  - रिमोट-प्रोसीजर-इनवोकेशन
  - रिक्वेस्ट-रिप्लाई
  - api-गेटवे
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - टाइमआउट
---
# क्लाइंट-सर्वर आर्किटेक्चर

## सारांश

एक क्लाइंट-सर्वर आर्किटेक्चर में, एक सर्वर एक संसाधन (डेटा, गणना, एक डिवाइस) का मालिक होता है और उसे एक सेवा के रूप में उजागर करता है, और क्लाइंट सर्वर को रिक्वेस्ट भेजते हैं और प्रतिक्रियाएँ पाते हैं। क्लाइंट हर बातचीत शुरू करते हैं; सर्वर प्रतीक्षा करते हैं, उत्तर देते हैं, और कभी बिना पूछे क्लाइंट को कॉल नहीं करते। यह वेब, डेटाबेस, ईमेल, और अधिकांश बिज़नेस सिस्टम का डिफ़ॉल्ट आकार है, और इसकी ताक़त यह है कि एक आधिकारिक जगह साझा स्टेट रखती है।

## अन्य नाम

क्लाइंट-सर्वर मॉडल, client/server, रिक्वेस्ट-प्रतिक्रिया आर्किटेक्चर।

## उद्देश्य

साझा संसाधनों और उनकी रक्षा करने वाले नियमों को एक जगह (सर्वर) में केंद्रीकृत करें, कई स्वतंत्र उपभोक्ताओं (क्लाइंट) को एक नेटवर्क पर उनका उपयोग करने दें, और दोनों पक्षों को अलग से विकसित, स्केल और डिप्लॉय होने दें जब तक उनके बीच का प्रोटोकॉल बना रहे।

## समस्या

एक क्षेत्रीय श्रृंखला बारह हार्डवेयर दुकानें चलाती है। हर दुकान का अपना पॉइंट-ऑफ़-सेल एप्लिकेशन है जिसका अपना स्थानीय इन्वेंटरी डेटाबेस है। हर रात दुकानें मुख्यालय को इन्वेंटरी स्प्रेडशीट ईमेल करती हैं, जहाँ कोई उन्हें हाथ से मिलाता है।

दिन में, एक ठेकेदार चालीस बोरी सीमेंट माँगने के लिए दुकान 3 को कॉल करता है। दुकान 3 के पास दस हैं। क्लर्क दुकान 7 को फ़ोन करता है, जिसके पास “भरपूर होनी चाहिए”, और ठेकेदार को शहर के दूसरे छोर भेजता है। दुकान 7 ने अपनी अंतिम तीस बोरियाँ एक घंटे पहले बेच दीं। इस बीच, ऑनलाइन दुकान, जो पिछली रात की मिलाई गई स्प्रेडशीट पढ़ती है, ऐसा सीमेंट बेचती रहती है जो किसी दुकान के पास नहीं। क़ीमत बदलावों को हर रजिस्टर तक पहुँचने में एक हफ़्ता लगता है क्योंकि किसी को हर डेटाबेस अपडेट करना पड़ता है। जब एक रजिस्टर की डिस्क विफल होती है, तो वह दुकान एक दिन के बिक्री रिकॉर्ड खो देती है।

दुकानों को इन्वेंटरी और क़ीमतों का एक साझा, वर्तमान दृश्य चाहिए, ऐसे नियमों से सुरक्षित जिनका हर रजिस्टर पालन करे, हर रजिस्टर को हर दूसरे रजिस्टर के बारे में जानने की ज़रूरत के बिना।

## संदर्भ और प्रभावी कारक

- **साझा स्टेट को एक मालिक चाहिए।** स्टॉक स्तर, अकाउंट शेष और आरक्षण सुसंगत होने चाहिए; कई कॉपियाँ भटकती हैं।
- **उपभोक्ता कई और विविध हैं।** रजिस्टर, एक वेबसाइट, एक मोबाइल ऐप, और एक रिपोर्टिंग टूल सभी को अलग आकारों में एक ही डेटा चाहिए।
- **क्लाइंट कम भरोसेमंद और कम विश्वसनीय हैं।** वे उन डिवाइस पर चलते हैं जिन्हें आप नियंत्रित नहीं करते, ऑफ़लाइन होते हैं, और उनके साथ छेड़छाड़ हो सकती है। केवल क्लाइंट पर लागू बिज़नेस नियम सुझाव हैं।
- **नेटवर्क मुफ़्त नहीं है।** हर रिक्वेस्ट विलंब जोड़ती है और विफल, टाइम आउट, या दो बार पहुँच सकती है।
- **केंद्रीय चीज़ें बाधा बनती हैं।** एक अकेला सर्वर एक क्षमता सीमा और विफलता का एक अकेला बिंदु है।
- **स्वतंत्र विकास।** आप हर क्लाइंट को उसी दिन अपडेट करने को मजबूर किए बिना सर्वर अपग्रेड करना चाहते हैं, और इसका उल्टा भी।

## समाधान

सिस्टम को एक नेटवर्क प्रोटोकॉल से जुड़ी दो भूमिकाओं में बाँटें, जैसा [client-server मॉडल](https://en.wikipedia.org/wiki/Client%E2%80%93server_model) में वर्णित है:

- **सर्वर**: एक लंबे समय तक चलने वाला प्रोसेस जो एक संसाधन का मालिक है, एक ज्ञात पते पर सुनता है, संसाधन के उपयोग के नियम लागू करता है, और रिक्वेस्ट का उत्तर देता है। यह कई क्लाइंट की समवर्ती सेवा करता है।
- **क्लाइंट**: एक प्रोसेस जो सर्वर का पता जानता है, कुछ चाहिए होने पर रिक्वेस्ट भेजता है, और प्रतिक्रियाओं को प्रस्तुत या उपयोग करता है। क्लाइंट एक-दूसरे से बात नहीं करते।
- **प्रोटोकॉल**: उनके बीच का अनुबंध: संदेश फ़ॉर्मेट, ऑपरेशन, एरर कोड, और वर्ज़निंग नियम। HTTP, SQL वायर प्रोटोकॉल, SMTP (Simple Mail Transfer Protocol), और gRPC सभी क्लाइंट-सर्वर प्रोटोकॉल हैं।

असममिति ही मुद्दा है। सर्वर प्राधिकारी है; क्लाइंट एक उपभोक्ता है। क्लाइंट आते-जाते हैं, और सर्वर को उनके अस्तित्व के बारे में तब तक जानने की ज़रूरत नहीं जब तक वे कॉल न करें।

दो विकल्प हर क्लाइंट-सर्वर डिज़ाइन को आकार देते हैं:

- **पतला या मोटा क्लाइंट।** एक [thin client](https://en.wikipedia.org/wiki/Thin_client) सर्वर जो भेजता है उसे दिखाने से थोड़ा अधिक करता है; एक [fat client](https://en.wikipedia.org/wiki/Fat_client) स्थानीय रूप से पर्याप्त लॉजिक चलाता है। मोटे क्लाइंट तेज़ महसूस होते हैं और ऑफ़लाइन काम करते हैं, लेकिन लॉजिक दोहराते हैं और अपडेट करना कठिन है।
- **स्टेटलेस या स्टेटफ़ुल सर्वर बातचीत।** एक [stateless protocol](https://en.wikipedia.org/wiki/Stateless_protocol) एक रिक्वेस्ट को प्रोसेस करने के लिए ज़रूरी सब कुछ रिक्वेस्ट में ही रखता है, ताकि कोई भी सर्वर प्रतिकृति उसका उत्तर दे सके। Roy Fielding की REST (Representational State Transfer) शैली ठीक इसीलिए क्लाइंट-सर्वर और स्टेटलेसनेस पर बनती है ताकि सर्वर एक लोड बैलेंसर के पीछे क्षैतिज रूप से स्केल कर सकें।

क्लाइंट-सर्वर एक वितरण निर्णय है, और यह संरचनात्मक निर्णयों के साथ जुड़ता है। सर्वर आमतौर पर आंतरिक रूप से एक [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/) है, और पारंपरिक तीन-टियर सिस्टम प्रस्तुति को क्लाइंट पर, बिज़नेस लॉजिक को एक एप्लिकेशन सर्वर पर, और डेटा को एक डेटाबेस सर्वर पर रखता है।

## संरचना

```mermaid
flowchart LR
    R1[Register, Store 3] -->|HTTPS request| LB
    R2[Register, Store 7] -->|HTTPS request| LB
    W[Online shop] -->|HTTPS request| LB
    LB[Load balancer] --> S1[Inventory server A]
    LB --> S2[Inventory server B]
    S1 --> DB[(Inventory database)]
    S2 --> DB
```

हर तीर एक क्लाइंट से शुरू होता है। रजिस्टर और ऑनलाइन दुकान एक सुपरिचित पते पर रिक्वेस्ट भेजते हैं। एक लोड बैलेंसर उन्हें समान, स्टेटलेस सर्वर प्रतिकृतियों में फैलाता है, जो सत्य के स्रोत के रूप में एक डेटाबेस साझा करती हैं। प्रतिक्रियाएँ उसी कनेक्शन से वापस जाती हैं। कोई रजिस्टर कभी दूसरे रजिस्टर से बात नहीं करता; जब दुकान 3 जानना चाहती है कि दुकान 7 के पास क्या है, तो वह सर्वर से पूछती है।

## उदाहरण

इन्वेंटरी सर्वर दो ऑपरेशन उजागर करता है: स्टॉक क्वेरी करना और स्टॉक आरक्षित करना। आरक्षण वह नियम है जिसे सर्वर पर रहना चाहिए, क्योंकि दो रजिस्टर एक ही क्षण सीमेंट की अंतिम बोरी बेचने की कोशिश कर सकते हैं। सर्वर Node के अंतर्निहित `http` मॉड्यूल का उपयोग करता है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface StockLevel { sku: string; storeId: string; onHand: number }
interface ReserveRequest { sku: string; storeId: string; quantity: number; requestId: string }

// Stand-in for the database; a real server would use a transaction or a conditional UPDATE.
const stock = new Map<string, number>([["CEMENT-40LB@store-3", 10], ["CEMENT-40LB@store-7", 0]]);
const completedRequests = new Map<string, StockLevel>(); // makes reserve idempotent

function key(sku: string, storeId: string): string {
  return `${sku}@${storeId}`;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/stock") {
      const sku = url.searchParams.get("sku") ?? "";
      const levels: StockLevel[] = [...stock.entries()]
        .filter(([k]) => k.startsWith(`${sku}@`))
        .map(([k, onHand]) => ({ sku, storeId: k.split("@")[1]!, onHand }));
      return send(res, 200, levels);
    }

    if (req.method === "POST" && url.pathname === "/reservations") {
      const body = (await readJson(req)) as ReserveRequest;
      const previous = completedRequests.get(body.requestId);
      if (previous) return send(res, 200, previous); // retry of a request we already handled

      const k = key(body.sku, body.storeId);
      const onHand = stock.get(k) ?? 0;
      if (!Number.isInteger(body.quantity) || body.quantity <= 0) {
        return send(res, 400, { error: "quantity must be a positive integer" });
      }
      if (onHand < body.quantity) {
        return send(res, 409, { error: "insufficient stock", onHand });
      }
      stock.set(k, onHand - body.quantity);
      const result: StockLevel = { sku: body.sku, storeId: body.storeId, onHand: onHand - body.quantity };
      completedRequests.set(body.requestId, result);
      return send(res, 201, result);
    }

    send(res, 404, { error: "not found" });
  } catch {
    send(res, 500, { error: "internal error" });
  }
});

server.listen(8080);
```

क्लाइंट एक छोटा टाइप्ड रैपर है जिसे हर रजिस्टर और ऑनलाइन दुकान साझा करते हैं। यह प्रोटोकॉल छिपाता है, एक टाइमआउट लागू करता है, और HTTP स्थिति कोड को सार्थक परिणामों में बदलता है।

```typescript
import type { ReserveRequest, StockLevel } from "./inventory-protocol"; // types shared with the server

export class InsufficientStockError extends Error {
  constructor(public readonly onHand: number) {
    super(`Only ${onHand} in stock`);
    this.name = "InsufficientStockError";
  }
}

export class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 3_000) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const response = await fetch(`${this.baseUrl}/stock?sku=${encodeURIComponent(sku)}`, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`Stock query failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel[];
  }

  // Pass the same requestId when retrying, so the server can deduplicate.
  async reserve(sku: string, storeId: string, quantity: number, requestId: string = crypto.randomUUID()): Promise<StockLevel> {
    const response = await fetch(`${this.baseUrl}/reservations`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku, storeId, quantity, requestId } satisfies ReserveRequest),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (response.status === 409) {
      const body = (await response.json()) as { onHand: number };
      throw new InsufficientStockError(body.onHand);
    }
    if (!response.ok) throw new Error(`Reservation failed: HTTP ${response.status}`);
    return (await response.json()) as StockLevel;
  }
}

// At the Store 3 register
const inventory = new InventoryClient("https://inventory.example.internal");

const levels = await inventory.stockFor("CEMENT-40LB");
const elsewhere = levels.filter((l) => l.storeId !== "store-3" && l.onHand >= 30);
console.log(elsewhere.length ? `Try ${elsewhere[0]!.storeId}` : "No other store has 30 bags");

try {
  await inventory.reserve("CEMENT-40LB", "store-3", 10);
} catch (error) {
  if (error instanceof InsufficientStockError) console.log(`Sold out here: ${error.onHand} left`);
  else throw error;
}
```

नियम “वह स्टॉक कभी मत बेचो जो तुम्हारे पास नहीं” केवल सर्वर पर रहता है; एक संशोधित या बग वाला रजिस्टर इसे तोड़ नहीं सकता। `requestId` एक क्लाइंट को एक टाइमआउट के बाद दो बार आरक्षित किए बिना एक आरक्षण सुरक्षित रूप से दोबारा आज़माने देता है, एक तकनीक जो [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) में कवर है। `StockLevel` और `ReserveRequest` टाइप दोनों पक्षों के बीच साझा हैं, जो कोड में व्यक्त प्रोटोकॉल अनुबंध है।

## कब उपयोग करें

- कई उपयोगकर्ताओं या डिवाइस को डेटा का एक सुसंगत, वर्तमान समूह साझा करना है।
- बिज़नेस नियम, सुरक्षा जाँचें, या लाइसेंसिंग एक ऐसी जगह लागू होनी चाहिए जिसके साथ उपयोगकर्ता छेड़छाड़ न कर सके।
- आप हर क्लाइंट को फिर से डिप्लॉय किए बिना लॉजिक को केंद्रीय रूप से अपडेट करना चाहते हैं।
- क्लाइंट संसाधन-सीमित हैं (ब्राउज़र, फ़ोन, कियोस्क, एम्बेडेड डिवाइस) और भारी काम प्रबंधित हार्डवेयर पर होना चाहिए।
- आपको एक संसाधन पर केंद्रीय ऑडिटिंग, बैकअप और एक्सेस कंट्रोल चाहिए।

## कब उपयोग न करें

- प्रतिभागियों की भूमिकाएँ और संसाधन लगभग बराबर हैं, और एक केंद्रीय सर्वर एकमात्र बाधा होगा; [पीयर-टू-पीयर आर्किटेक्चर](../पीयर-टू-पीयर-आर्किटेक्चर/) पर विचार करें।
- एप्लिकेशन को लंबी अवधि तक पूरी तरह ऑफ़लाइन काम करना है, और एक केंद्रीय प्राधिकारी उपलब्ध नहीं है; प्रतिकृति के साथ local-first डिज़ाइन का उपयोग करें, उदाहरण के लिए एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/)।
- सर्वर को घटनाएँ होते ही कई उपभोक्ताओं तक धकेलनी हैं और क्लाइंट ज़्यादातर सुनते हैं; एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) के साथ एक [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/) बार-बार पोलिंग से बेहतर फ़िट होता है।
- क्लाइंट और सर्वर को स्थान पारदर्शिता, गतिशील खोज, और कई विषम सर्विस चाहिए; उनके बीच एक [ब्रोकर](../ब्रोकर/) जोड़ें।
- सब कुछ एक मशीन पर एक प्रोसेस में चलता है। एक नेटवर्क सीमा बिना लाभ के विफलता तरीके जोड़ती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझा डेटा की एक आधिकारिक कॉपी | सर्वर एक बाधा है और, प्रतिकृति के बिना, विफलता का एक अकेला बिंदु |
| नियम और सुरक्षा वहाँ लागू जहाँ क्लाइंट उन्हें दरकिनार नहीं कर सकते | हर बातचीत नेटवर्क विलंब चुकाती है और बीच में विफल हो सकती है |
| सर्वर और क्लाइंट स्वतंत्र रूप से डिप्लॉय और विकसित होते हैं | प्रोटोकॉल बदलावों को वर्ज़निंग और पश्च संगतता चाहिए |
| सरल मानसिक मॉडल: कौन किसे कॉल करता है हमेशा स्पष्ट है | सर्वर क्षमता को क्लाइंट की संख्या के साथ बढ़ना होगा |
| क्लाइंट पतले और सस्ते हो सकते हैं | सर्वर या नेटवर्क डाउन होने पर क्लाइंट बेकार हैं |
| केंद्रीय बैकअप, ऑडिट और एक्सेस कंट्रोल | सर्वर संचालक हर किसी की रिक्वेस्ट की लागत ढोते हैं |

केंद्रीय तनाव केंद्रीकरण है। संसाधन और उसके नियमों को एक जगह रखना ही डेटा को सुसंगत और नियमों को भरोसेमंद बनाता है, और यही सर्वर को एक बाधा, एक लागत केंद्र, और एक लक्ष्य भी बनाता है। अधिकांश आधुनिक इन्फ्रास्ट्रक्चर (लोड बैलेंसर, रीड प्रतिकृतियाँ, कैश, CDN, फ़ेलओवर) भौतिक रूप से लोड फैलाते हुए “एक सर्वर” की तार्किक सरलता रखने के लिए मौजूद है। जब वह भी पर्याप्त नहीं, या जब किसी पक्ष पर केंद्रीय प्राधिकारी के रूप में भरोसा नहीं किया जाना चाहिए, तो आप पीयर-टू-पीयर क्षेत्र में हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्लाइंट पर कभी भरोसा न करें।** सर्वर पर हर इनपुट सत्यापित करें, भले ही क्लाइंट ने पहले ही उसे सत्यापित किया हो।
- **स्टेटलेस रिक्वेस्ट हैंडलिंग को प्राथमिकता दें।** सेशन स्टेट को रिक्वेस्ट में (एक टोकन) या एक साझा स्टोर में रखें, ताकि कोई भी प्रतिकृति किसी भी रिक्वेस्ट की सेवा कर सके और आप स्केल आउट कर सकें।
- **आंशिक विफलता के लिए डिज़ाइन करें।** क्लाइंट को हर कॉल पर एक [टाइमआउट](../टाइमआउट/), सावधान [रीट्राई](../रीट्राई/) व्यवहार, और सर्वर पर आइडेम्पोटेंट ऑपरेशन चाहिए।
- **प्रोटोकॉल का वर्ज़न बनाएँ।** फ़ील्ड बदलने के बजाय जोड़ें; पुराने क्लाइंट को एक परिभाषित अवधि तक सपोर्ट करें। दुकानों में रजिस्टर सर्वर के हफ़्तों बाद अपडेट हो सकते हैं।
- **बातचीत शैली जानबूझकर चुनें।** HTTP पर [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) डिफ़ॉल्ट है; gRPC जैसे [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) फ़्रेमवर्क कॉल को स्थानीय जैसा दिखाते हैं, जो सुविधाजनक है और नेटवर्क लागतें छिपा सकता है।
- **जब क्लाइंट प्रकार अलग हों तो हर एक के लिए API को आकार दें।** एक [API गेटवे](../api-गेटवे/) या [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) सर्वर की ओर बैठता है और वेब, मोबाइल और पार्टनर क्लाइंट के लिए प्रतिक्रियाओं को अनुकूलित करता है।
- **अनुबंध टेस्ट करें।** क्लाइंट और सर्वर के बीच टाइप या एक स्कीमा (OpenAPI, Protocol Buffers) साझा करें, और दोनों बिल्ड में अनुबंध टेस्ट चलाएँ।

## ज्ञात उपयोग

- World Wide Web: ब्राउज़र क्लाइंट हैं और वेब सर्वर HTTP रिक्वेस्ट का उत्तर देते हैं, जैसा RFC 9110 में निर्दिष्ट है।
- PostgreSQL और MySQL जैसे रिलेशनल डेटाबेस: एप्लिकेशन एक वायर प्रोटोकॉल पर क्लाइंट के रूप में जुड़ते हैं।
- ईमेल: मेल क्लाइंट भेजने के लिए SMTP और मेल सर्वर से पढ़ने के लिए IMAP का उपयोग करते हैं।
- Domain Name System: रिज़ॉल्वर नेम सर्वर को क्वेरी करते हैं, जो स्वयं दूसरे नेम सर्वर के क्लाइंट हैं।
- X Window System: एक उलटा नामकरण मामला जहाँ “सर्वर” उपयोगकर्ता की मशीन पर डिस्प्ले है और एप्लिकेशन उसके क्लाइंट हैं।

## संबंधित पैटर्न

- [पीयर-टू-पीयर आर्किटेक्चर](../पीयर-टू-पीयर-आर्किटेक्चर/): सममित विकल्प, जहाँ हर नोड क्लाइंट और सर्वर दोनों है।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): एक सर्वर की सामान्य आंतरिक संरचना, और n-tier डिप्लॉयमेंट का आधार।
- [ब्रोकर](../ब्रोकर/): एक मध्यस्थ जोड़ता है जो सर्वर खोजता है और रिक्वेस्ट आगे भेजता है, क्लाइंट को सर्वर स्थानों से अलग करते हुए।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): क्लाइंट के लिए सर्वर को कॉल करने का एक तरीका, रिमोट कॉल को स्थानीय जैसा दिखाते हुए।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): वह मूल संदेश आदान-प्रदान जिस पर क्लाइंट-सर्वर निर्भर है।
- [API गेटवे](../api-गेटवे/): कई सर्वर के सामने एक अकेला सर्वर-पक्ष प्रवेश बिंदु।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): हर क्लाइंट प्रकार के लिए एक सर्वर, ताकि हर क्लाइंट को उसके लिए आकार दिया गया API मिले।
- [टाइमआउट](../टाइमआउट/): एक धीमे सर्वर के विरुद्ध हर क्लाइंट को चाहिए पहली रक्षा।

## संदर्भ और आगे पढ़ने के लिए

- Len Bass, Paul Clements और Rick Kazman, *Software Architecture in Practice*, चौथा संस्करण, Addison-Wesley, 2021। क्लाइंट-सर्वर को एक component-and-connector पैटर्न के रूप में देखती है।
- Roy Thomas Fielding, “Architectural Styles and the Design of Network-based Software Architectures”, डॉक्टरेट शोध प्रबंध, University of California, Irvine, 2000। अध्याय 3 क्लाइंट-सर्वर और उसके रूपों का सर्वेक्षण करता है; अध्याय 5 उनसे REST निकालता है। <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- David Garlan और Mary Shaw, “An Introduction to Software Architecture”, Carnegie Mellon University तकनीकी रिपोर्ट CMU-CS-94-166, 1994। <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- R. Fielding, M. Nottingham और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9110>
- Andrew S. Tanenbaum और Maarten van Steen, *Distributed Systems: Principles and Paradigms*, दूसरा संस्करण, Pearson Prentice Hall, 2007। सिस्टम आर्किटेक्चर पर अध्याय 2।
- Microsoft, “N-tier architecture style”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Wikipedia, “Client-server model”। <https://en.wikipedia.org/wiki/Client%E2%80%93server_model>
