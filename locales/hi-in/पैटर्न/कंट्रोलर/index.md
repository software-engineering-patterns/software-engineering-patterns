---
title: कंट्रोलर
slug: कंट्रोलर
category: grasp
kind: pattern
summary: हर सिस्टम ऑपरेशन को यूज़र इंटरफ़ेस से एक गैर-UI ऑब्जेक्ट तक भेजें जो सिस्टम या एक यूज़ केस को दर्शाता है, और जो फिर काम करने वाले डोमेन ऑब्जेक्ट का समन्वय करता है।
aliases:
  - यूज़ केस कंट्रोलर
  - फ़साड कंट्रोलर
  - यूज़ केस हैंडलर
  - Use Case Controller
  - Facade Controller
  - Use Case Handler
tags:
  - grasp
  - responsibility-assignment
  - layering
  - use-cases
related:
  - मॉडल-व्यू-कंट्रोलर
  - फ़्रंट-कंट्रोलर
  - एप्लिकेशन-कंट्रोलर
  - सर्विस-लेयर
  - फ़साड
  - हाई-कोहेज़न
  - प्योर-फ़ैब्रिकेशन
  - इन्फ़ॉर्मेशन-एक्सपर्ट
---
# कंट्रोलर

## सारांश

GRASP (General Responsibility Assignment Software Patterns) कंट्रोलर एक प्रश्न का उत्तर देता है: यूज़र इंटरफ़ेस परत से परे, कौन-सा ऑब्जेक्ट “ऑर्डर दो” या “आइटम लौटाओ” जैसे एक सिस्टम ऑपरेशन को सबसे पहले पाता और समन्वित करता है? Larman का उत्तर एक ऐसा ऑब्जेक्ट है जो या तो पूरे सिस्टम (एक फ़साड कंट्रोलर) या एक यूज़ केस (एक यूज़ केस कंट्रोलर) को दर्शाता है। यह रिक्वेस्ट पाता है, असली काम डोमेन ऑब्जेक्ट को डेलिगेट करता है, और बिज़नेस लॉजिक को स्क्रीन, रूट और मैसेज लिसनर से बाहर रखता है।

## अन्य नाम

यूज़ केस कंट्रोलर (Use Case Controller), फ़साड कंट्रोलर (Facade Controller), यूज़ केस हैंडलर (Use Case Handler)। आधुनिक कोड में यही भूमिका एप्लिकेशन सर्विस, कमांड हैंडलर, या इंटरैक्टर कहलाती है। नाम [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/) के कंट्रोलर से टकराता है, जो एक अलग चीज़ है; नीचे के अंतर देखें।

## उद्देश्य

सिस्टम ऑपरेशन को एक समर्पित, गैर-UI प्राप्तकर्ता देकर यूज़र इंटरफ़ेस (या किसी भी दूसरे डिलीवरी तंत्र) को एप्लिकेशन लॉजिक से अलग करना। वह प्राप्तकर्ता डोमेन का समन्वय करता है, इसलिए एक ही ऑपरेशन को एक वेब पेज, एक मोबाइल ऐप, एक कमांड-लाइन टूल, एक क्यू उपभोक्ता, या एक टेस्ट चला सकता है।

## समस्या

एक खेल-सामान रिटेलर ग्राहक वापसी प्रोसेस करता है। पहला कार्यान्वयन एक वेब रूट में रहता था:

```typescript
app.post("/returns/:orderId", async (req, res) => {
  const order = await db.orders.find(req.params.orderId);
  if (!order) return res.status(404).send();
  const daysSince = (Date.now() - order.deliveredAt.getTime()) / 86_400_000;
  if (daysSince > 30) return res.status(422).json({ error: "Return window closed" });
  // ... compute refund, restock items, call the payment provider, send an email
});
```

फिर इन-स्टोर पॉइंट-ऑफ़-सेल टर्मिनल को वापसी चाहिए थी। उसके डेवलपर ने लॉजिक कॉपी किया, डिलीवरी के बजाय ख़रीद की तारीख़ से गणना की गई 30-दिन की अवधि के साथ। फिर ग्राहक सपोर्ट ने एक स्प्रेडशीट से वापसी प्रोसेस करने के लिए एक बल्क टूल माँगा, और एक तीसरी कॉपी दिखी। एक नियम बदलाव (“इलेक्ट्रॉनिक्स की 14-दिन की अवधि है”) का अब मतलब है तीन कोडबेस में तीन संपादन जो बिल्कुल एक जैसे नहीं दिखते, और उनमें से किसी को भी एक HTTP सर्वर या एक टर्मिनल एमुलेटर शुरू किए बिना टेस्ट नहीं किया जा सकता।

गहरी समस्या यह है कि सिस्टम ऑपरेशन “एक वापसी प्रोसेस करो” का कोई घर नहीं है। वह उस यूज़र इंटरफ़ेस में फैला है जिसे संयोग से उसकी ज़रूरत पड़ी।

## संदर्भ और प्रभावी कारक

- **सिस्टम ऑपरेशन एक एप्लिकेशन का असली इंटरफ़ेस हैं।** यूज़ केस और उनके चरण (एक वापसी शुरू करो, एक आइटम जोड़ो, वापसी पूरी करो) स्थिर हैं; उन्हें ट्रिगर करने वाली स्क्रीन अक्सर बदलती हैं।
- **कई डिलीवरी तंत्र एक ही ऑपरेशन ट्रिगर करते हैं।** वेब, मोबाइल, कियोस्क, बैच जॉब और मैसेज उपभोक्ता सभी को एक समान व्यवहार चाहिए।
- **यूज़र इंटरफ़ेस कोड टेस्ट करने में कठिन और अल्पजीवी है।** इवेंट हैंडलर या रूट में दबा लॉजिक सत्यापित करने में महँगा है और हर रीडिज़ाइन के साथ फिर से लिखा जाता है।
- **किसी को समन्वय करना पड़ता है।** एक वापसी ऑर्डर, इन्वेंटरी, भुगतान और सूचनाओं को छूती है। डोमेन ऑब्जेक्ट को एक-दूसरे के इन्फ्रास्ट्रक्चर के बारे में नहीं जानना चाहिए, इसलिए एक समन्वयक चाहिए।
- **समन्वयक लॉजिक आकर्षित करते हैं।** जो ऑब्जेक्ट हर रिक्वेस्ट देखता है वह “बस एक और नियम” जोड़ने की सबसे आसान जगह है, और वह एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) में फूल सकता है।

## समाधान

एक सिस्टम ऑपरेशन पाने की ज़िम्मेदारी एप्लिकेशन परत में एक ऐसे ऑब्जेक्ट को सौंपें जो निम्न में से एक को दर्शाता है:

- **समग्र सिस्टम, एक रूट ऑब्जेक्ट, एक डिवाइस, या एक प्रमुख सबसिस्टम** (एक फ़साड कंट्रोलर)। उदाहरण: `StoreSystem`, `PosTerminal`। कम ऑपरेशन होने पर अच्छा।
- **एक यूज़ केस परिदृश्य** जिसमें ऑपरेशन होता है (एक यूज़ केस या सेशन कंट्रोलर), आमतौर पर `<UseCase>Handler` या `<UseCase>Session` नाम वाला। कई ऑपरेशन होने पर अच्छा, क्योंकि यह हर कंट्रोलर को सुसंगत रखता है।

कंट्रोलर का काम संकीर्ण है:

- **पाना**: सिस्टम इवेंट को सादे डेटा के रूप में, बिना HTTP, विजेट या फ़्रेमवर्क टाइप के।
- **लोड करना**: शामिल डोमेन ऑब्जेक्ट, आमतौर पर रिपॉज़िटरी के ज़रिए।
- **डेलिगेट करना**: निर्णय और गणनाएँ उन डोमेन ऑब्जेक्ट को, [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) का पालन करते हुए।
- **समन्वय करना**: साइड इफ़ेक्ट, जैसे सेव करना, इवेंट प्रकाशित करना और गेटवे कॉल करना, और अगर एक बहु-चरण यूज़ केस हो तो उसकी स्टेट ट्रैक करना।
- **लौटाना**: एक परिणाम जिसे यूज़र इंटरफ़ेस रेंडर कर सके।

प्रतिभागी हैं यूज़र इंटरफ़ेस (कोई भी एडैप्टर), कंट्रोलर, डोमेन ऑब्जेक्ट, और रिपॉज़िटरी और गेटवे जैसे इन्फ्रास्ट्रक्चर पोर्ट। कंट्रोलर एक [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/) है: यह किसी बिज़नेस अवधारणा को मॉडल नहीं करता, यह यूज़र इंटरफ़ेस को पतला और डोमेन को साफ़ रखने के लिए मौजूद है।

## संरचना

```mermaid
sequenceDiagram
    participant UI as Web route / POS terminal / CLI
    participant C as ProcessReturnHandler
    participant O as Order
    participant I as Inventory
    participant P as PaymentGateway
    UI->>C: completeReturn(orderId, items)
    C->>O: createReturn(items, today)
    O-->>C: ReturnAuthorization
    C->>I: restock(items)
    C->>P: refund(paymentId, amount)
    C-->>UI: ReturnReceipt
```

हर डिलीवरी तंत्र अपने इनपुट को कंट्रोलर पर एक कॉल में अनुवादित करता है। कंट्रोलर `Order` (वापसी पात्रता और रिफ़ंड राशियों का विशेषज्ञ) से वापसी को अधिकृत करने को कहता है, फिर इन्वेंटरी और भुगतान का समन्वय करता है। यूज़र इंटरफ़ेस कभी डोमेन ऑब्जेक्ट या गेटवे से सीधे बात नहीं करता।

## उदाहरण

डोमेन ऑब्जेक्ट नियमों का मालिक है। अवधि, हर श्रेणी के अपवाद, और रिफ़ंड राशि सभी ऐसी चीज़ें हैं जिनके बारे में ऑर्डर जानता है।

```typescript
type Category = "apparel" | "footwear" | "electronics";

interface OrderLine { sku: string; category: Category; quantity: number; unitPriceCents: number }
interface ReturnItem { sku: string; quantity: number }
interface ReturnAuthorization { orderId: string; items: ReturnItem[]; refundCents: number }

class Order {
  constructor(
    readonly id: string,
    readonly paymentId: string,
    private readonly deliveredAt: Date,
    private readonly lines: readonly OrderLine[],
  ) {}

  createReturn(items: ReturnItem[], today: Date): ReturnAuthorization {
    let refundCents = 0;
    for (const item of items) {
      const line = this.lines.find((l) => l.sku === item.sku);
      if (!line || item.quantity > line.quantity) throw new Error(`cannot return ${item.quantity} x ${item.sku}`);
      const windowDays = line.category === "electronics" ? 14 : 30;
      const daysSince = (today.getTime() - this.deliveredAt.getTime()) / 86_400_000;
      if (daysSince > windowDays) throw new Error(`return window closed for ${item.sku}`);
      refundCents += line.unitPriceCents * item.quantity;
    }
    return { orderId: this.id, items, refundCents };
  }
}
```

कंट्रोलर एक यूज़ केस हैंडलर है। इसका इनपुट और आउटपुट सादा डेटा है, और इसके सहयोगी इंटरफ़ेस हैं:

```typescript
interface OrderRepository { find(id: string): Promise<Order | undefined> }
interface Inventory { restock(items: ReturnItem[]): Promise<void> }
interface PaymentGateway { refund(paymentId: string, amountCents: number, idempotencyKey: string): Promise<string> }
interface Clock { now(): Date }

interface CompleteReturn { orderId: string; items: ReturnItem[]; requestId: string }
interface ReturnReceipt { orderId: string; refundCents: number; refundReference: string }

class ProcessReturnHandler {
  constructor(
    private readonly orders: OrderRepository,
    private readonly inventory: Inventory,
    private readonly payments: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async completeReturn(cmd: CompleteReturn): Promise<ReturnReceipt> {
    const order = await this.orders.find(cmd.orderId);
    if (!order) throw new NotFoundError(`order ${cmd.orderId}`);

    const auth = order.createReturn(cmd.items, this.clock.now());
    await this.inventory.restock(auth.items);
    const refundReference = await this.payments.refund(order.paymentId, auth.refundCents, cmd.requestId);

    return { orderId: auth.orderId, refundCents: auth.refundCents, refundReference };
  }
}

class NotFoundError extends Error {}
```

हर यूज़र इंटरफ़ेस एक पतला एडैप्टर बन जाता है। यह रहा स्टैंडर्ड Fetch API `Request` और `Response` टाइप के विरुद्ध लिखा एक वेब हैंडलर, और सपोर्ट स्टाफ़ के लिए एक कमांड-लाइन प्रवेश बिंदु:

```typescript
// Web adapter
async function handleReturnRequest(req: Request, handler: ProcessReturnHandler): Promise<Response> {
  const body = (await req.json()) as { orderId: string; items: ReturnItem[] };
  try {
    const receipt = await handler.completeReturn({ ...body, requestId: req.headers.get("idempotency-key") ?? crypto.randomUUID() });
    return Response.json(receipt, { status: 201 });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    return Response.json({ error: (err as Error).message }, { status: 422 });
  }
}

// CLI adapter for bulk returns, e.g. from a CSV export
async function processReturnsFromRows(rows: { orderId: string; sku: string; qty: number }[], handler: ProcessReturnHandler) {
  for (const row of rows) {
    const receipt = await handler.completeReturn({
      orderId: row.orderId,
      items: [{ sku: row.sku, quantity: row.qty }],
      requestId: `bulk-${row.orderId}-${row.sku}`,
    });
    console.log(`${receipt.orderId}: refunded ${(receipt.refundCents / 100).toFixed(2)}`);
  }
}
```

14-दिन का इलेक्ट्रॉनिक्स नियम अब ठीक एक जगह रहता है, `Order.createReturn`। कंट्रोलर को किसी वेब सर्वर के बिना, रिपॉज़िटरी, इन्वेंटरी, भुगतान और घड़ी के लिए इन-मेमोरी नकली ऑब्जेक्ट के साथ टेस्ट किया जा सकता है।

एक असली सिस्टम रीस्टॉक और रिफ़ंड चरणों को साथ में विश्वसनीय बनाएगा (उदाहरण के लिए एक आउटबॉक्स या एक सागा के साथ), लेकिन वह इस बात से अलग चिंता है कि ऑपरेशन कहाँ पाया जाता है।

## कब उपयोग करें

- एक ही सिस्टम ऑपरेशन एक से अधिक डिलीवरी तंत्र से ट्रिगर होता है, या होगा।
- बिज़नेस लॉजिक रूट हैंडलर, बटन क्लिक हैंडलर, या मैसेज लिसनर में रेंग रहा है।
- एक यूज़ केस कई चरणों या सेशन में फैला है (शुरू करो, आइटम जोड़ो, पूरा करो) और उसे उस बातचीत स्टेट को रखने के लिए कहीं जगह चाहिए।
- आप यूज़ केस को एक यूज़र इंटरफ़ेस, वेब फ़्रेमवर्क, या मैसेज ब्रोकर के बिना टेस्ट करना चाहते हैं।
- आप एक एप्लिकेशन परत की सीमा खींच रहे हैं, जैसे एक [सर्विस लेयर](../सर्विस-लेयर/) या एक [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) में।

## कब उपयोग न करें

- एप्लिकेशन लगभग बिना नियमों वाले एक डेटाबेस पर एक पतली बनाओ, पढ़ो, अपडेट करो और हटाओ परत है। सत्यापित करने और सेव करने वाला एक रूट पर्याप्त है; एक अतिरिक्त कंट्रोलर औपचारिकता जोड़ता है।
- आप एक बड़े सिस्टम के लिए एक अकेला फ़साड कंट्रोलर बना रहे होंगे। दर्जनों ऑपरेशन के साथ वह फूला हुआ और असंगत हो जाता है। इसके बजाय यूज़ केस के अनुसार बाँटें।
- कंट्रोलर हर कॉल को बिना बदले केवल एक डोमेन ऑब्जेक्ट को आगे भेजेगा। अगर समन्वय करने को कुछ नहीं है, तो एडैप्टर को डोमेन या एक मौजूदा सर्विस को सीधे कॉल करने दें।
- आप बिज़नेस नियमों को कंट्रोलर में रखने के लिए ललचा रहे हैं क्योंकि उसके पास पहले से सभी ऑब्जेक्ट हाथ में हैं। वह एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) की ओर ले जाता है; नियमों को विशेषज्ञों तक धकेलें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| यूज़र इंटरफ़ेस पतले, बदलने योग्य एडैप्टर बन जाते हैं | हर यूज़ केस के लिए नाम देने और बनाए रखने को एक और परत और क्लास |
| हर सिस्टम ऑपरेशन का एक स्पष्ट प्रवेश बिंदु है | कंट्रोलर सारा लॉजिक रखने वाले गॉड ऑब्जेक्ट में फूल सकते हैं |
| यूज़ केस एक यूज़र इंटरफ़ेस या फ़्रेमवर्क के बिना टेस्ट योग्य हैं | नाम “कंट्रोलर” उन पाठकों को भ्रमित करता है जो MVC या वेब फ़्रेमवर्क जानते हैं |
| ट्रांज़ैक्शन, प्राधिकरण और बातचीत स्टेट के लिए एक स्वाभाविक जगह | ऑपरेशन तुच्छ होने पर अप्रत्यक्षता जोड़ता है |
| सुसंगत व्यवहार के साथ कई डिलीवरी चैनल सपोर्ट करता है | बहुत बारीक कंट्रोलर एक वर्कफ़्लो को कई छोटी क्लासों में बिखेर देते हैं |

केंद्रीय तनाव एक साफ़ सीमा और एक एनीमिक, फूले हुए मध्य के बीच है। कंट्रोलर को यूज़ केस के इतना क़रीब होना चाहिए कि वह उसका समन्वय कर सके, लेकिन नियमों से इतना दूर कि वह वह जगह न बन जाए जहाँ वे रहते हैं। एक अच्छा कंट्रोलर एक छोटी विधि की तरह पढ़ा जाता है: लोड करो, डोमेन से पूछो, सेव करो, सूचित करो। अगर उसमें बिज़नेस नीति के बारे में शर्तें हैं, तो वे डोमेन ऑब्जेक्ट में होनी चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कंट्रोलर बनाम MVC कंट्रोलर।** GRASP कंट्रोलर एप्लिकेशन परत में है और व्यू के बारे में कुछ नहीं जानता। एक MVC कंट्रोलर (या एक वेब फ़्रेमवर्क की कंट्रोलर क्लास) यूज़र इंटरफ़ेस परत का हिस्सा है: वह इनपुट संभालता है, एक व्यू चुनता है, और उसे एक GRASP-शैली कंट्रोलर या सर्विस को डेलिगेट करना चाहिए। कई कोडबेस दोनों को मिला देते हैं, और इसी तरह रूट बिज़नेस नियमों से भर जाते हैं।
- **कंट्रोलर बनाम [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) और [पेज कंट्रोलर](../पेज-कंट्रोलर/)।** वे HTTP रिक्वेस्ट भेजने के लिए वेब प्रस्तुति पैटर्न हैं। एक फ़्रंट कंट्रोलर `POST /returns` को एक एडैप्टर तक भेज सकता है, जो फिर GRASP कंट्रोलर को कॉल करता है।
- **कंट्रोलर बनाम [एप्लिकेशन कंट्रोलर](../एप्लिकेशन-कंट्रोलर/)।** Fowler का Application Controller स्क्रीन प्रवाह और नेविगेशन तय करता है। GRASP कंट्रोलर स्क्रीन के बारे में कुछ तय नहीं करता।
- **कंट्रोलर बनाम [फ़साड](../फ़साड/)।** एक फ़साड कंट्रोलर डोमेन पर एक Facade है। यूज़ केस प्रकार एक कमांड हैंडलर के अधिक क़रीब है।
- **सिस्टम बढ़ने पर यूज़ केस कंट्रोलर को प्राथमिकता दें।** हर यूज़ केस के लिए एक हैंडलर हर क्लास को सुसंगत रखता है, देखें [हाई कोहेज़न](../हाई-कोहेज़न/), और कमांड ऑब्जेक्ट से अच्छी तरह मैप होता है।
- **ट्रांसपोर्ट टाइप बाहर रखें।** कंट्रोलर सिग्नेचर में कोई `Request`, `Response`, विजेट इवेंट या फ़्रेमवर्क डेकोरेटर नहीं। सादा डेटा स्वीकार करें और लौटाएँ।
- **क्रॉस-कटिंग चिंताओं को अंदर नहीं, चारों ओर रखें।** प्राधिकरण जाँच, ट्रांज़ैक्शन और लॉगिंग कंट्रोलर को डेकोरेटर या मिडलवेयर के रूप में लपेट सकते हैं।

## ज्ञात उपयोग

- डोमेन-ड्रिवन डिज़ाइन में एप्लिकेशन सर्विस और Robert C. Martin के Clean Architecture के “इंटरैक्टर” ठीक यही भूमिका निभाते हैं।
- .NET में MediatR जैसी कमांड हैंडलर लाइब्रेरी हर रिक्वेस्ट टाइप को एक समर्पित हैंडलर क्लास, एक यूज़ केस कंट्रोलर, तक भेजती हैं।
- Jacobson की Object-Oriented Software Engineering विधि सीमा और एंटिटी ऑब्जेक्ट के साथ नियंत्रण ऑब्जेक्ट का उपयोग करती है, जो GRASP कंट्रोलर का प्रत्यक्ष पूर्वज है।
- Larman का पॉइंट-ऑफ़-सेल केस स्टडी `enterItem` और `endSale` जैसे ऑपरेशन पाने के लिए एक `Register` फ़साड कंट्रोलर का उपयोग करता है।

## संबंधित पैटर्न

- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): एक यूज़र इंटरफ़ेस पैटर्न जिसका कंट्रोलर इनपुट संभालता है; उसे एक GRASP कंट्रोलर को बदलने के बजाय उसे डेलिगेट करना चाहिए।
- [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/): रिक्वेस्ट भेजने वाला एक अकेला वेब प्रवेश बिंदु, एक GRASP कंट्रोलर के ऊपर प्रस्तुति परत में।
- [पेज कंट्रोलर](../पेज-कंट्रोलर/): हर पेज या क्रिया के लिए एक वेब हैंडलर, यह भी प्रस्तुति परत में।
- [एप्लिकेशन कंट्रोलर](../एप्लिकेशन-कंट्रोलर/): स्क्रीन नेविगेशन और प्रवाह प्रबंधित करता है, यूज़ केस समन्वय से अलग ज़िम्मेदारी।
- [सर्विस लेयर](../सर्विस-लेयर/): ऐसे ऑपरेशन से बनी एक एप्लिकेशन सीमा जो नाम को छोड़कर अक्सर GRASP कंट्रोलर ही हैं।
- [फ़साड](../फ़साड/): फ़साड कंट्रोलर के पीछे का संरचनात्मक पैटर्न।
- [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/): एक कंट्रोलर एक गढ़ी गई क्लास है, संसक्ति ऊँची और कपलिंग कम रखने के लिए ईजाद की गई।
- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): वह सिद्धांत जो एक कंट्रोलर को बताता है कि कहाँ डेलिगेट करना है।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। GRASP Controller का स्रोत, फ़साड और यूज़ केस रूपों और फूले हुए कंट्रोलर की चेतावनी सहित।
- Ivar Jacobson, Magnus Christerson, Patrik Jonsson और Gunnar Overgaard, *Object-Oriented Software Engineering: A Use Case Driven Approach*, Addison-Wesley, 1992। सीमा, नियंत्रण और एंटिटी ऑब्जेक्ट।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Service Layer, Front Controller, Page Controller और Application Controller। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Service Layer”, Catalog of Patterns of Enterprise Application Architecture में। <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Alistair Cockburn, “Hexagonal Architecture”, 2005। <https://alistair.cockburn.us/hexagonal-architecture/>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। एप्लिकेशन सर्विस बनाम डोमेन सर्विस।
- Wikipedia, “Entity-control-boundary”। <https://en.wikipedia.org/wiki/Entity-control-boundary>
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
