---
title: ट्रांज़ैक्शन स्क्रिप्ट
slug: ट्रांज़ैक्शन-स्क्रिप्ट
category: enterprise-application
kind: pattern
summary: बिज़नेस लॉजिक को हर उपयोगकर्ता रिक्वेस्ट के लिए एक प्रक्रिया के रूप में व्यवस्थित करें, जहाँ हर प्रक्रिया डेटा पढ़ती है, नियम लागू करती है, और एक अकेले ट्रांज़ैक्शन के अंदर परिणाम लिखती है।
aliases:
  - ट्रांज़ैक्शन स्क्रिप्ट
  - स्क्रिप्ट
  - प्रक्रियात्मक बिज़नेस लॉजिक
  - Script
  - Procedural business logic
tags:
  - poeaa
  - domain-logic
  - procedural
  - persistence
related:
  - डोमेन-मॉडल
  - टेबल-मॉड्यूल
  - सर्विस-लेयर
  - टेबल-डेटा-गेटवे
  - रो-डेटा-गेटवे
  - एनीमिक-डोमेन-मॉडल
  - डुप्लिकेट-कोड
  - यूनिट-ऑफ़-वर्क
---
# ट्रांज़ैक्शन स्क्रिप्ट

## सारांश

एक transaction script एक अकेली प्रक्रिया है जो एक रिक्वेस्ट को शुरू से अंत तक संभालती है: यह इनपुट सत्यापित करती है, डेटाबेस से जो चाहिए पढ़ती है, बिज़नेस नियम लागू करती है, और परिणाम लिखती है, आमतौर पर एक [database transaction](https://en.wikipedia.org/wiki/Database_transaction) के अंदर। एप्लिकेशन ऐसी स्क्रिप्ट का एक संग्रह है, उपयोगकर्ता द्वारा की जा सकने वाली हर क्रिया के लिए एक। यह डोमेन लॉजिक व्यवस्थित करने का सबसे सरल तरीका है, और आश्चर्यजनक संख्या में सिस्टम के लिए यह सही तरीका भी है।

## अन्य नाम

स्क्रिप्ट, या बस प्रक्रियात्मक बिज़नेस लॉजिक। Martin Fowler ने *Patterns of Enterprise Application Architecture* (PoEAA) में इसे डोमेन लॉजिक व्यवस्थित करने के तीन तरीकों में पहले के रूप में नाम दिया, [डोमेन मॉडल](../डोमेन-मॉडल/) और [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) के साथ।

## उद्देश्य

हर बिज़नेस ऑपरेशन को एक पठनीय जगह पर रखें, चरणों के एक सीधे क्रम के रूप में लिखा, ताकि कोई भी सहयोगी ऑब्जेक्ट के जाल में व्यवहार का पीछा किए बिना समझ सके कि जब उपयोगकर्ता “Place order” क्लिक करता है तो क्या होता है।

## समस्या

आप एक छोटे ऑनलाइन स्टोर के लिए बैक ऑफ़िस बना रहे हैं। बिज़नेस को मुट्ठी भर ऑपरेशन चाहिए: एक ऑर्डर देना, एक ऑर्डर रद्द करना, एक रिफ़ंड जारी करना, एक डिलीवरी के बाद स्टॉक समायोजित करना, और एक रात्रि रिपोर्ट चलाना। हर ऑपरेशन कुछ सत्यापन जाँचें, कुछ क्वेरी, एक या दो गणनाएँ, और कुछ inserts या updates है।

आप `Order`, `OrderLine`, `Product`, `StockLevel`, और `Customer` क्लास के साथ एक समृद्ध ऑब्जेक्ट मॉडल डिज़ाइन कर सकते हैं, उन्हें एक object-relational mapper से टेबल से मैप कर सकते हैं, और नियमों को उन क्लास की मेथड में फैला सकते हैं। लेकिन नियम पतले हैं। एक ऑर्डर देने का मतलब है “स्टॉक जाँचो, मान्य हो तो डिस्काउंट कोड लागू करो, ऑर्डर और उसकी पंक्तियाँ डालो, स्टॉक घटाओ”। ऑब्जेक्ट पर रखने के लिए बहुत कम साझा व्यवहार है, और मैपिंग परत बनाने और सीखने में उस लॉजिक से अधिक लागत लेगी जिसे वह सपोर्ट करती है।

आपको जो चाहिए वह हर ऑपरेशन को इस तरह लिखने का एक तरीका है कि वह स्पष्ट रूप से सही हो, परमाणु रूप से चले, और अगले डेवलपर द्वारा ऊपर से नीचे पढ़ा जा सके।

## संदर्भ और प्रभावी कारक

- **लॉजिक ज़्यादातर क्रम निर्धारण है।** हर ऑपरेशन चरणों की एक विधि है, कुछ ऐसे नियमों के साथ जो एक-दूसरे से परस्पर क्रिया करते हैं।
- **परमाणुता मायने रखती है।** स्टॉक और ऑर्डर एक साथ बदलने चाहिए या बिल्कुल नहीं, इसलिए हर ऑपरेशन स्वाभाविक रूप से एक ट्रांज़ैक्शन पर मैप होता है।
- **शुरुआत में पठनीयता एब्स्ट्रैक्शन को मात देती है।** एक स्क्रीन में पढ़ी जा सकने वाली प्रक्रिया की समीक्षा और डीबगिंग दस क्लास में बँटे व्यवहार से आसान है।
- **दोहराव धीरे-धीरे आता है।** कई ऑपरेशन को एक ही नियम चाहिए (क्या यह डिस्काउंट कोड मान्य है?), और सबसे सस्ता रास्ता उसे कॉपी करना है।
- **जटिलता बढ़ती है।** आज का सरल नियम समूह अगले साल विशेष मामलों की उलझन बन जाता है, और प्रक्रियाएँ उस वृद्धि के साथ सुंदर ढंग से स्केल नहीं होतीं।
- **टीम परिचितता।** SQL के विरुद्ध प्रक्रियात्मक कोड एक ऐसी चीज़ है जिसके साथ लगभग हर डेवलपर पहले दिन से काम कर सकता है।

## समाधान

हर बिज़नेस ट्रांज़ैक्शन के लिए एक प्रक्रिया (एक फ़ंक्शन, या एक स्टेटलेस क्लास पर एक मेथड) लिखें। प्रक्रिया रिक्वेस्ट का इनपुट लेती है, एक ट्रांज़ैक्शन खोलती है, हर चरण क्रम से करती है, और commit करती है। साझा चरण सामान्य हेल्पर फ़ंक्शन बन जाते हैं। डेटा एक्सेस या तो SQL के रूप में इनलाइन लिखा जाता है या एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) या एक [रो डेटा गेटवे](../रो-डेटा-गेटवे/) जैसे पतले गेटवे को सौंपा जाता है।

प्रतिभागी ये हैं:

- **Transaction script**: एक ऑपरेशन के लिए प्रक्रिया, जैसे `placeOrder` या `cancelOrder`। स्क्रिप्ट अलग फ़ंक्शन के रूप में रह सकती हैं, या विषय क्षेत्र के अनुसार कई मेथड वाली एक क्लास में समूहित की जा सकती हैं।
- **हेल्पर**: उन नियमों के लिए छोटे फ़ंक्शन जिनकी एक से अधिक स्क्रिप्ट को ज़रूरत है, जैसे एक डिस्काउंट गणित करना।
- **डेटा एक्सेस**: SQL या एक गेटवे जो सादे रिकॉर्ड लौटाता है। स्क्रिप्ट डेटा की मालिक नहीं; यह पंक्तियाँ पढ़ती है, तय करती है, और पंक्तियाँ लिखती है।
- **कॉलर**: एक कंट्रोलर, संदेश हैंडलर, या कमांड-लाइन टूल जो बाहरी इनपुट को एक स्क्रिप्ट कॉल में बदलता है।

Fowler स्क्रिप्ट को पैकेज करने के दो तरीकों का वर्णन करते हैं: हर स्क्रिप्ट के लिए एक क्लास ([कमांड](../कमांड/) पैटर्न के क़रीब, सुविधाजनक जब स्क्रिप्ट को क्यू या लॉग करना हो) या विषय के अनुसार समूहित एक क्लास की मेथड के रूप में कई स्क्रिप्ट। दोनों ठीक हैं। जो मायने रखता है वह यह है कि संगठन की इकाई ऑपरेशन है, अवधारणा नहीं।

## संरचना

```mermaid
flowchart LR
    C[Controller or handler] --> S1[placeOrder script]
    C --> S2[cancelOrder script]
    C --> S3[recordDelivery script]
    S1 --> H[discount helper]
    S2 --> H
    S1 --> G[(Gateways or SQL)]
    S2 --> G
    S3 --> G
    G --> DB[(Database)]
```

हर कंट्रोलर क्रिया ठीक एक स्क्रिप्ट को कॉल करती है। स्क्रिप्ट ट्रांज़ैक्शन सीमा की मालिक है और साझा नियमों के लिए हेल्पर और डेटा के लिए गेटवे (या कच्चा SQL) कॉल करती है। कॉल के बीच कुछ भी बना नहीं रहता: डेटाबेस एकमात्र स्टेट है। जब आप `placeOrder` बॉक्स पढ़ते हैं, तो आप एक ऑर्डर देने की पूरी कहानी पढ़ रहे हैं।

## उदाहरण

नीचे की स्क्रिप्ट एक न्यूनतम डेटाबेस क्लाइंट इंटरफ़ेस का उपयोग करती हैं ताकि उदाहरण फ़्रेमवर्क-मुक्त रहे। व्यवहार में यह `pg`, `mysql2`, Knex, या Kysely होगा।

```typescript
// Minimal database client, as provided by any SQL driver wrapper.
interface Tx {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export interface PlaceOrderInput {
  customerId: string;
  lines: { sku: string; quantity: number }[];
  discountCode?: string;
}

interface ProductRow { sku: string; price_cents: number; stock: number }
interface DiscountRow { code: string; percent_off: number; expires_at: Date; min_subtotal_cents: number }

// Shared helper: used by placeOrder and by the quote endpoint.
async function discountFor(tx: Tx, code: string | undefined, subtotalCents: number): Promise<number> {
  if (!code) return 0;
  const [discount] = await tx.query<DiscountRow>(
    "SELECT code, percent_off, expires_at, min_subtotal_cents FROM discount_codes WHERE code = $1",
    [code],
  );
  if (!discount || discount.expires_at < new Date()) throw new BusinessRuleError("Discount code is not valid");
  if (subtotalCents < discount.min_subtotal_cents) throw new BusinessRuleError("Order is below the discount minimum");
  return Math.round((subtotalCents * discount.percent_off) / 100);
}

export async function placeOrder(db: Database, input: PlaceOrderInput): Promise<{ orderId: string; totalCents: number }> {
  if (input.lines.length === 0) throw new BusinessRuleError("An order needs at least one line");

  return db.transaction(async (tx) => {
    // 1. Load and lock the products so concurrent orders cannot oversell.
    const skus = input.lines.map((l) => l.sku);
    const products = await tx.query<ProductRow>(
      "SELECT sku, price_cents, stock FROM products WHERE sku = ANY($1) FOR UPDATE",
      [skus],
    );
    const bySku = new Map(products.map((p) => [p.sku, p]));

    // 2. Check stock and price each line.
    let subtotalCents = 0;
    for (const line of input.lines) {
      const product = bySku.get(line.sku);
      if (!product) throw new BusinessRuleError(`Unknown product ${line.sku}`);
      if (line.quantity <= 0) throw new BusinessRuleError(`Invalid quantity for ${line.sku}`);
      if (product.stock < line.quantity) throw new BusinessRuleError(`Only ${product.stock} of ${line.sku} left`);
      subtotalCents += product.price_cents * line.quantity;
    }

    // 3. Apply discount and compute the total.
    const discountCents = await discountFor(tx, input.discountCode, subtotalCents);
    const totalCents = subtotalCents - discountCents;

    // 4. Write the order, its lines, and the stock changes.
    const orderId = crypto.randomUUID();
    await tx.execute(
      "INSERT INTO orders (id, customer_id, subtotal_cents, discount_cents, total_cents, status) VALUES ($1, $2, $3, $4, $5, 'placed')",
      [orderId, input.customerId, subtotalCents, discountCents, totalCents],
    );
    for (const line of input.lines) {
      const product = bySku.get(line.sku)!;
      await tx.execute(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [orderId, line.sku, line.quantity, product.price_cents],
      );
      await tx.execute("UPDATE products SET stock = stock - $1 WHERE sku = $2", [line.quantity, line.sku]);
    }

    return { orderId, totalCents };
  });
}

export async function cancelOrder(db: Database, orderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [order] = await tx.query<{ status: string }>("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [orderId]);
    if (!order) throw new BusinessRuleError("Order not found");
    if (order.status !== "placed") throw new BusinessRuleError(`Cannot cancel an order that is ${order.status}`);

    const lines = await tx.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    for (const line of lines) {
      await tx.execute("UPDATE products SET stock = stock + $1 WHERE sku = $2", [line.quantity, line.sku]);
    }
    await tx.execute("UPDATE orders SET status = 'canceled', canceled_at = now() WHERE id = $1", [orderId]);
  });
}
```

और कॉलर, एक पतला HTTP हैंडलर जो त्रुटियों को स्थिति कोड से मैप करता है:

```typescript
declare const db: Database;

export async function handlePlaceOrder(request: Request): Promise<Response> {
  const input = (await request.json()) as PlaceOrderInput;
  try {
    const result = await placeOrder(db, input);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof BusinessRuleError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}
```

`placeOrder` एक बार पढ़ें और आप वह सब कुछ जानते हैं जो एक ऑर्डर दिए जाने पर होता है, क्रम में। `FOR UPDATE` लॉक, ट्रांज़ैक्शन, और स्टॉक अपडेट सभी दिखते हैं। वह दृश्यता पैटर्न का मुख्य आकर्षण है। यह भी देखें कि यह कहाँ चोट पहुँचाएगा: जब एक दूसरे प्रकार का डिस्काउंट आता है (दो ख़रीदो, एक मुफ़्त पाओ), तो `discountFor` में एक शाखा बढ़ती है, और जब quote एंडपॉइंट और चेकआउट rounding पर असहमत होते हैं, तो आपको कठिन तरीके से पता चलेगा कि एक ही नियम दो स्क्रिप्ट में कॉपी किया गया था।

## कब उपयोग करें

- बिज़नेस नियम सरल हैं: सत्यापन, लुकअप, अंकगणित, और कुछ सशर्त शाखाएँ।
- हर ऑपरेशन ज़्यादातर स्वतंत्र है, उनके बीच थोड़ा साझा व्यवहार है।
- आप एक छोटा एप्लिकेशन, एक आंतरिक टूल, एक प्रोटोटाइप, या एक बैच जॉब बना रहे हैं जहाँ डिलीवरी की गति दीर्घकालिक लचीलेपन से अधिक मायने रखती है।
- टीम SQL और प्रक्रियात्मक कोड में सहज है, और एक object-relational मैपिंग परत मूल्य से अधिक घर्षण जोड़ेगी।
- प्रदर्शन-संवेदनशील ऑपरेशन को चलने वाले SQL पर सटीक नियंत्रण चाहिए।
- आप एक ऐसे सिस्टम में कुछ ऑपरेशन जोड़ रहे हैं जिसका डेटा ज़्यादातर रिपोर्टिंग या इंटीग्रेशन टेबल में रहता है, अपने थोड़े व्यवहार के साथ।

## कब उपयोग न करें

- डोमेन में कई परस्पर क्रिया करने वाले नियम (मूल्य स्तर, पात्रता, स्टेट संक्रमण, नीतियाँ) हैं जिन्हें कई ऑपरेशन को सुसंगत रूप से लागू करना होगा। एक [डोमेन मॉडल](../डोमेन-मॉडल/) उस वृद्धि को कहीं बेहतर संभालता है।
- आप देखते हैं कि एक ही सशर्त लॉजिक कई स्क्रिप्ट में दिख रहा है। यह [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) गंध है जो संकेत देती है कि व्यवहार एक ऑब्जेक्ट पर घर चाहता है।
- स्क्रिप्ट नेस्टेड शाखाओं वाली सौ-पंक्ति प्रक्रियाओं में बढ़ रही हैं: आर्किटेक्चरल पैमाने पर [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) गंध।
- आपका प्लेटफ़ॉर्म रिकॉर्ड सेट के आसपास मज़बूत टूलिंग देता है (उदाहरण के लिए .NET `DataSet`) और आप उस पर झुकना चाहते हैं; [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) उस वातावरण में बेहतर फ़िट है।
- आप पहले से एक समृद्ध डोमेन मॉडल का उपयोग कर रहे हैं और “बस एक” स्क्रिप्ट जोड़ने के लिए ललचा रहे हैं जो उसे बायपास करे। यह नियमों को दो जगहों में बाँट देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पढ़ने में बहुत आसान: एक ऑपरेशन, एक प्रक्रिया, ऊपर से नीचे | साझा नियम स्क्रिप्ट में दोहराए जाते हैं |
| ट्रांज़ैक्शन सीमा स्पष्ट और ज़ाहिर है | नियमों के गुणा और परस्पर क्रिया करने पर ख़राब स्केल होता है |
| सादे SQL और न्यूनतम इन्फ्रास्ट्रक्चर के साथ काम करता है | हेल्पर फ़ंक्शन से आगे थोड़ा पुनः उपयोग |
| लिखने और नए डेवलपर को जोड़ने में तेज़ | समय के साथ लंबी, शाखायुक्त प्रक्रियाओं की ओर झुकता है |
| क्वेरी और प्रदर्शन पर सटीक नियंत्रण | डेटाबेस के बिना नियम टेस्ट करना कठिन, क्योंकि लॉजिक और डेटा एक्सेस गुँथे हैं |
| बाद में स्क्रिप्ट-दर-स्क्रिप्ट एक डोमेन मॉडल की ओर रीफ़ैक्टर करना आसान | बिज़नेस अवधारणाओं को कोड में कभी एक अकेला घर नहीं मिलता |

केंद्रीय तनाव तात्कालिक सरलता और दीर्घकालिक वृद्धि के बीच है। Transaction Script शुरू करने के लिए सबसे सस्ता पैटर्न है और खींचने के लिए सबसे महँगा। Fowler की अपनी सलाह यह है कि एक डोमेन मॉडल की लागत तभी चुकाने लायक है जब लॉजिक पर्याप्त जटिल हो, और कि पार बिंदु पहले से देखना कठिन है। जब नियम वास्तव में सरल हों तो स्क्रिप्ट से शुरू करें, दोहराव और सशर्त फैलाव पर नज़र रखें, और जब एक अवधारणा समान नियमों के साथ कई स्क्रिप्ट में दिखती रहे तो एक [डोमेन मॉडल](../डोमेन-मॉडल/) की ओर रीफ़ैक्टर करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ट्रांज़ैक्शन को स्क्रिप्ट के अंदर रखें।** स्क्रिप्ट को अपना ट्रांज़ैक्शन खोलना और commit करना चाहिए, या एक [सर्विस लेयर](../सर्विस-लेयर/) से प्राप्त करना चाहिए जो ऐसा करती है। ऐसे हेल्पर से बचें जो अपने ट्रांज़ैक्शन खोलते हैं।
- **नियम निकालें, चरण नहीं।** जब दोहराव दिखे, तो साझा नियम को एक शुद्ध फ़ंक्शन में खींचें जो डेटा लेता है और एक निर्णय लौटाता है। शुद्ध फ़ंक्शन डेटाबेस के बिना unit test करना आसान है।
- **जानबूझकर लॉक करें।** स्टॉक जाँच जैसी पढ़ो-फिर-लिखो स्क्रिप्ट को एक पंक्ति लॉक (`SELECT ... FOR UPDATE`) या एक आशावादी वर्ज़न जाँच चाहिए; बाद वाले के लिए [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) देखें।
- **शोरगुल होने पर SQL अलग करें।** एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) स्क्रिप्ट को प्रक्रियात्मक छोड़ते हुए SQL स्ट्रिंग को स्क्रिप्ट से बाहर रखता है।
- **स्क्रिप्ट स्तर पर टेस्ट करें।** इंटीग्रेशन टेस्ट जो एक वास्तविक, फेंकने योग्य डेटाबेस (उदाहरण के लिए एक कंटेनर में) के विरुद्ध `placeOrder` कॉल करते हैं, इस पैटर्न के लिए सबसे अच्छा विश्वास देते हैं।
- **anemic जाल पर नज़र रखें।** अगर आप केवल getters और setters वाली एंटिटी क्लास बनाते हैं और सारा लॉजिक स्क्रिप्ट में रखते हैं, तो आपके पास अतिरिक्त औपचारिकता के साथ Transaction Script है। जब इसे एक डोमेन मॉडल समझ लिया जाए तो यह [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) एंटी-पैटर्न है।

## ज्ञात उपयोग

- PHP, Perl CGI, या Active Server Pages में लिखे क्लासिक सर्वर-पक्ष वेब एप्लिकेशन, जहाँ हर पेज इनलाइन SQL के साथ एक रिक्वेस्ट संभालता था।
- कई एंटरप्राइज़ डेटाबेस में [stored procedures](https://en.wikipedia.org/wiki/Stored_procedure) transaction scripts हैं जो संयोग से डेटाबेस इंजन के अंदर चलती हैं।
- सर्वरलेस फ़ंक्शन और छोटे HTTP हैंडलर अक्सर डिफ़ॉल्ट रूप से इस पैटर्न का पालन करते हैं: एक फ़ंक्शन, एक ऑपरेशन, एक ट्रांज़ैक्शन।
- Fowler की PoEAA Transaction Script को Domain Model और Table Module के साथ-साथ दिखाने के लिए एक राजस्व पहचान उदाहरण का उपयोग करती है।

## संबंधित पैटर्न

- [डोमेन मॉडल](../डोमेन-मॉडल/): ऑब्जेक्ट-ओरिएंटेड विकल्प, जटिल लॉजिक के लिए बेहतर, सेट अप करने में अधिक महँगा।
- [टेबल मॉड्यूल](../टेबल-मॉड्यूल/): मध्य मार्ग, हर टेबल के लिए एक क्लास जो रिकॉर्ड सेट पर काम करती है।
- [सर्विस लेयर](../सर्विस-लेयर/): अक्सर transaction scripts के एक समूह के रूप में, या एक डोमेन मॉडल का समन्वय करने वाली एक पतली परत के रूप में लागू।
- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): एक स्वाभाविक डेटा एक्सेस साथी जो SQL को स्क्रिप्ट से बाहर रखता है।
- [रो डेटा गेटवे](../रो-डेटा-गेटवे/): हर पंक्ति के लिए एक ऑब्जेक्ट लौटाने वाली एक वैकल्पिक डेटा एक्सेस शैली।
- [कमांड](../कमांड/): हर स्क्रिप्ट के लिए एक क्लास हर ऑपरेशन को एक कमांड ऑब्जेक्ट में बदलती है।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): आपको क्या मिलता है जब transaction scripts केवल-डेटा एंटिटी क्लास के ऊपर बैठती हैं जबकि एक डोमेन मॉडल होने का दावा करती हैं।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): यहाँ आमतौर पर अनावश्यक, क्योंकि हर स्क्रिप्ट अपने बदलाव सीधे लिखती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 9, “Domain Logic Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Transaction Script”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/transactionScript.html>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Dino Esposito और Andrea Saltarello, *Microsoft .NET: Architecting Applications for the Enterprise*, दूसरा संस्करण, Microsoft Press, 2014। एक .NET सेटिंग में Transaction Script, Table Module, और Domain Model की तुलना करती है।
- Microsoft, “Design a DDD-oriented microservice”, .NET Microservices: Architecture for Containerized .NET Applications। चर्चा करता है कि सरल, डेटा-संचालित दृष्टिकोण कब एक डोमेन मॉडल से बेहतर हैं। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। प्रतिपक्ष: प्रक्रियात्मक लॉजिक से आगे कब और क्यों जाना। <https://www.domainlanguage.com/ddd/>
- Wikipedia, “Stored procedure”। <https://en.wikipedia.org/wiki/Stored_procedure>
