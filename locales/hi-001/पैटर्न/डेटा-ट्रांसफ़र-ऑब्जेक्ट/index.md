---
title: डेटा ट्रांसफ़र ऑब्जेक्ट
slug: डेटा-ट्रांसफ़र-ऑब्जेक्ट
category: enterprise-application
kind: pattern
summary: प्रोसेस के बीच डेटा को एक सादे, serialize योग्य ऑब्जेक्ट में ले जाएँ ताकि एक दूरस्थ कॉलर को एक अकेली कॉल में वह सब मिले जिसकी उसे ज़रूरत है।
aliases:
  - डेटा ट्रांसफ़र ऑब्जेक्ट
  - स्थानांतरण ऑब्जेक्ट
  - DTO
  - Transfer Object
tags:
  - poeaa
  - distribution
  - serialization
  - api-design
related:
  - रिमोट-फ़साड
  - सर्विस-लेयर
  - वैल्यू-ऑब्जेक्ट
  - मैपर
  - डेटा-मैपर
  - एंटी-करप्शन-लेयर
  - डोमेन-मॉडल
  - api-गेटवे
---
# डेटा ट्रांसफ़र ऑब्जेक्ट

## सारांश

एक Data Transfer Object (DTO) एक सरल ऑब्जेक्ट है जो एक दूरस्थ कॉल का डेटा रखता है, उसे तार फ़ॉर्मेट में अंदर और बाहर लाने के अलावा कोई व्यवहार नहीं। एक दूरस्थ सर्विस से तीन round trips में एक ग्राहक का नाम, फिर उनका पता, फिर उनके पिछले पाँच ऑर्डर माँगने के बजाय, आप एक बार माँगते हैं और एक ऑब्जेक्ट वापस पाते हैं जो यह सब रखता है। कोड का एक अलग टुकड़ा, आमतौर पर assembler कहा जाता है, आपके डोमेन ऑब्जेक्ट और DTO के बीच डेटा कॉपी करता है, ताकि किसी भी पक्ष को दूसरे का आकार न जानना पड़े।

## अन्य नाम

DTO। *Core J2EE Patterns* इसे ट्रांसफ़र ऑब्जेक्ट कहती है; उसके पहले संस्करण ने Value Object नाम उपयोग किया, जिसने असंबंधित [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) पैटर्न के साथ वर्षों का भ्रम पैदा किया, और दूसरे संस्करण ने इसका नाम बदल दिया।

## उद्देश्य

एक इंटरैक्शन के डेटा को एक अकेले serialize योग्य ऑब्जेक्ट में बाँधकर एक प्रोसेस सीमा के पार कॉल की संख्या कम करें, और उस डेटा के आकार को किसी भी पक्ष के आंतरिक मॉडल से स्वतंत्र रखें।

## समस्या

एक समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/) वाली एक ऑर्डर प्रबंधन सर्विस की कल्पना करें: एक `Order` `OrderLine` ऑब्जेक्ट रखता है, हर पंक्ति एक `Product` की ओर इशारा करती है, ऑर्डर एक `Customer` को रेफ़र करता है, और ग्राहक के पास एक `ShippingAddress` है। प्रोसेस के अंदर, उस ग्राफ़ में नेविगेट करना सस्ता है। आप `order.customer.address.city` कॉल करते हैं और उत्तर नैनोसेकंड में वापस आता है।

अब एक मोबाइल ऐप को एक ऑर्डर स्क्रीन चाहिए। अगर सर्वर उन ऑब्जेक्ट को एक [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) इंटरफ़ेस पर एक-एक getter करके उजागर करता है, तो ऐप ऑर्डर के लिए एक कॉल, ग्राहक के लिए एक, पते के लिए एक, और प्रोडक्ट नामों के लिए हर पंक्ति पर एक कॉल करता है। 200 ms latency वाले एक फ़ोन पर, एक दस-पंक्ति ऑर्डर render होने में कई सेकंड लगते हैं। यह बातूनी इंटरफ़ेस समस्या है, और यह [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) में से एक का सीधा परिणाम है: latency शून्य नहीं है।

उल्टा शॉर्टकट उतना ही बुरा है। अगर सर्वर `Order` एंटिटी को सीधे serialize करता है, तो response आंतरिक फ़ील्ड (लागत मूल्य, धोखाधड़ी स्कोर, आपूर्तिकर्ता का आंतरिक SKU) रिसाता है, ऐसे ऑब्जेक्ट ग्राफ़ खींचता है जो क्लाइंट ने कभी नहीं माँगे, चक्रीय रेफ़रेंस पर विफल हो सकता है, और हर क्लाइंट को वर्तमान डेटाबेस स्कीमा से जोड़ता है। एक कॉलम का नाम बदलें और मोबाइल ऐप टूट जाता है।

## संदर्भ और प्रभावी कारक

- **round trips महँगे हैं।** एक दूरस्थ कॉल की लागत मिलीसेकंड है; एक स्थानीय कॉल की नैनोसेकंड। इंटरफ़ेस जो प्रोसेस में ठीक हैं, नेटवर्क पर अनुपयोगी हो जाते हैं।
- **डोमेन ऑब्जेक्ट जानबूझकर सूक्ष्म हैं।** अच्छा ऑब्जेक्ट डिज़ाइन केंद्रित व्यवहार वाले छोटे ऑब्जेक्ट को प्राथमिकता देता है, जो एक नेटवर्क कॉल के लिए ठीक ग़लत आकार है।
- **serialization को सादा डेटा चाहिए।** व्यवहार, lazy-loaded संबंध, डेटाबेस handles, और चक्र अच्छी तरह यात्रा नहीं करते।
- **क्लाइंट और सर्वर अलग गति से विकसित होते हैं।** एक प्रकाशित अनुबंध को स्थिर रहना होगा जबकि आंतरिक मॉडल बदलता रहता है।
- **उजागर करना एक सुरक्षा चिंता है।** जो कुछ भी आप serialize करते हैं, कोई पढ़ सकता है। फ़ील्ड जानबूझकर शामिल किए जाने चाहिए, संयोग से नहीं।
- **मैपिंग प्रयास लेती है।** हर DTO को भरने के लिए कोड और पढ़ने के लिए कोड चाहिए, और उस कोड को दोनों पक्षों के साथ क़दम में रखना होगा।

## समाधान

एक क्लास या टाइप परिभाषित करें जिसका एकमात्र काम एक इंटरैक्शन के डेटा को सीमा के पार ले जाना है। यह फ़ील्ड रखता है, संभवतः नेस्टेड DTOs या उनके ऐरे, और कुछ नहीं: कोई बिज़नेस नियम नहीं, live डोमेन ऑब्जेक्ट के कोई रेफ़रेंस नहीं, कोई डेटाबेस पहुँच नहीं। यह इस के चारों ओर डिज़ाइन किया गया है कि कॉलर को एक use case के लिए क्या चाहिए, इसलिए यह आमतौर पर किसी भी अकेले डोमेन ऑब्जेक्ट से मोटा है और अक्सर उनमें से कई को समतल करता है।

प्रतिभागी हैं:

- **Data Transfer Object**: एक सादी, serialize योग्य संरचना। यह अक्सर बनने के बाद अपरिवर्तनीय है।
- **Assembler**: कोड जो डोमेन ऑब्जेक्ट से एक DTO बनाता है और, आने वाले डेटा के लिए, एक DTO को डोमेन पर लागू करता है। Fowler assembler को एक [मैपर](../मैपर/) के रूप में वर्णित करते हैं, डोमेन मॉडल और DTO को एक-दूसरे से अनजान रखते हुए।
- **[रिमोट फ़साड](../रिमोट-फ़साड/)**: मोटे दानेदार दूरस्थ इंटरफ़ेस जो DTOs स्वीकार करता और लौटाता है, फिर डोमेन या एक [सर्विस लेयर](../सर्विस-लेयर/) को सौंपता है।
- **Serializer**: वह कोड (JSON, Protocol Buffers, XML) जो DTO को bytes में और वापस बदलता है।

मुख्य चाल अलगाव है। डोमेन मॉडल सूक्ष्म और व्यवहार-समृद्ध होने के लिए स्वतंत्र है; DTO समतल और स्थिर होने के लिए स्वतंत्र है; assembler अंतर को सोखता है।

## संरचना

```mermaid
flowchart LR
    Client -- "1 call: getOrder(id)" --> Facade[Remote Facade]
    Facade --> Assembler
    Assembler -- reads --> Order
    Order --> Customer
    Order --> OrderLine
    OrderLine --> Product
    Assembler -- builds --> DTO[OrderDetailsDto]
    Facade -- "serialized DTO" --> Client
```

क्लाइंट एक कॉल करता है। remote facade ऑर्डर लोड करता है, assembler से एक `OrderDetailsDto` बनाने को कहता है, और उसे लौटाता है। assembler एकमात्र कोड है जो डोमेन ऑब्जेक्ट और DTO दोनों को देखता है। facade के दाईं ओर सब कुछ स्वतंत्र रूप से पुनर्गठित किया जा सकता है जब तक assembler अब भी वही DTO पैदा करता है।

## उदाहरण

एक ऑर्डर सर्विस एक स्टोरफ़्रंट को ऑर्डर विवरण उजागर करती है और पता बदलाव स्वीकार करती है। डोमेन ऑब्जेक्ट आंतरिक रहते हैं; DTOs प्रकाशित अनुबंध हैं।

```typescript
// Domain model (internal; never serialized directly)
class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly costPriceCents: number, // confidential
  ) {}
}

class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPriceCents: number) {}
  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class Address {
  constructor(readonly street: string, readonly city: string, readonly postalCode: string, readonly country: string) {}
}

class Customer {
  constructor(readonly id: string, readonly name: string, public address: Address, readonly riskScore: number) {}
}

class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: OrderLine[],
    readonly placedAt: Date,
    private status: "placed" | "shipped" | "canceled" = "placed",
  ) {}
  get statusLabel() { return this.status; }
  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.totalCents, 0);
  }
  changeShippingAddress(address: Address): void {
    if (this.status !== "placed") throw new Error(`Order ${this.id} is already ${this.status}`);
    this.customer.address = address;
  }
}

// Data Transfer Objects (the published contract)
export interface OrderLineDto {
  readonly sku: string;
  readonly productName: string;
  readonly quantity: number;
  readonly lineTotalCents: number;
}

export interface OrderDetailsDto {
  readonly orderId: string;
  readonly customerName: string;
  readonly shipTo: string;
  readonly status: string;
  readonly placedAt: string; // ISO 8601, not a Date, so it survives JSON
  readonly totalCents: number;
  readonly lines: readonly OrderLineDto[];
}

export interface ChangeAddressDto {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

// Assembler: the only code that knows both shapes
export const orderAssembler = {
  toDetails(order: Order): OrderDetailsDto {
    const a = order.customer.address;
    return {
      orderId: order.id,
      customerName: order.customer.name,
      shipTo: `${a.street}, ${a.postalCode} ${a.city}, ${a.country}`,
      status: order.statusLabel,
      placedAt: order.placedAt.toISOString(),
      totalCents: order.totalCents,
      lines: order.lines.map((line) => ({
        sku: line.product.sku,
        productName: line.product.name,
        quantity: line.quantity,
        lineTotalCents: line.totalCents,
      })),
    };
  },

  parseChangeAddress(input: unknown): ChangeAddressDto {
    if (typeof input !== "object" || input === null) throw new TypeError("Expected an object");
    const record = input as Record<string, unknown>;
    const field = (name: keyof ChangeAddressDto): string => {
      const value = record[name];
      if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${name} is required`);
      return value.trim();
    };
    return { street: field("street"), city: field("city"), postalCode: field("postalCode"), country: field("country") };
  },

  toAddress(dto: ChangeAddressDto): Address {
    return new Address(dto.street, dto.city, dto.postalCode, dto.country.toUpperCase());
  },
};

// Remote facade: coarse-grained, speaks only DTOs
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

export class OrderFacade {
  constructor(private readonly orders: OrderRepository) {}

  async getOrderDetails(orderId: string): Promise<OrderDetailsDto> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    return orderAssembler.toDetails(order);
  }

  async changeShippingAddress(orderId: string, body: unknown): Promise<OrderDetailsDto> {
    const dto = orderAssembler.parseChangeAddress(body);
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.changeShippingAddress(orderAssembler.toAddress(dto));
    await this.orders.save(order);
    return orderAssembler.toDetails(order);
  }
}
```

इसे एक HTTP handler से उपयोग करना एक पतला आवरण है। एक अनुरोध वह सब लौटाता है जो ऑर्डर स्क्रीन को चाहिए, और एक लेखन अपडेट किया view लौटाता है ताकि क्लाइंट को दूसरी कॉल की ज़रूरत न हो:

```typescript
const facade = new OrderFacade(orderRepository);

async function handleGetOrder(orderId: string): Promise<Response> {
  const dto = await facade.getOrderDetails(orderId);
  return Response.json(dto);
}

async function handleChangeAddress(orderId: string, request: Request): Promise<Response> {
  try {
    const dto = await facade.changeShippingAddress(orderId, await request.json());
    return Response.json(dto);
  } catch (error) {
    if (error instanceof TypeError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

declare const orderRepository: OrderRepository;
```

देखें कि response से क्या ग़ायब है: प्रोडक्ट का लागत मूल्य और ग्राहक का जोखिम स्कोर कभी assembler के आउटपुट तक नहीं पहुँचते, इसलिए वे रिस नहीं सकते। तिथि स्पष्ट रूप से एक string में बदली जाती है, इसलिए अनुबंध इस पर निर्भर नहीं कि एक serializer `Date` को कैसे संभालता है। और आने वाला डेटा किसी भी डोमेन ऑब्जेक्ट के देखने से पहले, किनारे पर एक DTO में parse होता है।

## कब उपयोग करें

- एक क्लाइंट आपके कोड को एक प्रोसेस या नेटवर्क सीमा के पार कॉल करता है और अन्यथा कई सूक्ष्म कॉल की ज़रूरत होगी।
- आप एक API प्रकाशित करते हैं जिसका अनुबंध स्थिर रहना चाहिए जबकि आंतरिक मॉडल बदलता है।
- आंतरिक मॉडल में ऐसे फ़ील्ड हैं जिन्हें कभी प्रोसेस नहीं छोड़ना चाहिए (secrets, आंतरिक आइडेंटिफ़ायर, लागतें, स्कोर)।
- डोमेन ऑब्जेक्ट lazy संबंध, चक्र, या व्यवहार रखते हैं जिन्हें serialize नहीं किया जा सकता या नहीं किया जाना चाहिए।
- अलग क्लाइंट को एक ही डेटा के अलग views चाहिए (एक सूची पंक्ति, एक विवरण स्क्रीन, एक निर्यात), हर एक अपने उद्देश्य के लिए आकार दिया गया।
- आपको बाहर से आने वाले डेटा को डोमेन छूने से पहले सत्यापित और सामान्य करने के लिए एक स्पष्ट जगह चाहिए।

## कब उपयोग न करें

- एक अकेले प्रोसेस के अंदर परतों के बीच, जहाँ कॉल सस्ती हैं। Fowler का “LocalDTO” नोट तर्क देता है कि स्थानीय रूप से DTOs में मैप करना थोड़े लाभ के साथ लागत जोड़ता है; इसके बजाय डोमेन ऑब्जेक्ट या एक read model पास करें।
- जब “DTO” एक डेटाबेस पंक्ति की फ़ील्ड-दर-फ़ील्ड कॉपी होगी जिसे आप डोमेन मॉडल के रूप में भी उजागर करते हैं। आपके पास एक आकार की दो कॉपियाँ और एक मैपिंग परत है जो कुछ नहीं करती।
- एक छोटे आंतरिक टूल में जहाँ क्लाइंट और सर्वर एक साथ deploy होते हैं और एक टीम के स्वामित्व में हैं, और एक साझा टाइप सरल है।
- बिज़नेस लॉजिक रखने की जगह के रूप में। एक बार एक DTO में नियम लागू करने वाली मेथड उगती हैं, तो वह एक दूसरा, कमज़ोर डोमेन मॉडल बन गया है।
- जब एक क्वेरी-आकार का इंटरफ़ेस (उदाहरण के लिए GraphQL) पहले से हर क्लाइंट को ठीक वे फ़ील्ड चुनने देता है जिनकी उसे ज़रूरत है, और resolvers assembler के रूप में कार्य करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कई round trips को एक में बदलता है, latency को नाटकीय रूप से घटाता है | टाइप का एक समानांतर समूह जोड़ता है जिसे बनाए रखना होगा |
| प्रकाशित अनुबंध को आंतरिक मॉडल से अलग करता है | assembler कोड दोहराव वाला है और सूक्ष्म रूप से ग़लत करना आसान है |
| ठीक नियंत्रित करता है कि कौन से फ़ील्ड प्रोसेस छोड़ते हैं | मोटे DTOs ऐसा डेटा ले जा सकते हैं जिसे कुछ कॉलर कभी उपयोग नहीं करते |
| आने वाले डेटा को सत्यापित और सामान्य करने की एक जगह देता है | एक व्यापक रूप से उपयोग होने वाले DTO को वर्ज़न करना धीमा है और सावधानी चाहिए |
| साफ़ serialize होता है: कोई व्यवहार, चक्र, या lazy loading नहीं | टीमों को एक anemic, DTO-आकार के डोमेन मॉडल की ओर ललचाता है |

केंद्रीय तनाव coupling बनाम दोहराव है। डोमेन ऑब्जेक्ट को सीधे उजागर करना टाइप का एक दूसरा समूह लिखने और बनाए रखने से बचाता है, लेकिन यह आपके क्लाइंट को आपके आंतरिक भाग से जोड़ देता है। DTOs उस coupling को काटते हैं और आपको एक स्थिर अनुबंध ख़रीदते हैं, उस मैपिंग कोड की क़ीमत पर जो हर फ़ील्ड के साथ बढ़ता है। सही उत्तर इस पर निर्भर है कि क्लाइंट का मालिक कौन है: अगर कोई दूसरी टीम, दूसरी कंपनी, या एक मोबाइल ऐप जिसे उपयोगकर्ता अपने समय पर अपडेट करते हैं, आपका डेटा उपभोग करता है, तो DTO की क़ीमत चुकाएँ। अगर क्लाइंट सर्वर के साथ उसी deployment में ship होता है, तो दोहराव अपनी क़ीमत नहीं कमा सकता।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **DTOs हर use case के लिए डिज़ाइन करें, हर एंटिटी के लिए नहीं।** एक सूची के लिए `OrderSummaryDto` और एक विवरण स्क्रीन के लिए `OrderDetailsDto` सब कुछ वैकल्पिक वाले एक विशाल `OrderDto` से बेहतर है।
- **उन्हें सादा रखें।** फ़ील्ड, नेस्टेड DTOs, ऐरे, और primitives। तिथियों, पैसे, और enumerations को स्पष्ट रूप से प्रस्तुत करें (ISO strings, एक मुद्रा कोड के साथ integer सेंट, string literals)।
- **आने पर सत्यापित करें।** एक आने वाले DTO को अविश्वसनीय इनपुट मानें। एक स्कीमा लाइब्रेरी या `parseChangeAddress` जैसा एक हाथ से लिखा parser सीमा पर आता है।
- **reflection पर स्पष्ट मैपिंग को प्राथमिकता दें।** जनरेट किए या reflection-आधारित mappers टाइपिंग बचाते हैं लेकिन छिपाते हैं कि कौन से फ़ील्ड सीमा पार करते हैं। अगर आप एक उपयोग करते हैं, तो टेस्ट करें कि गोपनीय फ़ील्ड अनुपस्थित हैं।
- **जानबूझकर वर्ज़न करें।** स्वतंत्र रूप से फ़ील्ड जोड़ें, कभी एक का पुनः उद्देश्य न करें, और हटाने को breaking changes मानें। क्लाइंट पक्ष पर सहनशील पाठक योगात्मक बदलावों को सुरक्षित बनाते हैं।
- **assembler को टेस्ट करें।** एक round-trip टेस्ट (डोमेन से DTO और जहाँ लागू हो वापस) और serialize किए रूप का एक snapshot आकस्मिक अनुबंध बदलाव पकड़ते हैं।
- **Value Object के साथ सीमा पर नज़र रखें।** एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) की मान से पहचान और वास्तविक व्यवहार (`Money.add`) है। एक DTO में कोई भी नहीं; यह परिवहन के लिए डेटा का एक थैला है।

## ज्ञात उपयोग

- Sun के *Core J2EE Patterns* कैटलॉग ने Enterprise JavaBeans entity beans पर सूक्ष्म दूरस्थ कॉल से बचने के लिए Transfer Object को बढ़ावा दिया।
- Microsoft के ASP.NET Web API tutorials में एक “Create Data Transfer Objects (DTOs)” क़दम शामिल है जो over-posting और चक्रीय रेफ़रेंस से बचने के लिए Entity Framework entities को DTOs से मैप करता है।
- gRPC सर्विस में Protocol Buffers संदेश टाइप एक स्कीमा से जनरेट किए DTOs हैं।
- Java मैपिंग लाइब्रेरी जैसे MapStruct, और .NET के लिए AutoMapper, मुख्य रूप से DTO assemblers जनरेट करने के लिए मौजूद हैं।

## संबंधित पैटर्न

- [रिमोट फ़साड](../रिमोट-फ़साड/): मोटे दानेदार इंटरफ़ेस जो DTOs भेजता और प्राप्त करता है; दोनों पैटर्न लगभग हमेशा एक साथ उपयोग होते हैं।
- [सर्विस लेयर](../सर्विस-लेयर/): अक्सर वह परत जिसके ऑपरेशन remote facade उजागर करता है और जिसके परिणाम DTOs बनते हैं।
- [मैपर](../मैपर/): उस assembler के पीछे का सामान्य पैटर्न जो डोमेन ऑब्जेक्ट और DTOs के बीच डेटा कॉपी करता है।
- [डेटा मैपर](../डेटा-मैपर/): डोमेन ऑब्जेक्ट को डेटाबेस पंक्तियों से मैप करता है; assembler तार फ़ॉर्मेट के लिए वही काम करता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): मान से तुलना की जाने वाली एक छोटी अपरिवर्तनीय डोमेन अवधारणा; पुराने J2EE नामकरण के कारण अक्सर DTO से भ्रमित।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): दूसरे सिस्टम के DTOs को आपके मॉडल में अनुवाद करती है ताकि उनका आकार आपके कोड में न फैले।
- [डोमेन मॉडल](../डोमेन-मॉडल/): वह सूक्ष्म मॉडल जिसे एक DTO दूरस्थ कॉलर से बचाता है।
- [API गेटवे](../api-गेटवे/): एक क्लाइंट के लिए कई सर्विस के DTOs को एक response में समेकित कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 15, “Distribution Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Data Transfer Object”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Martin Fowler, “LocalDTO”, martinfowler.com। <https://martinfowler.com/bliki/LocalDTO.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003। <https://www.informit.com/store/core-j2ee-patterns-best-practices-and-design-strategies-9780131422469>
- Oracle, “Core J2EE Patterns: Transfer Object”। <https://www.oracle.com/java/technologies/transfer-object.html>
- Microsoft, “Create Data Transfer Objects (DTOs)”, ASP.NET Web API दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/aspnet/web-api/overview/data/using-web-api-with-entity-framework/part-5>
- Microsoft, “Web API design best practices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia, “Data transfer object”। <https://en.wikipedia.org/wiki/Data_transfer_object>
