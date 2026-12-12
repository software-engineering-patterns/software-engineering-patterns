---
title: रिमोट फ़साड
slug: रिमोट-फ़साड
category: enterprise-application
kind: pattern
summary: सूक्ष्म ऑब्जेक्ट के सामने एक मोटे दानेदार इंटरफ़ेस रखें ताकि दूरस्थ क्लाइंट कई के बजाय कुछ कॉल में उपयोगी काम कर सकें।
aliases:
  - रिमोट फ़साड
  - दूरस्थ मुखौटा
  - Coarse-Grained Interface
  - Session Facade
tags:
  - distributed-systems
  - api-design
  - performance
  - poeaa
related:
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - फ़साड
  - सर्विस-लेयर
  - api-गेटवे
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - गेटवे-एग्रीगेशन
  - डोमेन-मॉडल
  - लेयर्ड-आर्किटेक्चर
---
# रिमोट फ़साड

## सारांश

एक Remote Facade एक पतला, मोटे दानेदार इंटरफ़ेस है जो एक सूक्ष्म ऑब्जेक्ट मॉडल के ऊपर बैठता है और एक प्रोसेस या नेटवर्क सीमा के पार कॉल के लिए डिज़ाइन किया गया है। हर मेथड एक round trip में काम का एक अर्थपूर्ण हिस्सा करती है, डेटा के बंडल अंदर और बाहर ले जाने के लिए [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) का उपयोग करते हुए। facade में कोई डोमेन लॉजिक नहीं: यह थोक दूरस्थ कॉल और उसके पीछे के छोटे, अच्छी तरह विभाजित ऑब्जेक्ट के बीच अनुवाद करता है।

## अन्य नाम

मोटे दानेदार इंटरफ़ेस (Coarse-Grained Interface)। Core J2EE Patterns कैटलॉग का Session Facade उसी विचार का Enterprise JavaBeans रूप है।

## उद्देश्य

कई सूक्ष्म दूरस्थ कॉल को कुछ मोटे दानेदार कॉल से बदलकर एक नेटवर्क पर दक्षता सुधारें, जबकि उसी प्रोसेस में चलने वाले कोड के लिए सूक्ष्म ऑब्जेक्ट मॉडल को अक्षुण्ण रखें।

## समस्या

एक गोदाम टीम एक अच्छा [डोमेन मॉडल](../डोमेन-मॉडल/) बनाती है: एक `Order` में `OrderLine` हैं, हर पंक्ति एक `Product` और एक `StockLocation` को रेफ़र करती है, और ऑर्डर में अपने सत्यापन वाला एक `ShippingAddress` मान है। स्थानीय रूप से, यह सुखद कोड है: छोटे ऑब्जेक्ट, स्पष्ट ज़िम्मेदारियाँ, कई छोटी मेथड।

फिर एक handheld स्कैनर ऐप और एक पार्टनर पोर्टल को नेटवर्क पर ऑर्डर के साथ काम करना है, और कोई डोमेन ऑब्जेक्ट को एक remote-object फ़्रेमवर्क से सीधे उजागर कर देता है। पोर्टल की ऑर्डर स्क्रीन अब `getOrder`, फिर `getLines`, फिर 40 पंक्तियों में से हर एक के लिए `getProduct`, `getName`, `getLocation`, और `getQuantity` कॉल करती है। एक स्क्रीन बनाने के लिए यह 160 से अधिक round trips है। ऑफ़िस नेटवर्क पर इसमें दो सेकंड लगते हैं; देश भर में एक पार्टनर की साइट से बीस। एक पता अपडेट करना चार कॉल है (सड़क, शहर, डाक कोड, देश), और अगर तीसरा विफल होता है, तो ऑर्डर आधे नए पते के साथ रह जाता है।

डोमेन मॉडल ने कुछ ग़लत नहीं किया। समस्या सीमा है। उसी प्रोसेस में एक मेथड कॉल की लागत नैनोसेकंड है; एक [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) की लागत मिलीसेकंड है और यह स्वतंत्र रूप से विफल हो सकता है। सूक्ष्म इंटरफ़ेस, जो स्थानीय रूप से अच्छा डिज़ाइन हैं, दूरस्थ रूप से विनाशकारी हैं। Fowler इस सबक को उस में संक्षेपित करते हैं जिसे वे वितरित ऑब्जेक्ट डिज़ाइन का पहला नियम कहते हैं: अपने ऑब्जेक्ट वितरित न करें।

## संदर्भ और प्रभावी कारक

- **round trips हावी हैं।** नेटवर्क [latency](https://en.wikipedia.org/wiki/Latency_(engineering)), serialization, और सुरक्षा जाँचें हर दूरस्थ कॉल को एक स्थानीय कॉल से हज़ारों गुना महँगा बनाती हैं।
- **सूक्ष्म ऑब्जेक्ट अच्छा डिज़ाइन हैं।** केंद्रित मेथड वाले छोटे ऑब्जेक्ट समझने, टेस्ट करने, और बदलने में आसान हैं। आप उसे छोड़ना नहीं चाहते।
- **दूरस्थ कॉल आंशिक रूप से विफल होती हैं।** छोटी कॉल का एक क्रम स्टेट को आधा-अपडेट छोड़ सकता है; एक कॉल को परमाणु बनाना आसान है।
- **क्लाइंट स्क्रीन चाहते हैं, ऑब्जेक्ट नहीं।** एक दूरस्थ क्लाइंट को आमतौर पर एक काम के लिए सब कुछ एक साथ चाहिए।
- **एक सीमा के पार इंटरफ़ेस अनुबंध हैं।** आंतरिक ऑब्जेक्ट को दूरस्थ रूप से उजागर करना उनके आकार को जमा देता है और आपके डिज़ाइन को कॉलर तक रिसाता है।
- **[fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) लुभावनी हैं।** दूरस्थ कॉल को स्थानीय जैसा दिखाने वाले remote-object फ़्रेमवर्क आपको latency और विफलता भूलने को प्रोत्साहित करते हैं।

## समाधान

सूक्ष्म डोमेन ऑब्जेक्ट रखें, और उन्हें दूरस्थ रूप से उजागर न करें। एक facade जोड़ें जिसकी मेथड इस आकार की हों कि दूरस्थ क्लाइंट को क्या पूरा करना है: “ऑर्डर स्क्रीन के लिए सब कुछ लाओ”, “शिपिंग पता बदलो”, “ये पंक्तियाँ चुनो”। हर facade मेथड:

1. अपना इनपुट एक data transfer object या कुछ सरल मानों के रूप में स्वीकार करती है।
2. संबंधित डोमेन ऑब्जेक्ट ढूँढती है और उनकी सूक्ष्म मेथड कॉल करती है।
3. परिणाम को एक data transfer object में जोड़ती है और उसे लौटाती है।

facade में कोई बिज़नेस लॉजिक नहीं होना चाहिए। सत्यापन नियम, गणनाएँ, और invariants डोमेन में या एक [सर्विस लेयर](../सर्विस-लेयर/) में रहते हैं। facade के एकमात्र काम थोक दूरस्थ आकार और सूक्ष्म स्थानीय आकार के बीच अनुवाद हैं, और वे चिंताएँ जो एक दूरस्थ सीमा पर आती हैं: सुरक्षा जाँचें, ट्रांज़ैक्शन सीमांकन, और serialization।

प्रतिभागी हैं:

- **Remote facade**: मोटे दानेदार, दूरस्थ रूप से उजागर इंटरफ़ेस।
- **Data transfer objects**: तार पार करने वाले डेटा के serialize योग्य बंडल।
- **Assemblers**: डोमेन ऑब्जेक्ट और DTOs के बीच मैप करते हैं; Fowler उन्हें DTO के साथ रखते हैं।
- **सूक्ष्म डोमेन ऑब्जेक्ट** या सर्विस: जहाँ वास्तविक काम होता है।
- **दूरस्थ क्लाइंट**: कई सूक्ष्म कॉल के बजाय कुछ मोटी कॉल करता है।

यह समान प्रविष्टियों से कैसे भिन्न है? GoF [फ़साड](../फ़साड/) किसी भी क्लाइंट, स्थानीय या दूरस्थ, के लिए एक जटिल सबसिस्टम को सरल बनाता है; Remote Facade विशेष रूप से एक वितरण सीमा के पार round trips कम करने के लिए मौजूद है। एक [सर्विस लेयर](../सर्विस-लेयर/) एप्लिकेशन के ऑपरेशन परिभाषित करती है और बिज़नेस लॉजिक का समन्वय करती है; यह स्थानीय हो सकती है, और एक remote facade अक्सर उसके ऊपर परतबद्ध होता है। एक [API गेटवे](../api-गेटवे/) या [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) किनारे पर एक अलग deployable है जो कई सर्विस के सामने होता है; एक remote facade एक एप्लिकेशन के अंदर, उसके अपने ऑब्जेक्ट के सामने रहता है।

## संरचना

```mermaid
sequenceDiagram
    participant Client as Partner portal
    participant Facade as OrderRemoteFacade
    participant Order
    participant Line as OrderLine
    participant Product
    Client->>Facade: getOrderSummary("SO-1042")
    Facade->>Order: find
    loop each line (local calls)
        Facade->>Line: quantity, product
        Facade->>Product: name, sku
    end
    Facade-->>Client: OrderSummaryDto (one response)
```

नेटवर्क पार करने वाली एकमात्र कॉल पहला और अंतिम तीर है। loop के अंदर सब कुछ एक इन-प्रोसेस कॉल है, जिसकी लागत लगभग कुछ नहीं। क्लाइंट को एक अकेला DTO मिलता है जिसमें ठीक वह है जो उसकी स्क्रीन को चाहिए।

## उदाहरण

डोमेन मॉडल सूक्ष्म रहता है। यहाँ एक छँटा हुआ संस्करण है।

```typescript
class Product {
  constructor(readonly sku: string, readonly name: string, readonly unitPriceCents: number) {}
}

class ShippingAddress {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) throw new DomainError("Country must be an ISO 3166-1 alpha-2 code");
    if (postalCode.trim() === "") throw new DomainError("Postal code is required");
  }
}

class OrderLine {
  constructor(readonly product: Product, private quantity: number, readonly binLocation: string) {}
  get qty() { return this.quantity; }
  get totalCents() { return this.quantity * this.product.unitPriceCents; }
}

class Order {
  private status: "open" | "picking" | "shipped" = "open";
  constructor(readonly id: string, readonly customerId: string, private address: ShippingAddress, readonly lines: OrderLine[]) {}

  get shippingAddress() { return this.address; }
  get currentStatus() { return this.status; }
  get totalCents() { return this.lines.reduce((sum, l) => sum + l.totalCents, 0); }

  changeShippingAddress(address: ShippingAddress): void {
    if (this.status === "shipped") throw new DomainError("Cannot change the address of a shipped order");
    this.address = address;
  }
}

class DomainError extends Error {}

interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

DTOs सादे, serialize योग्य आकार हैं जो क्लाइंट के कामों के लिए डिज़ाइन किए गए हैं, डोमेन क्लास के प्रतिबिंब नहीं। facade पतला है: यह ऑब्जेक्ट ढूँढता है, उन्हें कॉल करता है, और परिणाम जोड़ता है।

```typescript
export interface AddressDto { street: string; city: string; postalCode: string; country: string }

export interface OrderSummaryDto {
  orderId: string;
  status: "open" | "picking" | "shipped";
  shipTo: AddressDto;
  totalCents: number;
  lines: { sku: string; name: string; quantity: number; binLocation: string; totalCents: number }[];
}

export type FacadeResult<T> = { ok: true; value: T } | { ok: false; error: "not_found" | "forbidden" | "invalid"; message: string };

interface Caller { partnerId: string; customerIds: ReadonlySet<string> }

interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }

export class OrderRemoteFacade {
  constructor(private readonly orders: OrderRepository, private readonly tx: UnitOfWork) {}

  async getOrderSummary(caller: Caller, orderId: string): Promise<FacadeResult<OrderSummaryDto>> {
    const order = await this.orders.find(orderId);
    if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
    if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
    return { ok: true, value: toSummaryDto(order) };
  }

  // One remote call replaces four setter calls and is atomic.
  async changeShippingAddress(caller: Caller, orderId: string, dto: AddressDto): Promise<FacadeResult<OrderSummaryDto>> {
    return this.tx.run(async () => {
      const order = await this.orders.find(orderId);
      if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
      if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
      try {
        order.changeShippingAddress(new ShippingAddress(dto.street, dto.city, dto.postalCode, dto.country));
      } catch (error) {
        if (error instanceof DomainError) return { ok: false, error: "invalid", message: error.message };
        throw error;
      }
      await this.orders.save(order);
      return { ok: true, value: toSummaryDto(order) };
    });
  }
}

// Assembler: domain objects to DTO. Kept separate so the domain never knows about the wire format.
function toSummaryDto(order: Order): OrderSummaryDto {
  const a = order.shippingAddress;
  return {
    orderId: order.id,
    status: order.currentStatus,
    shipTo: { street: a.street, city: a.city, postalCode: a.postalCode, country: a.country },
    totalCents: order.totalCents,
    lines: order.lines.map((l) => ({
      sku: l.product.sku,
      name: l.product.name,
      quantity: l.qty,
      binLocation: l.binLocation,
      totalCents: l.totalCents,
    })),
  };
}
```

facade को HTTP पर उजागर करना यांत्रिक है। हर facade मेथड एक endpoint बन जाती है, और परिणाम टाइप स्थिति कोड पर साफ़ तरीके से मैप होता है।

```typescript
declare const facade: OrderRemoteFacade;
declare function authenticate(headers: Headers): Promise<Caller | undefined>;

const statusFor = { not_found: 404, forbidden: 403, invalid: 422 } as const;

export async function handle(request: Request): Promise<Response> {
  const caller = await authenticate(request.headers);
  if (!caller) return new Response(null, { status: 401 });

  const url = new URL(request.url);
  const match = /^\/orders\/([^/]+)(\/shipping-address)?$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 404 });
  const orderId = decodeURIComponent(match[1]);

  const result =
    request.method === "GET" && !match[2]
      ? await facade.getOrderSummary(caller, orderId)
      : request.method === "PUT" && match[2]
        ? await facade.changeShippingAddress(caller, orderId, (await request.json()) as AddressDto)
        : undefined;

  if (!result) return new Response(null, { status: 405 });
  return result.ok
    ? Response.json(result.value)
    : Response.json({ error: result.error, message: result.message }, { status: statusFor[result.error] });
}
```

पार्टनर पोर्टल अब एक अनुरोध से ऑर्डर स्क्रीन बनाता है और एक अनुरोध से एक पता बदलता है। अगर पता अमान्य है, तो कुछ नहीं बदलता। डोमेन क्लास को छुआ नहीं गया, और गोदाम सर्विस के अंदर चलने वाला कोड उन्हें सीधे उपयोग करता रहता है। production में आप DTO बनाने से पहले आने वाले JSON को एक स्कीमा के विरुद्ध भी सत्यापित करेंगे, क्योंकि ऊपर का type assertion केवल एक compile-समय दावा है।

## कब उपयोग करें

- क्लाइंट आपके ऑब्जेक्ट को एक प्रोसेस या नेटवर्क सीमा के पार कॉल करते हैं: दूसरी सर्विस, एक मोबाइल ऐप, एक ब्राउज़र, या एक पार्टनर सिस्टम।
- आपके पास एक सूक्ष्म डोमेन मॉडल है, या आप रखना चाहते हैं, जो सीधे उजागर होने पर बातूनी होगा।
- एक दूरस्थ क्लाइंट के काम को कई ऑब्जेक्ट में फैले डेटा या बदलाव चाहिए, और आप चाहते हैं कि हर काम एक परमाणु कॉल हो।
- आपको एक स्थिर दूरस्थ अनुबंध चाहिए जो आंतरिक ऑब्जेक्ट डिज़ाइन से स्वतंत्र रूप से विकसित हो सके।
- profiling हर उपयोगकर्ता action पर कई छोटी दूरस्थ कॉल दिखाती है, [Chatty I/O](https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/) लक्षण।

## कब उपयोग न करें

- सभी कॉलर एक ही प्रोसेस में चलते हैं। एक स्थानीय सूक्ष्म इंटरफ़ेस बेहतर डिज़ाइन है, और एक facade अनुवाद के अलावा कुछ नहीं जोड़ता।
- बिज़नेस लॉजिक की जगह के रूप में। अगर facade मेथड निर्णय लेने लगती हैं, तो एक [सर्विस लेयर](../सर्विस-लेयर/) निकालें या नियमों को डोमेन में ले जाएँ।
- जब facade में हर क्लाइंट की हर स्क्रीन के लिए एक मेथड उगती है। अगर क्लाइंट तेज़ी से अलग होते हैं, तो हर एक को उसका अपना facade या एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) परत दें।
- जब कॉलर को कई अलग सर्विस से डेटा जोड़ना है। वह समेकन एक [API गेटवे](../api-गेटवे/) या [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) में आता है, एक सर्विस के अंदर नहीं।
- जब GraphQL जैसी एक क्वेरी भाषा पहले से क्लाइंट को एक round trip में ठीक वह लाने देती है जिसकी उन्हें ज़रूरत है और आप उसकी परिचालन लागतों से सहज हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर उपयोगकर्ता काम में कुछ round trips, इसलिए नेटवर्क पर बहुत कम latency | एक और परत, साथ में लिखने और बनाए रखने को DTOs और assemblers |
| सूक्ष्म डोमेन मॉडल स्थानीय उपयोग के लिए अक्षुण्ण रहता है | मोटी मेथड कुछ कॉलर की ज़रूरत से अधिक डेटा ला सकती हैं |
| सुरक्षा, ट्रांज़ैक्शन, और serialization के लिए स्वाभाविक सीमा | क्लाइंट ज़रूरतें अलग होने के साथ facade मेथड गुणा होने की प्रवृत्ति रखती हैं |
| दूरस्थ अनुबंध आंतरिक ऑब्जेक्ट डिज़ाइन से अलग है | मैपिंग कोड दोहराव वाला है और सूक्ष्म रूप से ग़लत करना आसान है |
| एक कॉल में परमाणु बहु-ऑब्जेक्ट अपडेट | facade में बिज़नेस लॉजिक छिपाकर डालने का प्रलोभन |

केंद्रीय तनाव granularity है। मोटी कॉल तार पर कुशल हैं लेकिन विशेष क्लाइंट ज़रूरतों से आकार पाती हैं; सूक्ष्म इंटरफ़ेस पुनः उपयोग योग्य लेकिन बातूनी हैं। Remote Facade एक को चुनने से इनकार करके तनाव हल करता है: यह सूक्ष्म ऑब्जेक्ट वहाँ रखता है जहाँ कॉल सस्ती हैं और मोटी मेथड केवल उस सीमा पर रखता है जहाँ कॉल महँगी हैं। यह जो अनुशासन माँगता है वह है उस सीमा को पतला रखना। एक remote facade जो केवल ढूँढता, सौंपता, और जोड़ता है, क्लाइंट बदलने पर बदलना आसान है। जिसमें बिज़नेस नियम उग आए हैं वह भेस में एक दूसरा डोमेन मॉडल है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मेथड क्लाइंट कामों के चारों ओर डिज़ाइन करें।** दूरस्थ कॉलर की स्क्रीन या वर्कफ़्लो से शुरू करें, डोमेन क्लास से नहीं।
- **facade को stateless रखें।** stateless facades क्षैतिज रूप से scale होते हैं और restarts से बचते हैं; Fowler इसकी सिफ़ारिश करते हैं, और stateful sessions एक जानबूझकर विकल्प होने चाहिए।
- **सुरक्षा और ट्रांज़ैक्शन यहाँ रखें।** facade यह जाँचने के लिए कि कॉलर कौन है और हर कॉल के लिए एक ट्रांज़ैक्शन खोलने और commit करने के लिए स्वाभाविक जगह है।
- **स्पष्ट त्रुटियाँ लौटाएँ।** एक टाइप्ड परिणाम, जैसा उदाहरण में, HTTP स्थिति कोड या RPC त्रुटि कोड पर साफ़ तरीके से मैप होता है और डोमेन exceptions को रिसने से रोकता है।
- **अनुबंध को वर्ज़न करें।** DTOs एक सार्वजनिक API हैं। फ़ील्ड संगत रूप से जोड़ें और नाम बदलने से बचें; डोमेन उनके पीछे स्वतंत्र रूप से बदल सकता है।
- **दो स्तरों पर टेस्ट करें।** assemblers को डोमेन ऑब्जेक्ट के विरुद्ध unit-test करें, और प्राधिकरण और ट्रांज़ैक्शन सत्यापित करने के लिए facade को एक इन-मेमोरी repository के साथ टेस्ट करें।

## ज्ञात उपयोग

- Enterprise JavaBeans एप्लिकेशन में Session Facade ठीक इसी कारण से सूक्ष्म entity beans को मोटी session-bean मेथड के पीछे लपेटता था।
- gRPC सर्विस आमतौर पर मोटे request और response संदेशों के साथ डिज़ाइन की जाती हैं, और Google का API डिज़ाइन मार्गदर्शन व्यक्तिगत फ़ील्ड के बजाय पूरे resources लौटाने वाली resource-उन्मुख मेथड को प्राथमिकता देता है।
- DTOs वाले रिमोट फ़साड का एक आम .NET रूप थे: Windows Communication Foundation (WCF) के सर्विस अनुबंध, डेटा अनुबंधों के साथ।
- एक समृद्ध आंतरिक डोमेन मॉडल के सामने कई REST APIs व्यवहार में remote facades हैं: हर endpoint डोमेन ऑब्जेक्ट ढूँढता है, उन्हें कॉल करता है, और एक प्रतिनिधित्व serialize करता है।

## संबंधित पैटर्न

- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): डेटा के वे बंडल जो facade भेजता और प्राप्त करता है; दोनों पैटर्न लगभग हमेशा साथ दिखते हैं।
- [फ़साड](../फ़साड/): एक सबसिस्टम के लिए एक सरल इंटरफ़ेस का सामान्य GoF पैटर्न, वितरण पर ध्यान के बिना।
- [सर्विस लेयर](../सर्विस-लेयर/): एप्लिकेशन ऑपरेशन परिभाषित करती है और लॉजिक का समन्वय करती है; एक remote facade अक्सर उसके ऊपर बैठता है।
- [API गेटवे](../api-गेटवे/): एक अलग किनारा घटक जो एक एप्लिकेशन के ऑब्जेक्ट के बजाय कई सर्विस के सामने होता है।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): हर क्लाइंट-टाइप के लिए एक backend, उपयोगी जब एक facade अलग होते क्लाइंट की सेवा नहीं कर सकता।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): कई सर्विस की कॉल को एक में जोड़ता है, एक सर्विस के अंदर के बजाय gateway पर।
- [डोमेन मॉडल](../डोमेन-मॉडल/): वह सूक्ष्म ऑब्जेक्ट मॉडल जिसकी facade बातूनी दूरस्थ उपयोग से रक्षा करता है।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): facade दूरस्थ प्रस्तुति और एप्लिकेशन के बीच की सीमा चिह्नित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 7, “Distribution Strategies”, और अध्याय 15, “Distribution Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Remote Facade”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Martin Fowler, “Microservices and the First Law of Distributed Objects”, martinfowler.com, 2014। <https://martinfowler.com/articles/distributed-objects-microservices.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003।
- Oracle, “Core J2EE Patterns: Session Facade”। <https://www.oracle.com/java/technologies/session-facade.html>
- Jim Waldo, Geoff Wyant, Ann Wollrath और Sam Kendall, “A Note on Distributed Computing”, Sun Microsystems Laboratories, Technical Report SMLI TR-94-29, 1994।
- Microsoft, “Chatty I/O antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Martin Fowler, “Data Transfer Object”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Wikipedia, “Fallacies of distributed computing”। <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
