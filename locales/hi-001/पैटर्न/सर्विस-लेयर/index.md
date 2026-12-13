---
title: सर्विस लेयर
slug: सर्विस-लेयर
category: enterprise-application
kind: pattern
summary: एप्लिकेशन की सीमा को ऑपरेशन के एक समूह के रूप में परिभाषित करें जो डोमेन लॉजिक, ट्रांज़ैक्शन और साइड इफ़ेक्ट का समन्वय करते हैं, ताकि हर क्लाइंट को एक ही व्यवहार मिले।
aliases:
  - सर्विस लेयर
  - एप्लिकेशन परत
  - Application layer
  - Application service layer
tags:
  - poeaa
  - layering
  - transactions
  - application-boundary
related:
  - एप्लिकेशन-सर्विस
  - डोमेन-सर्विस
  - डोमेन-मॉडल
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - फ़साड
  - रिमोट-फ़साड
  - लेयर्ड-आर्किटेक्चर
  - यूनिट-ऑफ़-वर्क
---
# सर्विस लेयर

## सारांश

एक सर्विस लेयर एप्लिकेशन ऑपरेशन का एक समूह है, जैसे `placeOrder` या `refundPayment`, जो बाहरी दुनिया (वेब कंट्रोलर, संदेश उपभोक्ता, कमांड-लाइन टूल) और डोमेन लॉजिक के बीच बैठता है। हर ऑपरेशन ट्रांज़ैक्शन का मालिक है, डोमेन लॉजिक कॉल करता है, और ईमेल और इवेंट जैसे साइड इफ़ेक्ट ट्रिगर करता है। हर क्लाइंट एक ही ऑपरेशन कॉल करता है, इसलिए वेब ऐप, मोबाइल API, और रात्रि जॉब सभी एक ही तरह व्यवहार करते हैं।

## अन्य नाम

एप्लिकेशन परत, या एप्लिकेशन सर्विस परत। [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) में, इस परत का हर ऑपरेशन एक [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/) है।

## उद्देश्य

एक एप्लिकेशन की सीमा को सर्विस की एक परत से परिभाषित करें जो उपलब्ध ऑपरेशन का एक समूह स्थापित करती है और हर ऑपरेशन में एप्लिकेशन की प्रतिक्रिया का समन्वय करती है। यह PoEAA कैटलॉग के अपने शब्दों के क़रीब है; व्यावहारिक बात समन्वय को यूज़र इंटरफ़ेस और डोमेन मॉडल दोनों से बाहर रखना है।

## समस्या

एक ऑनलाइन मार्केटप्लेस एक वेब स्टोरफ़्रंट से शुरू हुआ। “place order” लॉजिक HTTP कंट्रोलर के अंदर बढ़ा: रिक्वेस्ट parse करो, एक ट्रांज़ैक्शन शुरू करो, कार्ट लोड करो, एक ऑर्डर बनाने के लिए डोमेन मॉडल कॉल करो, स्टॉक आरक्षित करो, commit करो, एक पुष्टि ईमेल भेजो, गोदाम के लिए एक इवेंट प्रकाशित करो।

फिर एक मोबाइल API आया। किसी ने कंट्रोलर कॉपी किया और उसे अनुकूलित किया, गोदाम इवेंट प्रकाशित करना भूलते हुए। फिर बिज़नेस ग्राहकों के लिए एक थोक-इम्पोर्ट जॉब आया, जिसने डोमेन मॉडल को सीधे कॉल किया और स्टॉक आरक्षण पूरी तरह छोड़ दिया। फिर एक एडमिन स्क्रीन। चार प्रवेश बिंदु अब मोटे तौर पर एक ही काम थोड़े अलग तरीकों से करते हैं, और हर बग फ़िक्स चार बार लागू करना होता है।

डोमेन मॉडल ठीक है। जो गायब है वह एक अकेली जगह है जो कहती है “इस एप्लिकेशन के लिए एक ऑर्डर देने का यह मतलब है”: कौन से ऑब्जेक्ट लोड करने हैं, कौन सा ट्रांज़ैक्शन खोलना है, कौन से साइड इफ़ेक्ट चलाने हैं, और किस क्रम में।

## संदर्भ और प्रभावी कारक

- **कई क्लाइंट, एक व्यवहार।** वेब, मोबाइल, बैच, मैसेजिंग, और एडमिन क्लाइंट सभी को एक ही ऑपरेशन एक ही तरह लागू करना होगा।
- **ट्रांज़ैक्शन को एक मालिक चाहिए।** किसी को तय करना होगा कि एक ट्रांज़ैक्शन कहाँ शुरू और ख़त्म होता है। कंट्रोलर ग़लत जगह हैं, और डोमेन ऑब्जेक्ट को ट्रांज़ैक्शन के बारे में नहीं जानना चाहिए।
- **साइड इफ़ेक्ट सिस्टम में फैलते हैं।** एक ऑपरेशन अक्सर डेटाबेस, एक संदेश ब्रोकर, ईमेल, और एक पेमेंट प्रदाता को छूता है। उनका समन्वय एप्लिकेशन लॉजिक है, डोमेन लॉजिक नहीं।
- **सुरक्षा और सत्यापन दोहराते हैं।** प्राधिकरण जाँचें और इनपुट सत्यापन सीमा पर, एक बार, होने चाहिए।
- **पतला अच्छा है, ख़ाली बर्बादी है।** एक परत जो केवल कॉल आगे भेजती है, मूल्य के बिना अप्रत्यक्षता जोड़ती है।
- **डोमेन लॉजिक डोमेन में रहना चाहिए।** समन्वय कोड जो बिज़नेस निर्णय लेना शुरू करता है, एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) की ओर ले जाता है।

## समाधान

एप्लिकेशन के उपयोग मामलों को सर्विस क्लास या मॉड्यूल में समूहित करें, हर उपयोग मामले के लिए एक सार्वजनिक ऑपरेशन। हर ऑपरेशन:

1. सादा इनपुट (एक कमांड या [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/)) स्वीकार करता है, HTTP रिक्वेस्ट या UI टाइप नहीं।
2. प्राधिकरण जाँचता है और इनपुट आकार सत्यापित करता है।
3. एक ट्रांज़ैक्शन खोलता है, अक्सर एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के ज़रिए।
4. डोमेन ऑब्जेक्ट लोड करता है, उनका व्यवहार कॉल करता है, और उन्हें सहेजता है; या, सरल एप्लिकेशन के लिए, सीधे एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) चलाता है।
5. commit करता है, फिर सूचनाएँ और इंटीग्रेशन इवेंट जैसे साइड इफ़ेक्ट ट्रिगर करता है।
6. एक सादा परिणाम लौटाता है।

Fowler दो रूपों का वर्णन करते हैं। एक **domain facade** शैली में, सर्विस लेयर एक समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/) पर एक पतला [फ़साड](../फ़साड/) है, और लगभग सारा बिज़नेस लॉजिक मॉडल में रहता है। एक **operation script** शैली में, सर्विस स्वयं एप्लिकेशन लॉजिक रखती हैं, transaction scripts के रूप में, और केवल साझा डोमेन नियम सौंपती हैं। वे *डोमेन लॉजिक* (बिज़नेस के बारे में नियम) को *एप्लिकेशन लॉजिक* (समन्वय, सूचनाएँ, वर्कफ़्लो) से भी अलग करते हैं, और सर्विस लेयर वह जगह है जहाँ एप्लिकेशन लॉजिक होता है।

प्रतिभागी ये हैं:

- **क्लाइंट**: कंट्रोलर, संदेश हैंडलर, शेड्यूलर, और टेस्ट। वे अपने प्रोटोकॉल को सर्विस कॉल में बदलते हैं।
- **सर्विस ऑपरेशन**: हर उपयोग मामले के लिए एक, ट्रांज़ैक्शन और समन्वय का मालिक।
- **डोमेन लॉजिक**: एक डोमेन मॉडल, table modules, या साझा नियम फ़ंक्शन।
- **इन्फ्रास्ट्रक्चर पोर्ट**: repositories, गेटवे, notifiers, और इवेंट publishers, सर्विस में इंजेक्ट किए गए।

## संरचना

```mermaid
flowchart TB
    W[Web controller] --> S
    M[Mobile API] --> S
    B[Batch import job] --> S
    Q[Message consumer] --> S
    subgraph S[Service layer]
      PO[placeOrder]
      CO[cancelOrder]
    end
    PO --> D[Domain model]
    CO --> D
    PO --> R[(Repositories)]
    PO --> N[Notifier and event publisher]
    R --> DB[(Database)]
```

चारों क्लाइंट अब `placeOrder` कॉल करते हैं। सर्विस ट्रांज़ैक्शन सीमा तय करती है, repositories के ज़रिए aggregates लोड और सहेजती है, और commit के बाद notifier कॉल करती है। इसके नीचे का डोमेन मॉडल कुछ नहीं जानता कि किसने कॉल किया या परिणाम कैसे दिखाया जाएगा।

## उदाहरण

```typescript
// Domain (simplified): the rules live here.
export class DomainError extends Error {}

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: ReadonlyArray<{ sku: string; quantity: number; unitPriceCents: number }>,
    private status: "placed" | "canceled",
  ) {}
  static place(customerId: string, lines: Order["lines"]): Order {
    if (lines.length === 0) throw new DomainError("Order needs at least one line");
    return new Order(crypto.randomUUID(), customerId, lines, "placed");
  }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  cancel(): void {
    if (this.status !== "placed") throw new DomainError(`Order is already ${this.status}`);
    this.status = "canceled";
  }
}

// Ports the service depends on.
export interface Catalog { pricesFor(skus: string[]): Promise<Map<string, number>> }
export interface Inventory { reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> }
export interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }
export interface Notifier { orderConfirmation(order: Order): Promise<void> }
export interface EventPublisher { publish(type: string, payload: object): Promise<void> }

// Input and output are plain data, not HTTP types.
export interface PlaceOrderCommand {
  actorId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
}
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class ForbiddenError extends Error {}

export class OrderService {
  constructor(
    private readonly deps: {
      uow: UnitOfWork;
      orders: OrderRepository;
      catalog: Catalog;
      inventory: Inventory;
      notifier: Notifier;
      events: EventPublisher;
      canActFor: (actorId: string, customerId: string) => Promise<boolean>;
    },
  ) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    if (!(await this.deps.canActFor(command.actorId, command.customerId))) {
      throw new ForbiddenError("Not allowed to order for this customer");
    }

    const order = await this.deps.uow.run(async () => {
      const prices = await this.deps.catalog.pricesFor(command.lines.map((l) => l.sku));
      const priced = command.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new DomainError(`Unknown product ${l.sku}`);
        return { ...l, unitPriceCents };
      });
      const placed = Order.place(command.customerId, priced); // domain rule
      await this.deps.inventory.reserve(placed.id, command.lines);
      await this.deps.orders.save(placed);
      return placed;
    });

    // Side effects after commit; failures here must not undo the order.
    await this.deps.events.publish("order.placed", { orderId: order.id, totalCents: order.totalCents });
    await this.deps.notifier.orderConfirmation(order).catch((e) => console.error("email failed", e));

    return { orderId: order.id, totalCents: order.totalCents };
  }

  async cancelOrder(actorId: string, orderId: string): Promise<void> {
    await this.deps.uow.run(async () => {
      const order = await this.deps.orders.get(orderId);
      if (!(await this.deps.canActFor(actorId, order.customerId))) throw new ForbiddenError("Not your order");
      order.cancel();
      await this.deps.orders.save(order);
    });
    await this.deps.events.publish("order.canceled", { orderId });
  }
}
```

एक ही ऑपरेशन का उपयोग करते दो क्लाइंट:

```typescript
declare const orderService: OrderService;
declare function currentUserId(request: Request): string;

// HTTP controller: translate protocol, call service, translate result.
export async function postOrder(request: Request): Promise<Response> {
  const body = (await request.json()) as Omit<PlaceOrderCommand, "actorId">;
  try {
    const result = await orderService.placeOrder({ ...body, actorId: currentUserId(request) });
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response(null, { status: 403 });
    if (error instanceof DomainError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}

// Bulk import job: same operation, same rules, no copy-paste.
export async function importOrders(rows: { customerId: string; sku: string; quantity: number }[]): Promise<void> {
  for (const row of rows) {
    await orderService.placeOrder({
      actorId: "system:bulk-import",
      customerId: row.customerId,
      lines: [{ sku: row.sku, quantity: row.quantity }],
    });
  }
}
```

कंट्रोलर HTTP जानता है और ट्रांज़ैक्शन के बारे में कुछ नहीं। इम्पोर्ट जॉब CSV पंक्तियाँ जानता है और स्टॉक आरक्षण के बारे में कुछ नहीं। `Order.place` और `Order.cancel` बिज़नेस नियम रखते हैं। `OrderService` विधि रखती है: अधिकृत करो, एक unit of work खोलो, डोमेन कॉल करो, सहेजो, फिर सूचित करो। commit के बाद इवेंट प्रकाशित करना सरल है लेकिन अगर बीच में प्रोसेस क्रैश हो तो एक इवेंट खो सकता है; [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) पैटर्न उस अंतर को बंद करता है।

## कब उपयोग करें

- एप्लिकेशन में एक से अधिक प्रकार के क्लाइंट (वेब, मोबाइल, API, बैच, मैसेजिंग) हैं जो एक ही ऑपरेशन करते हैं।
- ऑपरेशन को ऐसे ट्रांज़ैक्शन चाहिए जो कई डोमेन ऑब्जेक्ट या repositories में फैलते हैं।
- ऑपरेशन सिस्टम में साइड इफ़ेक्ट ट्रिगर करते हैं: ईमेल, इवेंट, पेमेंट कॉल, ऑडिट लॉग।
- आप इसकी एक स्पष्ट सूची चाहते हैं कि एप्लिकेशन क्या कर सकता है, प्राधिकरण, दस्तावेज़ीकरण, और टेस्टिंग के लिए उपयोगी।
- आप एक [डोमेन मॉडल](../डोमेन-मॉडल/) का उपयोग करते हैं और persistence और इन्फ्रास्ट्रक्चर का समन्वय करने के लिए उसके बाहर कहीं जगह चाहिए।
- आप ऑपरेशन को दूरस्थ रूप से उजागर करने की योजना बनाते हैं और एक स्थानीय इंटरफ़ेस चाहते हैं जिसके सामने एक [रिमोट फ़साड](../रिमोट-फ़साड/) रखा जा सके।

## कब उपयोग न करें

- एक अकेले क्लाइंट और सरल लॉजिक वाला एक छोटा एप्लिकेशन, जहाँ सीधे transaction scripts कॉल करने वाले कंट्रोलर पर्याप्त स्पष्ट हैं।
- जब हर सर्विस मेथड बिना ट्रांज़ैक्शन, प्राधिकरण, या साइड इफ़ेक्ट के केवल एक डोमेन मेथड को एक कॉल आगे भेजेगी। वह परत शुद्ध ओवरहेड है।
- बिज़नेस नियम रखने की जगह के रूप में क्योंकि यह सुविधाजनक है। बिज़नेस के नियम डोमेन में होते हैं; उन्हें ऊपर ले जाना एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) देता है।
- डिफ़ॉल्ट रूप से एक नेटवर्क सीमा के रूप में। एक सर्विस लेयर एक इन-प्रोसेस API है; हर कॉल को दूरस्थ बनाना विलंब और विफलता तरीके जोड़ता है। remoting जानबूझकर जोड़ें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर क्लाइंट के लिए हर उपयोग मामले का एक कार्यान्वयन | हर रिक्वेस्ट में एक परत, और उसकी अप्रत्यक्षता, जोड़ता है |
| ट्रांज़ैक्शन और साइड इफ़ेक्ट के लिए स्पष्ट मालिक | बिज़नेस लॉजिक का कूड़ाघर बनने का जोखिम |
| प्राधिकरण और इनपुट सत्यापन के लिए केंद्रीय जगह | उपयोग मामले या क्षेत्र से न बाँटा जाए तो बड़ी “god services” में बढ़ सकता है |
| डोमेन मॉडल इन्फ्रास्ट्रक्चर चिंताओं से मुक्त रहता है | सरल एप्लिकेशन में पतली सर्विस boilerplate जैसी लग सकती हैं |
| नकली repositories और notifiers से उपयोग मामले टेस्ट करना आसान | क्या एप्लिकेशन लॉजिक है बनाम डोमेन लॉजिक, यह तय करने में विवेक चाहिए |
| remote facades, APIs, और मैसेजिंग के लिए स्वाभाविक सीमा | मोटी ट्रांज़ैक्शन सीमाएँ विवाद समस्याओं को छिपा सकती हैं |

केंद्रीय तनाव पतले समन्वय और रेंगते लॉजिक के बीच है। एक अच्छी सर्विस लेयर एक छोटी विधि की तरह पढ़ी जाती है: जाँचो, लोड करो, कॉल करो, सहेजो, सूचित करो। जिस क्षण यह डिस्काउंट गणित करना या यह तय करना शुरू करती है कि एक ऑर्डर रद्द किया जा सकता है या नहीं, बिज़नेस नियम डोमेन से बाहर रिस रहे हैं, और सर्विस को बायपास करने वाला अगला क्लाइंट उन्हें ग़लत करेगा। Fowler की सलाह है कि परत को जितना हो सके पतला रखें, और याद रखें कि अगर आपके पास केवल एक क्लाइंट है और कोई ट्रांज़ैक्शनल जटिलता नहीं, तो शायद आपको इसकी बिल्कुल ज़रूरत न हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर उपयोग मामले के लिए एक ऑपरेशन।** ऑपरेशन को उपयोगकर्ता जो चाहता है उसके नाम पर रखें (`placeOrder`, `requestRefund`), टेबल पर CRUD क्रियाओं के नाम पर नहीं।
- **सादा इनपुट और आउटपुट।** कमांड या DTOs स्वीकार करें और सादे परिणाम लौटाएँ। HTTP, UI, या ORM टाइप को कभी सीमा पार न करने दें।
- **ट्रांज़ैक्शन के मालिक बनें।** इसे सर्विस में खोलें और commit करें, आमतौर पर एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के ज़रिए। ट्रांज़ैक्शन छोटे रखें और जब हो सके उनके अंदर नेटवर्क कॉल से बचें।
- **commit के बाद साइड इफ़ेक्ट।** ट्रांज़ैक्शन सफल होने के बाद ईमेल भेजें और इवेंट प्रकाशित करें, या उन्हें उसके अंदर एक outbox में दर्ज करें।
- **क्षेत्र के अनुसार बाँटें।** एक अकेली फूली सर्विस से बचने के लिए ऑपरेशन को उपडोमेन (`OrderService`, `BillingService`) के अनुसार समूहित करें या हर उपयोग मामले के लिए एक क्लास उपयोग करें।
- **डोमेन सर्विस से अलग करें।** एक [डोमेन सर्विस](../डोमेन-सर्विस/) ऐसा बिज़नेस लॉजिक रखती है जो एक अकेली एंटिटी में फ़िट नहीं होता और डोमेन परत में रहती है। एक सर्विस लेयर ऑपरेशन समन्वय करता है; उसे बिज़नेस नियमों का घर नहीं होना चाहिए।
- **इस परत पर टेस्ट करें।** इन-मेमोरी नकली के साथ सर्विस-स्तर टेस्ट आपको हर उपयोग मामले का तेज़, व्यवहार-केंद्रित कवरेज देते हैं।

## ज्ञात उपयोग

- Spring एप्लिकेशन परंपरागत रूप से सर्विस लेयर के रूप में `@Transactional` मेथड वाली `@Service` क्लास का उपयोग करते हैं।
- Microsoft की .NET माइक्रोसर्विस आर्किटेक्चर गाइड एक DDD डोमेन मॉडल का समन्वय करने वाले कमांड और हैंडलर की एक एप्लिकेशन परत का वर्णन करती है।
- Clean Architecture के “use case interactors” और Hexagonal Architecture का एप्लिकेशन कोर उसी विचार के रूप हैं।
- Fowler की PoEAA एक राजस्व पहचान सर्विस का उपयोग करती है जो डोमेन का समन्वय करती है और सूचनाएँ भेजती है, domain facade शैली को दर्शाते हुए।

## संबंधित पैटर्न

- [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/): इस परत में एक ऑपरेशन का DDD नाम।
- [डोमेन सर्विस](../डोमेन-सर्विस/): बिज़नेस लॉजिक जो डोमेन का है लेकिन एक एंटिटी का नहीं; सर्विस लेयर द्वारा कॉल किया जाता है।
- [डोमेन मॉडल](../डोमेन-मॉडल/): जिसका सर्विस लेयर आमतौर पर समन्वय करती है।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): एक विकल्प या एक निर्माण खंड; सर्विस ऑपरेशन स्वयं स्क्रिप्ट हो सकते हैं।
- [फ़साड](../फ़साड/): सामान्य पैटर्न; एक सर्विस लेयर डोमेन पर एक facade है।
- [रिमोट फ़साड](../रिमोट-फ़साड/): एक मोटा दूरस्थ इंटरफ़ेस जो अक्सर सर्विस लेयर के सामने रखा जाता है।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): सर्विस लेयर परतों में से एक है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): उस ट्रांज़ैक्शन के लिए सामान्य तंत्र जिसकी सर्विस मालिक है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 9 (Service Layer, Randy Stafford द्वारा योगदान)। <https://martinfowler.com/books/eaa.html>
- Randy Stafford, “Service Layer”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। एप्लिकेशन परत और सर्विस। <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 14, “Application”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, “Design a DDD-oriented microservice”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Alistair Cockburn, “Hexagonal Architecture”, 2005। <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, “Service layer pattern”। <https://en.wikipedia.org/wiki/Service_layer_pattern>
