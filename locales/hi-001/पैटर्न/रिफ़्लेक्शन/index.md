---
title: रिफ़्लेक्शन
slug: रिफ़्लेक्शन
category: architecture
kind: pattern
summary: एक सिस्टम को एक मेटा स्तर में बाँटें जो उसकी अपनी संरचना और व्यवहार का वर्णन करता है और एक आधार स्तर में जो उस वर्णन से परामर्श करता है, ताकि सिस्टम एक परिभाषित प्रोटोकॉल के ज़रिए रन टाइम पर स्वयं को बदल सके।
aliases:
  - रिफ़्लेक्शन
  - खुला कार्यान्वयन
  - मेटा-स्तरीय आर्किटेक्चर
  - Open Implementation
  - Meta-Level Architecture
tags:
  - posa
  - adaptability
  - metaprogramming
  - metaobject-protocol
related:
  - मेटाडेटा-मैपिंग
  - माइक्रोकर्नेल-आर्किटेक्चर
  - इंटरसेप्टर
  - प्रॉक्सी
  - टाइप-ऑब्जेक्ट
  - कंपोनेंट-कॉन्फ़िगरेटर
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - रिफ़्लेक्शन-एजेंट
---
# रिफ़्लेक्शन

## सारांश

Reflection आर्किटेक्चरल पैटर्न एक एप्लिकेशन को दो में बाँटता है। मेटा स्तर metaobjects रखता है जो सिस्टम के चुने हुए पहलुओं का वर्णन करते हैं, जैसे टाइप संरचनाएँ, कॉल व्यवहार, या स्थायित्व नियम। आधार स्तर एप्लिकेशन लॉजिक रखता है और उन पहलुओं को हार्ड-कोड करने के बजाय उन metaobjects से परामर्श करके अपना काम करता है। एक metaobject protocol (MOP) वह नियंत्रित इंटरफ़ेस है जिसके ज़रिए आप आधार-स्तरीय कोड संपादित किए बिना metaobjects, और इसलिए चलते सिस्टम का व्यवहार, बदलते हैं।

## अन्य नाम

Open Implementation, Meta-Level Architecture। यह प्रविष्टि POSA1 आर्किटेक्चरल पैटर्न है। यह एक भाषा फ़ीचर के रूप में [reflective programming](https://en.wikipedia.org/wiki/Reflective_programming) से संबंधित, और उससे अलग, है (जिसका यह अक्सर उपयोग करता है), और इसका बड़े भाषा मॉडल के लिए [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/) पैटर्न से कोई लेना-देना नहीं, जहाँ एक मॉडल अपने आउटपुट की आलोचना करता है।

## उद्देश्य

एक सॉफ़्टवेयर सिस्टम की संरचना और व्यवहार को गतिशील रूप से बदलने का एक तंत्र दें। सिस्टम के चुने हुए पहलुओं को आत्म-जागरूक और एक सुपरिभाषित इंटरफ़ेस के ज़रिए संशोधन योग्य बनाएँ, ताकि सिस्टम पुनः कंपाइल या पूरे कोड में बिखरे संपादनों के बिना नई आवश्यकताओं के अनुकूल हो सके।

## समस्या

बहुत अलग सामान के रिटेलरों को बेचे जाने वाले एक इन्वेंटरी प्रबंधन प्रोडक्ट की कल्पना करें। एक पुस्तक विक्रेता एक checksum नियम के साथ एक ISBN फ़ील्ड चाहता है। एक किराना विक्रेता एक नाशवान फ़्लैग, एक best-before दिनांक, और एक नियम चाहता है कि नाशवान वस्तुएँ उसके बिना स्टॉक नहीं की जा सकतीं। एक इलेक्ट्रॉनिक्स दुकान सीरियल नंबर चाहती है, और चाहती है कि एक उच्च-मूल्य वस्तु की क़ीमत में हर बदलाव एक ऑडिट लॉग में लिखा जाए।

अगर उनमें से हर एक कोड है, तो हर नए ग्राहक का मतलब एक कोड बदलाव, एक रिलीज़, और एक माइग्रेशन है। प्रोडक्ट टीम ने सबक्लासिंग (`BookProduct`, `GroceryProduct`) आज़माई और संयोजनों में डूब गई। उन्होंने एक मुक्त-रूप JSON कॉलम आज़माया और सत्यापन पूरी तरह खो दिया। सत्यापन, सीरियलाइज़ेशन, ऑडिट, और एडिट-फ़ॉर्म कोड को हर एक को जानना था कि एक प्रोडक्ट के कौन-से फ़ील्ड हैं, इसलिए हर एक ने उस ज्ञान की अपनी कॉपी रखी, और कॉपियाँ अलग भटक गईं।

सिस्टम को जो चाहिए वह है एक जगह जो एक प्रोडक्ट की संरचना और उसके आसपास की नीतियों का वर्णन करे, सामान्य कोड के लिए उस वर्णन को पढ़ने का एक तरीका, और सिस्टम चलते हुए उसे बदलने का एक सुरक्षित तरीका।

## संदर्भ और प्रभावी कारक

- **आवश्यकताएँ अनुमानित आयामों में बदलती हैं।** फ़ील्ड, सत्यापन नियम, और क्रॉस-कटिंग नीतियाँ प्रति ग्राहक या समय के साथ भिन्न होती हैं; कोर वर्कफ़्लो नहीं।
- **बदलावों के लिए एक रिलीज़ की ज़रूरत नहीं होनी चाहिए।** प्रशासकों या टेनेंट द्वारा कॉन्फ़िगरेशन एक बिक्री बिंदु है।
- **कोड के कई टुकड़ों को एक ही ज्ञान चाहिए।** सत्यापन, भंडारण, यूज़र इंटरफ़ेस, और ऑडिटिंग सभी पूछते हैं “यह टाइप कैसा दिखता है?”
- **सिस्टम बदलना सुरक्षित रहना चाहिए।** रन टाइम पर अप्रतिबंधित संशोधन डेटा दूषित कर सकता है या invariants तोड़ सकता है।
- **अप्रत्यक्षता प्रदर्शन और स्पष्टता की लागत लेती है।** एक metaobject से पूछने वाला कोड कि क्या करना है, बस उसे करने वाले कोड से धीमा और पढ़ने में कठिन है।
- **सब कुछ बदलने योग्य नहीं होना चाहिए।** आप जितना अधिक खोलते हैं, सिस्टम के बारे में तर्क करना उतना कठिन होता है।

## समाधान

सिस्टम के परिवर्तनशील पहलुओं को डेटा के रूप में स्पष्ट करें, और स्थिर हिस्सों को उस डेटा की व्याख्या करने के लिए बनाएँ।

प्रतिभागी ये हैं:

- **मेटा स्तर**: metaobjects का एक समूह। हर एक सिस्टम के एक पहलू के बारे में सूचना समाहित करता है: एक टाइप की संरचना, एक फ़ंक्शन का कॉल व्यवहार, एक स्थायित्व मैपिंग, एक ट्रांज़ैक्शन नीति। मिलकर वे सिस्टम को अपना एक मॉडल देते हैं, एक प्रक्रिया जिसे कभी-कभी reification कहा जाता है।
- **आधार स्तर**: एप्लिकेशन लॉजिक। यह metaobjects के विरुद्ध लिखा जाता है, इसलिए इसका व्यवहार उसका अनुसरण करता है जो वे वर्तमान में कहते हैं। सामान्य सत्यापन कोड टाइप metaobject से पूछता है कि कौन-से फ़ील्ड मौजूद हैं; इनवोकेशन परत व्यवहार metaobject से पूछती है कि एक कॉल का ऑडिट करना है या नहीं।
- **Metaobject protocol (MOP)**: metaobjects का निरीक्षण करने और उन्हें बदलने का इंटरफ़ेस। यह मेटा स्तर को संशोधित करने का एकमात्र तरीका है, और यह लागू करने से पहले जाँचता है कि हर बदलाव सुसंगत है, फिर पुराने आकार पर निर्भर हर चीज़ को सूचित करता है।

दो प्रकार के reflection आमतौर पर साथ दिखते हैं। **संरचनात्मक reflection** वर्णन करता है कि चीज़ें क्या हैं (टाइप, फ़ील्ड, संबंध)। **व्यवहारात्मक reflection** वर्णन करता है कि चीज़ें कैसे होती हैं (मेथड इनवोकेशन, स्थायित्व, शेड्यूलिंग)। “metaobject protocol” शब्द Common Lisp Object System से आता है, जहाँ Gregor Kiczales और सहयोगियों ने प्रोग्रामरों को यह बदलने दिया कि क्लास और मेथड डिस्पैच स्वयं कैसे काम करते हैं; [metaobject protocol](https://en.wikipedia.org/wiki/Metaobject_protocol) देखें।

## संरचना

```mermaid
flowchart TB
    Admin[Administrator or tenant setup] -->|change requests| MOP
    subgraph Meta["Meta level"]
        MOP[Metaobject protocol] --> TypeMeta[Type metaobjects]
        MOP --> CallMeta[Invocation metaobjects]
    end
    subgraph Base["Base level"]
        Validator[Generic validator] --> TypeMeta
        Store[Product store] --> TypeMeta
        Proxy[Service proxy] --> CallMeta
        Proxy --> Service[Inventory service]
    end
```

प्रशासक कभी आधार-स्तरीय कोड या metaobjects को सीधे नहीं छूते; वे MOP से होकर जाते हैं, जो बदलाव सत्यापित करता है और एक वर्ज़न बढ़ाता है। आधार-स्तरीय कंपोनेंट हर ऑपरेशन पर वर्तमान metaobjects पढ़ते हैं। क्योंकि वैलिडेटर और स्टोर एक ही टाइप metaobject पढ़ते हैं, वे इस पर असहमत नहीं हो सकते कि एक प्रोडक्ट कैसा दिखता है। सर्विस प्रॉक्सी यह तय करने के लिए इनवोकेशन metaobject पढ़ता है कि कौन-सी नीतियाँ (उदाहरण के लिए ऑडिट) हर कॉल को लपेटती हैं।

## उदाहरण

मेटा स्तर प्रोडक्ट टाइप और प्रति-ऑपरेशन नीतियों का वर्णन करता है। MOP एकमात्र लेखक है।

```typescript
type FieldKind = "string" | "number" | "boolean" | "date";

interface FieldMeta {
  readonly name: string;
  readonly kind: FieldKind;
  readonly required: boolean;
  readonly check?: (value: unknown, record: Readonly<Record<string, unknown>>) => string | undefined;
}

interface TypeMeta {
  readonly typeName: string;
  readonly version: number;
  readonly fields: ReadonlyMap<string, FieldMeta>;
}

interface InvocationMeta {
  audited: boolean;
}

type MetaListener = (typeName: string, version: number) => void;

class MetaObjectProtocol {
  private readonly types = new Map<string, TypeMeta>();
  private readonly invocations = new Map<string, InvocationMeta>();
  private readonly listeners: MetaListener[] = [];

  defineType(typeName: string, fields: FieldMeta[]): void {
    if (this.types.has(typeName)) throw new Error(`Type ${typeName} already defined`);
    this.commit({ typeName, version: 1, fields: new Map(fields.map((f) => [f.name, f])) });
  }

  addField(typeName: string, field: FieldMeta): void {
    const current = this.type(typeName);
    if (current.fields.has(field.name)) throw new Error(`${typeName}.${field.name} exists`);
    // A new required field would invalidate stored records, so the MOP refuses it.
    if (field.required) throw new Error("New fields must be optional; backfill, then tighten");
    this.commit({ ...current, version: current.version + 1, fields: new Map([...current.fields, [field.name, field]]) });
  }

  setInvocationPolicy(operation: string, policy: InvocationMeta): void {
    this.invocations.set(operation, { ...policy });
  }

  type(typeName: string): TypeMeta {
    const meta = this.types.get(typeName);
    if (!meta) throw new Error(`Unknown type ${typeName}`);
    return meta;
  }

  invocation(operation: string): InvocationMeta {
    return this.invocations.get(operation) ?? { audited: false };
  }

  onChange(listener: MetaListener): void {
    this.listeners.push(listener);
  }

  private commit(meta: TypeMeta): void {
    this.types.set(meta.typeName, meta);
    for (const listener of this.listeners) listener(meta.typeName, meta.version);
  }
}
```

आधार स्तर कभी एक प्रोडक्ट फ़ील्ड का नाम नहीं लेता। यह metaobjects से पूछता है।

```typescript
type ProductRecord = Record<string, unknown> & { sku: string };

function validate(meta: TypeMeta, record: Readonly<Record<string, unknown>>): string[] {
  const errors: string[] = [];
  for (const field of meta.fields.values()) {
    const value = record[field.name];
    if (value === undefined || value === null) {
      if (field.required) errors.push(`${field.name} is required`);
      continue;
    }
    const ok =
      field.kind === "date" ? value instanceof Date && !Number.isNaN(value.getTime()) : typeof value === field.kind;
    if (!ok) errors.push(`${field.name} must be a ${field.kind}`);
    else {
      const problem = field.check?.(value, record);
      if (problem) errors.push(`${field.name}: ${problem}`);
    }
  }
  for (const key of Object.keys(record)) if (!meta.fields.has(key)) errors.push(`unknown field ${key}`);
  return errors;
}

class InventoryService {
  private readonly products = new Map<string, ProductRecord>();
  constructor(private readonly mop: MetaObjectProtocol) {}

  saveProduct(typeName: string, record: ProductRecord): void {
    const errors = validate(this.mop.type(typeName), record);
    if (errors.length) throw new Error(`Invalid ${typeName}: ${errors.join("; ")}`);
    this.products.set(record.sku, { ...record });
  }

  setPrice(sku: string, priceCents: number): void {
    const product = this.products.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    product.priceCents = priceCents;
  }
}

// Behavioral reflection: a proxy consults invocation metaobjects on every call.
function reflective<T extends object>(target: T, serviceName: string, mop: MetaObjectProtocol, audit: (entry: string) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const member = Reflect.get(obj, prop, receiver);
      if (typeof member !== "function" || typeof prop !== "string") return member;
      return (...args: unknown[]) => {
        if (mop.invocation(`${serviceName}.${prop}`).audited) audit(`${serviceName}.${prop}(${JSON.stringify(args)})`);
        return member.apply(obj, args);
      };
    },
  });
}
```

यहाँ एक किराना विक्रेता का टेनेंट कॉन्फ़िगर किया जा रहा है और फिर रन टाइम पर बदला जा रहा है, बिना किसी कोड रिलीज़ के:

```typescript
const mop = new MetaObjectProtocol();
mop.onChange((type, version) => console.log(`schema ${type} is now v${version}; refresh edit forms`));

mop.defineType("Product", [
  { name: "sku", kind: "string", required: true },
  { name: "name", kind: "string", required: true },
  { name: "priceCents", kind: "number", required: true, check: (v) => ((v as number) < 0 ? "cannot be negative" : undefined) },
  { name: "perishable", kind: "boolean", required: false },
]);

const service = reflective(new InventoryService(mop), "inventory", mop, (entry) => console.log("AUDIT", entry));
service.saveProduct("Product", { sku: "MILK-1L", name: "Whole milk 1 L", priceCents: 129, perishable: true });

// Later, the grocer asks for best-before dates and price auditing.
mop.addField("Product", {
  name: "bestBefore",
  kind: "date",
  required: false,
  check: (_v, record) => (record.perishable === true ? undefined : "only perishable items have a best-before date"),
});
mop.setInvocationPolicy("inventory.setPrice", { audited: true });

service.saveProduct("Product", { sku: "EGG-12", name: "Eggs, dozen", priceCents: 349, perishable: true, bestBefore: new Date("2027-01-04") });
service.setPrice("EGG-12", 379); // logs: AUDIT inventory.setPrice(["EGG-12",379])
```

ध्यान दें कि MOP ने एक आवश्यक फ़ील्ड जोड़ने से इनकार किया। संगति की रक्षा प्रोटोकॉल का मुख्य काम है: यही एक reflective आर्किटेक्चर को एक परिवर्तनशील वैश्विक कॉन्फ़िगरेशन मैप से अलग करता है।

## कब उपयोग करें

- सिस्टम को प्रति टेनेंट या प्रति इंस्टॉलेशन नए टाइप, फ़ील्ड, या नीतियों के अनुकूल होना है, और आप अनुमान लगा सकते हैं कि कौन-से पहलू भिन्न होते हैं।
- कई सामान्य कंपोनेंट (सत्यापन, भंडारण, फ़ॉर्म, ऑडिट, निर्यात) को एक ही संरचनात्मक ज्ञान चाहिए और उन्हें सहमत रहना है।
- बदलाव रन टाइम पर, पुनः कंपाइल या फिर से डिप्लॉय किए बिना, प्रभावी होने चाहिए।
- आप एक फ़्रेमवर्क, प्लेटफ़ॉर्म, या टूल बना रहे हैं जिसके उपयोगकर्ता अपने टाइप परिभाषित करते हैं, जैसे एक object-relational mapper, एक फ़ॉर्म बिल्डर, या एक low-code प्रोडक्ट।

## कब उपयोग न करें

- भिन्नता छोटी और पहले से ज्ञात है। कुछ क्लास या एक [स्ट्रैटेजी](../स्ट्रैटेजी/) स्पष्ट और तेज़ हैं।
- आपकी टीम टूलिंग (स्कीमा एडिटर, माइग्रेशन जाँचें, वर्तमान metaobjects में दृश्यता) में निवेश नहीं कर सकती। उसके बिना, कोई नहीं जानता कि चलता सिस्टम क्या करता है।
- आप सब कुछ कॉन्फ़िगर योग्य बनाने को ललचाते हैं। यह [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) की ओर ले जाता है, एप्लिकेशन के भीतर प्रोग्रामिंग भाषा की एक धीमी और बग वाली कॉपी।
- एक गर्म रास्ते पर प्रदर्शन महत्वपूर्ण है जहाँ हर लुकअप गिनता है, जब तक आप metaobjects को कैश या कंपाइल न करें।
- स्टैटिक टाइपिंग आपका मुख्य सुरक्षा जाल है। metaobjects पढ़ने वाला आधार-स्तरीय कोड अधिकांश compile-time जाँच खो देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| व्यवहार कोड संपादन या रिलीज़ के बिना रन टाइम पर बदलता है | पढ़ना कठिन: कोड क्या करता है यह कहीं और के डेटा पर निर्भर है |
| हर सामान्य कंपोनेंट द्वारा साझा संरचना का एक वर्णन | टाइप जाँच compile time से run time पर चली जाती है |
| एक कोडबेस से कई टेनेंट या रूपों को सपोर्ट करता है | अप्रत्यक्षता और लुकअप प्रदर्शन की लागत लेते हैं |
| MOP सभी बदलावों के लिए एक सुरक्षित जगह देता है | एक कमज़ोर MOP असंगत बदलावों को सिस्टम दूषित करने देता है |
| सामान्य, पुनः उपयोग योग्य आधार-स्तरीय कंपोनेंट को प्रोत्साहित करता है | डीबगिंग के लिए कोड और वर्तमान metaobjects दोनों का निरीक्षण चाहिए |

केंद्रीय तनाव लचीलापन बनाम बोधगम्यता है। आप जो भी पहलू metaobjects में उठाते हैं वह बिना रिलीज़ के बदल सकता है, और उनमें से हर एक कुछ ऐसा है जो एक पाठक अब केवल कोड पढ़कर नहीं सीख सकता। केवल उन आयामों को reflect करें जिन्हें आपने एक से अधिक बार बदलते देखा है, MOP को सख़्त रखें, और वर्तमान मेटा स्तर को निरीक्षण, वर्ज़न और diff करने में आसान बनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **reflect किए जाने वाले पहलुओं को जानबूझकर चुनें।** POSA1 सलाह देती है कि पहले एप्लिकेशन का एक मॉडल परिभाषित करें, फिर पहचानें कि कौन-से पहलू वास्तव में भिन्न होते हैं, और केवल उन्हें reify करें।
- **metaobjects का वर्ज़न बनाएँ।** हर एक के साथ और हर रिकॉर्ड के साथ एक वर्ज़न संग्रहीत करें, ताकि आप डेटा माइग्रेट और रोलबैक कर सकें।
- **metaobjects को अपरिवर्तनीय रखें** और बदलाव पर उन्हें प्रतिस्थापित करें, जैसा उदाहरण करता है। यह समवर्ती आधार-स्तरीय ऑपरेशन द्वारा देखे जाने वाले आंशिक अपडेट से बचाता है।
- **व्युत्पन्न कलाकृतियों को कैश करें।** metaobjects बदलने पर उन्हें वैलिडेटर या क्वेरी में कंपाइल करें, हर कॉल पर उनकी व्याख्या करने के बजाय।
- **अपनी भाषा के टूल जानें।** TypeScript में, `Proxy` और `Reflect` आपको व्यवहारात्मक अवरोधन देते हैं; डेकोरेटर और `reflect-metadata` क्लास से स्टैटिक मेटाडेटा जोड़ते हैं। ये तंत्र हैं; पैटर्न आधार स्तर, मेटा स्तर और प्रोटोकॉल में पृथक्करण है।
- **प्रोटोकॉल टेस्ट करें।** यूनिट-टेस्ट करें कि MOP असंगत बदलावों को अस्वीकार करता है, और यादृच्छिक रूप से जनरेट किए गए metaobjects के विरुद्ध आधार-स्तरीय कंपोनेंट के property-based टेस्ट चलाएँ।

## ज्ञात उपयोग

- Common Lisp Object System metaobject protocol, *The Art of the Metaobject Protocol* में वर्णित, प्रोग्राम को यह बदलने देता है कि क्लास, इंस्टेंस और generic functions कैसे व्यवहार करते हैं।
- Smalltalk सिस्टम क्लास, मेथड और संदर्भों को ऐसे ऑब्जेक्ट के रूप में उजागर करते हैं जिनका प्रोग्राम निरीक्षण और संशोधन कर सकते हैं।
- डायनेमिक प्रॉक्सी के साथ मिला Java का reflection API Spring और Hibernate जैसे फ़्रेमवर्क का आधार है, जो एनोटेशन को मेटाडेटा के रूप में पढ़ते हैं और कॉल को अवरुद्ध करते हैं।
- Object-relational mappers मैपिंग मेटाडेटा को एक मेटा स्तर पर रखते हैं और SQL जनरेट करने के लिए उसका उपयोग करते हैं, जो संकीर्ण [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/) पैटर्न है।

## संबंधित पैटर्न

- [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/): object-relational mapping पर उसी विचार का एक केंद्रित अनुप्रयोग।
- [माइक्रोकर्नेल आर्किटेक्चर](../माइक्रोकर्नेल-आर्किटेक्चर/): अनुकूलनीय सिस्टम के लिए दूसरा POSA1 दृष्टिकोण; यह metaobjects से वर्णन करने के बजाय प्लग-इन के ज़रिए व्यवहार जोड़ता है।
- [इंटरसेप्टर](../इंटरसेप्टर/): एक फ़्रेमवर्क की प्रोसेसिंग में व्यवहार प्लग करने का एक संरचित तरीका, अक्सर व्यवहारात्मक metaobjects से संचालित।
- [प्रॉक्सी](../प्रॉक्सी/): मेथड कॉल पर व्यवहारात्मक reflection का सामान्य तंत्र।
- [टाइप ऑब्जेक्ट](../टाइप-ऑब्जेक्ट/): टाइप को रन-टाइम ऑब्जेक्ट के रूप में दर्शाता है, संरचनात्मक reflection का मूल।
- [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/): बदलता है कि कौन-से कंपोनेंट चलते हैं, जहाँ Reflection बदलता है कि वे कैसे व्यवहार करते हैं।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): वह एंटी-पैटर्न जो एक अति-reflective डिज़ाइन की प्रतीक्षा करता है।
- [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/): एक असंबंधित बड़े भाषा मॉडल पैटर्न जो नाम साझा करता है।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। Reflection पैटर्न अनुकूलनीय सिस्टम के अंतर्गत आता है। <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Gregor Kiczales, Jim des Rivières और Daniel G. Bobrow, *The Art of the Metaobject Protocol*, MIT Press, 1991।
- Pattie Maes, “Concepts and Experiments in Computational Reflection”, *OOPSLA '87 Conference Proceedings*, ACM, 1987।
- Brian Cantwell Smith, *Procedural Reflection in Programming Languages*, PhD शोध प्रबंध, Massachusetts Institute of Technology, 1982।
- MDN Web Docs, “Proxy”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- MDN Web Docs, “Reflect”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect>
- Wikipedia, “Metaobject”। <https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia, “Reflective programming”। <https://en.wikipedia.org/wiki/Reflective_programming>
