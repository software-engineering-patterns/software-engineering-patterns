---
title: क्लीन आर्किटेक्चर
slug: क्लीन-आर्किटेक्चर
category: architecture
kind: pattern
summary: एक सिस्टम को entities, use cases, interface adapters और frameworks के संकेंद्रित वृत्तों के रूप में व्यवस्थित करें, सोर्स-कोड निर्भरताएँ केवल अंदर की ओर इशारा करती हुई ताकि बिज़नेस नियम कभी डिलीवरी या भंडारण विवरणों पर निर्भर न हों।
aliases:
  - क्लीन आर्किटेक्चर
  - स्वच्छ आर्किटेक्चर
  - Clean Architecture
tags:
  - architecture-style
  - dependency-inversion
  - testability
  - use-cases
related:
  - हेक्सागोनल-आर्किटेक्चर
  - ओनियन-आर्किटेक्चर
  - लेयर्ड-आर्किटेक्चर
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - हम्बल-ऑब्जेक्ट
  - स्थिर-निर्भरता-सिद्धांत
  - वर्टिकल-स्लाइस-आर्किटेक्चर
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
---
# क्लीन आर्किटेक्चर

## सारांश

क्लीन आर्किटेक्चर Robert C. Martin द्वारा [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/), [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/) और समान आर्किटेक्चर का संकेंद्रित वृत्तों के एक मॉडल में संश्लेषण है: केंद्र में entities, फिर use cases, फिर interface adapters, फिर frameworks और drivers। इसका एकमात्र शासक नियम, Dependency Rule, कहता है कि सोर्स-कोड निर्भरताएँ केवल अंदर की ओर इशारा करती हैं। डेटा सरल संरचनाओं के रूप में सीमाएँ पार करता है, और नियंत्रण भीतरी वृत्तों द्वारा परिभाषित इंटरफ़ेस के ज़रिए बाहर की ओर बहता है, इसलिए बिज़नेस नियमों को वेब फ़्रेमवर्क, डेटाबेस, या यूज़र इंटरफ़ेस के बिना टेस्ट, डिप्लॉय और समझा जा सकता है।

## उद्देश्य

ऐसे सिस्टम बनाएँ जो फ़्रेमवर्क से स्वतंत्र, बाहरी तत्वों के बिना टेस्ट योग्य, यूज़र इंटरफ़ेस से स्वतंत्र, डेटाबेस से स्वतंत्र, और किसी भी बाहरी एजेंसी से स्वतंत्र हों, नीति और विवरण को इस तरह व्यवस्थित करके कि विवरण हमेशा नीति पर निर्भर रहे।

## समस्या

एक वेयरहाउस सिस्टम के स्टॉक आरक्षण फ़ीचर पर विचार करें। जब एक ग्राहक चेकआउट करता है, तो सिस्टम को हर वस्तु की माँगी गई मात्रा आरक्षित करनी है, स्टॉक कम होने पर इनकार करना है, और एक नियम का सम्मान करना है कि स्टॉक का एक अंश उच्च-प्राथमिकता ग्राहकों के लिए एक सुरक्षा बफ़र के रूप में रोका जाता है।

मौजूदा कोड में, आरक्षण लॉजिक एक वेब फ़्रेमवर्क कंट्रोलर एक्शन में रहता है। यह फ़्रेमवर्क रिक्वेस्ट ऑब्जेक्ट पढ़ता है, पंक्तियाँ लॉक करने के लिए ORM को कॉल करता है, बफ़र नियम इनलाइन लागू करता है, HTTP स्थिति कोड के साथ एक JSON प्रतिक्रिया फ़ॉर्मेट करता है, और फ़्रेमवर्क के लॉगर से लॉग करता है। वही नियम एक रात्रिकालीन बैच जॉब को चाहिए जो बैकऑर्डर के लिए स्टॉक फिर से आरक्षित करता है, इसलिए बैच जॉब एक नकली रिक्वेस्ट ऑब्जेक्ट के साथ कंट्रोलर एक्शन को कॉल करता है। प्रतिक्रिया कैसी दिखती है इसे बदलना नियम बदलने का जोखिम रखता है। फ़्रेमवर्क अपग्रेड करने का मतलब बिज़नेस लॉजिक छूना है। और बफ़र नियम का एक टेस्ट पूरे फ़्रेमवर्क को बूट करता है।

हर आर्किटेक्चर जिस प्रश्न का उत्तर देता है वह यह है कि कौन-से हिस्से किन पर निर्भर हैं। यहाँ, सबसे महत्वपूर्ण कोड (नियम) सबसे कम महत्वपूर्ण विवरणों (फ़्रेमवर्क, ORM, JSON आकार) पर निर्भर है, इसलिए हर विवरण बदलाव नियम में लहर बनकर पहुँचता है।

## संदर्भ और प्रभावी कारक

- **नीति विवरण से अधिक मूल्यवान और अधिक स्थिर है।** बिज़नेस नियम बिज़नेस कारणों से बदलते हैं; फ़्रेमवर्क और डेटाबेस तकनीकी कारणों से।
- **उपयोग मामले दिखने चाहिए।** कोडबेस पढ़ने वाले किसी को “reserve stock” और “release reservation” दिखने चाहिए, “controllers” और “models” नहीं।
- **कई डिलीवरी तंत्र एक ही नियम साझा करते हैं।** वेब, बैच जॉब, मैसेज उपभोक्ता, और टेस्ट सभी एक ही उपयोग मामले बुलाते हैं।
- **प्रस्तुति लॉजिक को टेस्ट करना कठिन है** जब वह यूज़र इंटरफ़ेस टूलकिट से उलझा हो।
- **सीमाओं की लागत है।** हर सीमा इंटरफ़ेस और डेटा संरचनाएँ जोड़ती है; हर फ़ीचर के लिए सीमाओं का एक पूरा समूह कोड को दोगुना कर सकता है।
- **फ़्रेमवर्क आपके कोड का मालिक बनना चाहते हैं।** फ़्रेमवर्क बेस क्लास से इनहेरिट करना आपके नियमों को फ़्रेमवर्क के जीवनकाल से बाँधता है।

## समाधान

सिस्टम को चार संकेंद्रित वृत्तों में व्यवस्थित करें (Martin ज़ोर देते हैं कि चार सामान्य है, अनिवार्य नहीं) और **Dependency Rule** का पालन करें: एक भीतरी वृत्त में कुछ भी एक बाहरी वृत्त में किसी चीज़ के बारे में कुछ नहीं जान सकता, फ़ंक्शन, क्लास और डेटा फ़ॉर्मेट के नामों सहित।

- **Entities**: उद्यम-व्यापी बिज़नेस नियम। ऑब्जेक्ट या फ़ंक्शन जो तब भी मौजूद होते जब उन्हें स्वचालित करने के लिए कोई सॉफ़्टवेयर न होता, जैसे “एक स्टॉक वस्तु मानक ग्राहकों के लिए अपने सुरक्षा बफ़र से नीचे नहीं जा सकती”।
- **Use cases**: एप्लिकेशन-विशिष्ट बिज़नेस नियम। हर उपयोग मामला (एक interactor) एक उपयोगकर्ता लक्ष्य प्राप्त करने के लिए entities का संचालन करता है, और अपनी ज़रूरत के सीमा इंटरफ़ेस परिभाषित करता है।
- **Interface adapters**: डेटा को उपयोग मामलों के लिए सुविधाजनक रूप और बाहरी एजेंसियों के लिए सुविधाजनक रूप के बीच बदलते हैं। कंट्रोलर, प्रेज़ेंटर, व्यू मॉडल और गेटवे (रिपॉज़िटरी कार्यान्वयन) यहाँ रहते हैं।
- **Frameworks और drivers**: वेब फ़्रेमवर्क, डेटाबेस, मैसेज ब्रोकर, यूज़र इंटरफ़ेस टूलकिट। ज़्यादातर गोंद कोड।

सीमाएँ पार करना एक निश्चित नुस्ख़े का अनुसरण करता है:

- एक **कंट्रोलर** एक आने वाली रिक्वेस्ट को एक सादे **request model** में बदलता है और उपयोग मामले को उसकी **input boundary** (एक इंटरफ़ेस) के ज़रिए कॉल करता है।
- उपयोग मामला अपना काम करता है और एक सादा **response model** अपनी **output boundary** (एक और इंटरफ़ेस) को पास करता है, जिसे adapter वृत्त में एक **प्रेज़ेंटर** लागू करता है।
- प्रेज़ेंटर response model को एक **view model** में बदलता है: दिखाने के लिए तैयार स्ट्रिंग और फ़्लैग। व्यू स्वयं एक [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/) है जो केवल view model फ़ील्ड को स्क्रीन पर कॉपी करता है।
- जब एक उपयोग मामले को डेटा चाहिए, तो वह अपने स्वामित्व वाले एक **गेटवे** इंटरफ़ेस को कॉल करता है; एक एडैप्टर उसे लागू करता है। यह फिर से [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है, और इसी तरह नियंत्रण बाहर बह सकता है जबकि निर्भरताएँ अंदर इशारा करती हैं।

क्लीन आर्किटेक्चर को उसके पूर्ववर्तियों से जो अलग करता है वह ज़्यादातर सीमा का यह स्पष्ट उपचार है: नामित वृत्त, request और response models जो सादे [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) हैं, और बाहर जाते समय प्रेज़ेंटर।

## संरचना

```mermaid
flowchart LR
    subgraph FD["Frameworks and drivers"]
        Web[HTTP server]
        DB[(Database)]
    end
    subgraph IA["Interface adapters"]
        Ctrl[ReserveStockController]
        Pres[ReserveStockPresenter]
        Gw[SqlStockGateway]
    end
    subgraph UC["Use cases"]
        In[[ReserveStockInput]]
        Int[ReserveStockInteractor]
        Out[[ReserveStockOutput]]
        GwI[[StockGateway]]
    end
    subgraph EN["Entities"]
        Item[StockItem]
    end
    Web --> Ctrl --> In
    Int -. implements .-> In
    Int --> Item
    Int --> Out
    Pres -. implements .-> Out
    Int --> GwI
    Gw -. implements .-> GwI
    Gw --> DB
```

एक वृत्त सीमा पार करने वाला हर ठोस तीर अंदर की ओर, entities की ओर इशारा करता है। adapter वृत्त से use case वृत्त में दो बिंदीदार “implements” तीर ही नियंत्रण के बाहर की ओर प्रवाह को संभव बनाते हैं: interactor `ReserveStockOutput` और `StockGateway` को कॉल करता है, जिनका वह मालिक है, और adapter वृत्त कार्यान्वयन देता है।

## उदाहरण

Entities वे नियम रखते हैं जो बिज़नेस के किसी भी एप्लिकेशन में सत्य होते।

```typescript
// entities/stock-item.ts
export type CustomerTier = "standard" | "priority";

export class StockItem {
  constructor(readonly sku: string, private onHand: number, private reserved: number, readonly safetyBuffer: number) {}

  available(tier: CustomerTier): number {
    const free = this.onHand - this.reserved;
    return tier === "priority" ? free : Math.max(0, free - this.safetyBuffer);
  }

  reserve(quantity: number, tier: CustomerTier): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
    if (quantity > this.available(tier)) throw new InsufficientStock(this.sku, quantity, this.available(tier));
    this.reserved += quantity;
  }

  snapshot() {
    return { sku: this.sku, onHand: this.onHand, reserved: this.reserved, safetyBuffer: this.safetyBuffer };
  }
}

export class InsufficientStock extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Insufficient stock for ${sku}`);
  }
}
```

use case वृत्त अपनी सीमाएँ और सादी डेटा संरचनाएँ परिभाषित करता है, फिर interactor लागू करता है।

```typescript
// use-cases/reserve-stock.ts
import { type CustomerTier, InsufficientStock, type StockItem } from "../entities/stock-item.js";

export interface ReserveStockRequest { orderId: string; tier: CustomerTier; lines: { sku: string; quantity: number }[] }
export type ReserveStockResponse =
  | { kind: "reserved"; orderId: string; lines: { sku: string; quantity: number; remaining: number }[] }
  | { kind: "insufficient"; orderId: string; sku: string; requested: number; available: number }
  | { kind: "unknown-sku"; orderId: string; sku: string };

export interface ReserveStockInput { reserve(request: ReserveStockRequest): Promise<void> }
export interface ReserveStockOutput { present(response: ReserveStockResponse): void }

export interface StockGateway {
  // Loads items and runs the callback atomically; saves them if it returns normally.
  withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T>;
}

export class ReserveStockInteractor implements ReserveStockInput {
  constructor(private readonly stock: StockGateway, private readonly output: ReserveStockOutput) {}

  async reserve(request: ReserveStockRequest): Promise<void> {
    const skus = request.lines.map((l) => l.sku);
    try {
      const response = await this.stock.withItems(skus, (items): ReserveStockResponse => {
        const missing = skus.find((sku) => !items.has(sku));
        if (missing) return { kind: "unknown-sku", orderId: request.orderId, sku: missing };
        for (const line of request.lines) items.get(line.sku)!.reserve(line.quantity, request.tier);
        return {
          kind: "reserved",
          orderId: request.orderId,
          lines: request.lines.map((l) => ({ ...l, remaining: items.get(l.sku)!.available("standard") })),
        };
      });
      this.output.present(response);
    } catch (error) {
      if (!(error instanceof InsufficientStock)) throw error;
      this.output.present({ kind: "insufficient", orderId: request.orderId, sku: error.sku, requested: error.requested, available: error.available });
    }
  }
}
```

interface adapters अंदर और बाहर अनुवाद करते हैं। प्रेज़ेंटर पहले से फ़ॉर्मेट की गई हर चीज़ के साथ एक view model बनाता है, इसलिए व्यू के पास लेने के लिए कोई निर्णय नहीं।

```typescript
// adapters/reserve-stock-web.ts
import type { ReserveStockInput, ReserveStockOutput, ReserveStockResponse } from "../use-cases/reserve-stock.js";

export interface ReserveStockViewModel { status: number; body: { ok: boolean; message: string; lines?: string[] } }

export class ReserveStockPresenter implements ReserveStockOutput {
  viewModel: ReserveStockViewModel = { status: 500, body: { ok: false, message: "No response" } };

  present(response: ReserveStockResponse): void {
    switch (response.kind) {
      case "reserved":
        this.viewModel = {
          status: 200,
          body: { ok: true, message: `Stock reserved for ${response.orderId}`, lines: response.lines.map((l) => `${l.sku} x${l.quantity} (${l.remaining} left)`) },
        };
        break;
      case "insufficient":
        this.viewModel = { status: 409, body: { ok: false, message: `Only ${response.available} of ${response.sku} available, ${response.requested} requested` } };
        break;
      case "unknown-sku":
        this.viewModel = { status: 404, body: { ok: false, message: `Unknown product ${response.sku}` } };
        break;
    }
  }
}

export class ReserveStockController {
  constructor(private readonly useCase: ReserveStockInput) {}

  async handle(json: unknown, customerTier: "standard" | "priority"): Promise<void> {
    const body = json as { order_id?: string; items?: { sku: string; qty: number }[] };
    if (!body.order_id || !Array.isArray(body.items)) throw new TypeError("order_id and items are required");
    await this.useCase.reserve({ orderId: body.order_id, tier: customerTier, lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty })) });
  }
}
```

सबसे बाहरी वृत्त में, एक रिक्वेस्ट हैंडलर हर रिक्वेस्ट के लिए एक कंट्रोलर और प्रेज़ेंटर जोड़ता है और view model को HTTP प्रतिक्रिया में कॉपी करता है। यहाँ गेटवे इन-मेमोरी है; एक SQL संस्करण `withItems` के भीतर `SELECT ... FOR UPDATE` से पंक्तियाँ लॉक करेगा।

```typescript
// main.ts
import { StockItem } from "./entities/stock-item.js";
import { ReserveStockInteractor, type StockGateway } from "./use-cases/reserve-stock.js";
import { ReserveStockController, ReserveStockPresenter } from "./adapters/reserve-stock-web.js";

class InMemoryStockGateway implements StockGateway {
  private readonly items = new Map([
    ["KETTLE-01", new StockItem("KETTLE-01", 40, 0, 10)],
    ["TOASTER-02", new StockItem("TOASTER-02", 5, 0, 5)],
  ]);
  async withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T> {
    const found = new Map(skus.flatMap((s) => (this.items.has(s) ? [[s, this.items.get(s)!] as const] : [])));
    return work(found);
  }
}

const gateway = new InMemoryStockGateway();

export async function handleReserve(request: Request): Promise<Response> {
  const presenter = new ReserveStockPresenter();
  const controller = new ReserveStockController(new ReserveStockInteractor(gateway, presenter));
  const tier = request.headers.get("x-customer-tier") === "priority" ? "priority" : "standard";
  await controller.handle(await request.json(), tier);
  return Response.json(presenter.viewModel.body, { status: presenter.viewModel.status });
}

const res = await handleReserve(new Request("http://localhost/reservations", {
  method: "POST",
  body: JSON.stringify({ order_id: "ord_501", items: [{ sku: "TOASTER-02", qty: 1 }] }),
}));
console.log(res.status, await res.json()); // 409: the whole toaster stock is the safety buffer
```

रात्रिकालीन बैकऑर्डर जॉब को उसी interactor के आसपास अपना कंट्रोलर और प्रेज़ेंटर (शायद एक जो एक रिपोर्ट पंक्ति लिखता है) मिलता है। बफ़र नियम एक `StockItem` बनाकर टेस्ट होता है, बिना किसी फ़्रेमवर्क के। (एक प्रोडक्शन गेटवे को आरक्षण रोलबैक करने होंगे अगर `work` एक बहु-पंक्ति ऑर्डर के बीच में throw करे; इन-मेमोरी संस्करण संक्षिप्तता के लिए इसे छोड़ता है।)

## कब उपयोग करें

- बिज़नेस नियम पर्याप्त हैं और वर्तमान फ़्रेमवर्क, डेटाबेस, या यूज़र इंटरफ़ेस से अधिक जीएँगे।
- एक ही उपयोग मामले कई डिलीवरी तंत्रों से बुलाए जाते हैं।
- आप चाहते हैं कि कोड की संरचना प्रकट करे कि सिस्टम क्या करता है, उपयोग मामलों के आसपास संगठित।
- प्रस्तुति लॉजिक (फ़ॉर्मेटिंग, स्थिति मैपिंग, त्रुटि संदेश) अपने टेस्ट के हक़दार होने लायक जटिल है।
- टीमों को इस बारे में स्पष्ट नियम चाहिए कि क्या किसे इम्पोर्ट कर सकता है, टूलिंग से लागू करने योग्य।

## कब उपयोग न करें

- सरल CRUD सर्विस जहाँ उपयोग मामले “यह पंक्ति सेव करो” और “वह पंक्ति पढ़ो” हैं। हर एक के लिए मैपिंग के चार वृत्त ज़्यादातर बॉयलरप्लेट होंगे।
- प्रोटोटाइप और अल्पकालिक टूल।
- जब हर उपयोग मामले के लिए पूरे request model, response model, प्रेज़ेंटर और view model समूह एक छोटी टीम को डुबो देंगे। Martin स्वयं एक सस्ते विकल्प के रूप में आंशिक सीमाओं की चर्चा करते हैं।
- जब एक फ़्रेमवर्क की परिपाटियाँ आपको अधिकांश मूल्य देती हैं और टीम के उसे बदलने की संभावना कम है। फ़्रेमवर्क से लड़ने की अपनी लागत है।
- जब फ़ीचर पूरे ऊर्ध्वाधर टुकड़ों के रूप में बदलते हैं और साझा क्षैतिज वलय घर्षण जोड़ते हैं; [वर्टिकल स्लाइस आर्किटेक्चर](../वर्टिकल-स्लाइस-आर्किटेक्चर/) पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस नियम फ़्रेमवर्क, यूज़र इंटरफ़ेस, या डेटाबेस के बिना टेस्ट योग्य | हर उपयोग मामले पर कई छोटे टाइप: request, response, सीमाएँ, प्रेज़ेंटर, view model |
| फ़्रेमवर्क और डेटाबेस बदलने योग्य विवरण बन जाते हैं | वृत्तों के बीच मैपिंग दोहरावपूर्ण है और सूक्ष्म रूप से ग़लत करना आसान है |
| उपयोग मामले स्पष्ट हैं और खोजने में आसान | प्रेज़ेंटर के साथ output boundaries रिक्वेस्ट-प्रतिक्रिया कोड में अस्वाभाविक लगती हैं |
| निर्भरताओं के बारे में एक सरल, जाँचने योग्य नियम | टीमें इसे तुच्छ फ़ीचर पर अति-लागू करती हैं |
| प्रेज़ेंटर प्रस्तुति लॉजिक को टेस्ट योग्य बनाते हैं | अप्रत्यक्षता कोड रास्तों का अनुसरण लंबा बनाती है |

केंद्रीय तनाव सुरक्षा बनाम औपचारिकता है। हर सीमा एक विवरण को नीति में रिसने से रोकती है, और हर सीमा को अपने इंटरफ़ेस और डेटा संरचनाएँ चाहिए। Martin की अपनी सलाह है कि आर्किटेक्ट को आँकना चाहिए कि पूरी सीमाएँ कहाँ सार्थक हैं, और एक सीमा की लागत को उसके न होने की लागत के विरुद्ध तौलना चाहिए। अस्थिर और महँगे विवरणों (स्थायित्व, डिलीवरी, बाहरी सर्विस) के आसपास पूरी सीमाएँ खींचें और छोटे और स्थिर फ़ीचर के लिए उन्हें समेटने को तैयार रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कॉल नहीं, निर्भरताएँ नियम परिभाषित करती हैं।** interactor प्रेज़ेंटर को कॉल करता है, फिर भी उस पर निर्भर नहीं है। इम्पोर्ट जाँचें, कॉल ग्राफ़ नहीं।
- **request और response models को सादा रखें।** सीमाओं के पार entities या ORM पंक्तियाँ पास न करें; उपयोग मामले के लिए आकार दी गई डेटा संरचनाएँ पास करें।
- **एक रिटर्न वैल्यू output boundary की जगह ले सकती है।** TypeScript सर्विस में, कई टीमें interactor से response model लौटवाती हैं और कंट्रोलर को उसे एक प्रेज़ेंटर को सौंपने देती हैं। Dependency Rule फिर भी बना रहता है; आप केवल उपयोग मामले की एक से अधिक बार प्रस्तुत करने की क्षमता खोते हैं।
- **टूलिंग से लागू करें।** वृत्तों को अलग पैकेज में रखें या इम्पोर्ट-सीमा lint नियम जोड़ें, और यह तय करते समय कि साझा कोड कहाँ जाए, [स्थिर निर्भरता सिद्धांत](../स्थिर-निर्भरता-सिद्धांत/) पर विचार करें।
- **केवल वृत्त से नहीं, उपयोग मामले से व्यवस्थित करें।** हर वृत्त के भीतर, फ़ाइलों को फ़ीचर के अनुसार समूहित करें ताकि शीर्ष-स्तरीय फ़ोल्डर “reservations” और “billing” कहें, जिसे Martin एक screaming architecture कहते हैं।
- **परिवार को जानें।** [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) के पोर्ट के साथ एक अंदर और एक बाहर है। [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/) एक डोमेन मॉडल के आसपास वलयों को नाम देता है। क्लीन आर्किटेक्चर चार वृत्तों को नाम देता है और विस्तार से बताता है कि डेटा उन्हें कैसे पार करता है। साझा विचार अंदर की ओर निर्भरता नियम है, इसलिए एक का अनुसरण करने वाला कोड आमतौर पर दूसरों के क़रीब होता है।

## ज्ञात उपयोग

- Robert C. Martin ने 2012 की ब्लॉग पोस्ट “The Clean Architecture” में मॉडल प्रस्तुत किया और 2017 की इसी नाम की अपनी किताब में इसका विस्तार किया।
- Microsoft का .NET आर्किटेक्चर मार्गदर्शन eShopOnWeb संदर्भ एप्लिकेशन का उपयोग करते हुए Clean Architecture और Hexagonal और Onion से उसके संबंध का वर्णन करता है।
- Android की ऐप आर्किटेक्चर की आधिकारिक मार्गदर्शिका में उपयोग मामलों की एक डोमेन परत है, और Android और iOS के समुदाय टेम्पलेट अक्सर स्पष्ट रूप से Clean Architecture का अनुसरण करते हैं।

## संबंधित पैटर्न

- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): Martin द्वारा उद्धृत पूर्ववर्तियों में से एक; पोर्ट और एडैप्टर सीमाओं और adapter वृत्त के अनुरूप हैं।
- [ओनियन आर्किटेक्चर](../ओनियन-आर्किटेक्चर/): एक और पूर्ववर्ती, लगभग समान वलयों और समान अंदर की ओर नियम के साथ।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): पारंपरिक ढेर शैली जिसकी डेटाबेस पर नीचे की ओर निर्भरता को क्लीन आर्किटेक्चर उलटता है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): नियंत्रण के हर बाहरी प्रवाह का तंत्र।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): प्रेज़ेंटर और मूक व्यू के पीछे का पैटर्न।
- [स्थिर निर्भरता सिद्धांत](../स्थिर-निर्भरता-सिद्धांत/): कंपोनेंट-स्तरीय नियम जिसे Dependency Rule आर्किटेक्चर के लिए व्यक्त करता है।
- [वर्टिकल स्लाइस आर्किटेक्चर](../वर्टिकल-स्लाइस-आर्किटेक्चर/): एक विकल्प जो पहले फ़ीचर के अनुसार व्यवस्थित करता है और कम परतें साझा करता है।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): सीमाएँ पार करने वाले request और response models का आकार।

## संदर्भ और आगे पढ़ने के लिए

- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, “The Clean Architecture”, The Clean Code Blog, 2012। <https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html>
- Alistair Cockburn, “Hexagonal architecture”, alistair.cockburn.us, 2005। <https://alistair.cockburn.us/hexagonal-architecture/>
- Jeffrey Palermo, “The Onion Architecture: part 1”, jeffreypalermo.com, 2008। <https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Ivar Jacobson, Magnus Christerson, Patrik Jonsson और Gunnar Övergaard, *Object-Oriented Software Engineering: A Use Case Driven Approach*, Addison-Wesley, 1992। entity-control-boundary विभाजन का स्रोत जिसका श्रेय Martin देते हैं।
- Microsoft, “Common web application architectures”, .NET आर्किटेक्चर मार्गदर्शिकाएँ। <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Tom Hombergs, *Get Your Hands Dirty on Clean Architecture*, Packt, 2019।
- Wikipedia, “Dependency inversion principle”। <https://en.wikipedia.org/wiki/Dependency_inversion_principle>
