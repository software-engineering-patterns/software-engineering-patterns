---
title: सर्विस-ओरिएंटेड आर्किटेक्चर
slug: सर्विस-ओरिएंटेड-आर्किटेक्चर
category: architecture
kind: pattern
summary: एक संगठन की बिज़नेस क्षमताओं को पुनः उपयोग योग्य, अनुबंध-वर्णित सर्विस के रूप में उजागर करें जिन्हें एप्लिकेशन संयोजित करते हैं, आमतौर पर साझा इंटीग्रेशन इन्फ्रास्ट्रक्चर के ज़रिए।
aliases:
  - सर्विस-ओरिएंटेड आर्किटेक्चर
  - सेवा-उन्मुख आर्किटेक्चर
  - SOA
tags:
  - architecture-style
  - enterprise-integration
  - service-contracts
  - distributed-systems
related:
  - माइक्रोसर्विस-आर्किटेक्चर
  - मैसेज-बस
  - कैनोनिकल-डेटा-मॉडल
  - मैसेज-ब्रोकर
  - ओपन-होस्ट-सर्विस
  - पब्लिश्ड-लैंग्वेज
  - ऑर्केस्ट्रेशन
  - डिस्ट्रिब्यूटेड-मोनोलिथ
---
# सर्विस-ओरिएंटेड आर्किटेक्चर

## सारांश

सर्विस-ओरिएंटेड आर्किटेक्चर (SOA) एक उद्यम के सॉफ़्टवेयर को सर्विस के एक समूह के रूप में व्यवस्थित करता है, हर एक एक औपचारिक अनुबंध के ज़रिए एक बिज़नेस क्षमता (एक ग्राहक देखना, क्रेडिट जाँचना, एक शिपमेंट बुक करना) उजागर करती है। फिर एप्लिकेशन लॉजिक को फिर से लागू करने के बजाय उन सर्विस को संयोजित करके जोड़े जाते हैं, आमतौर पर संदेशों को रूट और अनुवादित करने के लिए एक enterprise service bus जैसी एक इंटीग्रेशन परत के साथ। यह माइक्रोसर्विस का पूर्ववर्ती है, और यह कई बड़े सिस्टम को एकीकृत करने का एक ठोस तरीका बना हुआ है जिन्हें आप पूरी तरह नियंत्रित नहीं करते।

## अन्य नाम

SOA। 2000 के दशक में कई SOA कार्यक्रम वेब सर्विस मानकों (SOAP, WSDL, WS-*) पर बने, और शब्द अक्सर एक-दूसरे के स्थान पर उपयोग होते हैं, हालाँकि शैली को उन तकनीकों की ज़रूरत नहीं।

## उद्देश्य

अलग एप्लिकेशन के भीतर बंद बिज़नेस क्षमताओं को साझा, सुवर्णित, अंतर-संचालनीय सर्विस में बदलें, ताकि नई बिज़नेस प्रक्रियाएँ हर एप्लिकेशन में लॉजिक और डेटा दोहराने के बजाय पूरे संगठन में उनका पुनः उपयोग कर सकें।

## समस्या

बीस वर्षों की वृद्धि और दो अधिग्रहणों के बाद एक बीमा कंपनी पर विचार करें। इसके पास एक मेनफ़्रेम पॉलिसी सिस्टम, एक व्यावसायिक customer relationship management (CRM) प्रोडक्ट, एक विक्रेता से ख़रीदा गया बिलिंग पैकेज, और एजेंटों, ब्रोकरों और ग्राहकों के लिए तीन अलग से बने वेब पोर्टल हैं। हर पोर्टल को एक ग्राहक देखना, उनकी पॉलिसियाँ दिखाना, और एक भुगतान लेना है।

आज हर पोर्टल यह अपने तरीके से करता है। एजेंट पोर्टल एक स्क्रीन-स्क्रेपिंग एडैप्टर के ज़रिए मेनफ़्रेम पढ़ता है, ब्रोकर पोर्टल CRM डेटाबेस की एक रात्रिकालीन कॉपी को क्वेरी करता है, और ग्राहक पोर्टल बिलिंग पैकेज के मालिकाना API को कॉल करता है। “ग्राहक” के तीन अलग आकार और दो अलग आइडेंटिफ़ायर हैं। जब कंपनी अपने क्रेडिट जाँच नियम बदलती है, तो वह तीन कोडबेस अपडेट करती है और एक चूक जाती है। एक नया मोबाइल ऐप उसी लॉजिक का चौथा इंटीग्रेशन होगा।

कंपनी इन सिस्टम को बदल नहीं सकती; वे काम करते हैं और महँगे हैं। इसे जो चाहिए वह है “यह ग्राहक कौन है, और उनके पास क्या है?” पूछने का एक तरीका जिसे हर एप्लिकेशन उपयोग कर सके, चाहे कौन-सा सिस्टम उत्तर रखता हो।

## संदर्भ और प्रभावी कारक

- **विषम सिस्टम।** अलग प्लेटफ़ॉर्म, भाषाएँ, विक्रेता और डेटा फ़ॉर्मेट को साथ काम करना है, और उनमें से कई बदले नहीं जा सकते।
- **दोहराया गया बिज़नेस लॉजिक।** एक ही नियम (क्रेडिट जाँच, पता सत्यापन, मूल्य निर्धारण) कई जगह लागू है और भटकता है।
- **पुनः उपयोग मूल्यवान है, और महँगा।** एक साझा सर्विस दोहराव बचाती है, और फिर हर उपभोक्ता उसकी उपलब्धता और उसके रिलीज़ शेड्यूल पर निर्भर होता है।
- **शासन।** एक उद्यम सिस्टम में सुसंगत सुरक्षा, ऑडिटिंग और अनुबंध चाहता है, जो केंद्रीय नियंत्रण की ओर धकेलता है।
- **बिज़नेस चपलता।** नेतृत्व चाहता है कि नई प्रक्रियाएँ हर बार नई परियोजनाओं के बजाय मौजूदा क्षमताओं को संयोजित करके बनें।
- **संगठनात्मक सीमाएँ।** सर्विस विभाग रेखाओं को पार करती हैं, इसलिए स्वामित्व और वित्तपोषण तकनीक जितने ही कठिन हैं।

## समाधान

संगठन को ज़रूरी बिज़नेस क्षमताओं को पहचानें और हर एक को एक औपचारिक, तकनीक-तटस्थ अनुबंध के साथ एक सर्विस के रूप में उजागर करें। उपभोक्ता अनुबंध पर निर्भर होते हैं, उसके पीछे के सिस्टम पर नहीं। Thomas Erl के service-orientation सिद्धांत डिज़ाइन लक्ष्यों का सार देते हैं: मानकीकृत सर्विस अनुबंध, ढीली कपलिंग, एब्स्ट्रैक्शन (कार्यान्वयन छिपाओ), पुनः उपयोग योग्यता, स्वायत्तता, स्टेटलेसनेस, खोज योग्यता, और संयोजनीयता।

SOA में सर्विस अक्सर परतदार होती हैं:

- **एंटिटी सर्विस** मुख्य बिज़नेस एंटिटी (ग्राहक, पॉलिसी, प्रोडक्ट) उजागर करती हैं और पुनः उपयोग के लिए डिज़ाइन की जाती हैं।
- **टास्क सर्विस** एंटिटी सर्विस को संयोजित करके एक विशिष्ट बिज़नेस प्रक्रिया लागू करती हैं।
- **यूटिलिटी सर्विस** सूचना, लॉगिंग, या दस्तावेज़ जनरेशन जैसी क्रॉस-कटिंग क्षमताएँ देती हैं।

प्रतिभागी ये हैं:

- **सर्विस प्रदाता**: एक सिस्टम (शायद एक लेगेसी वाला) को लपेटता है और एक अनुबंध लागू करता है।
- **सर्विस अनुबंध**: इंटरफ़ेस परिभाषा, डेटा टाइप और नीतियाँ, ऐतिहासिक रूप से [WSDL](https://en.wikipedia.org/wiki/Web_Services_Description_Language) और XML Schema में व्यक्त, आज अक्सर OpenAPI या एक स्कीमा रजिस्ट्री।
- **सर्विस उपभोक्ता**: एक एप्लिकेशन या दूसरी सर्विस जो अनुबंध को कॉल करती है।
- **इंटीग्रेशन परत**: अक्सर एक [enterprise service bus](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) जो संदेशों को रूट, रूपांतरित और सुरक्षित करती है। कैटलॉग की भाषा में यह एक [मैसेज बस](../मैसेज-बस/), एक [मैसेज ब्रोकर](../मैसेज-ब्रोकर/), और [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) को मिलाती है।
- **सर्विस रजिस्ट्री**: जहाँ उपभोक्ता उपलब्ध सर्विस और उनके अनुबंध खोजते हैं।
- **कैनोनिकल मॉडल**: मुख्य एंटिटी का एक साझा, उद्यम-व्यापी प्रतिनिधित्व, [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/), जिसमें हर प्रदाता का मूल फ़ॉर्मेट अनुवादित होता है।

SOA और [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) अनुबंधों के पीछे सर्विस का विचार साझा करते हैं, और ज़ोर में भिन्न हैं। SOA उद्यम-व्यापी पुनः उपयोग और इंटीग्रेशन का लक्ष्य रखता है, साझा इन्फ्रास्ट्रक्चर और साझा डेटा मॉडल स्वीकार करता है, और अक्सर बिज़नेस लॉजिक को बस में रखता है। माइक्रोसर्विस एक प्रोडक्ट की टीमों के लिए स्वतंत्र डिप्लॉय योग्यता का लक्ष्य रखती हैं, “smart endpoints and dumb pipes” पसंद करती हैं, और हर सर्विस को उसका अपना डेटा देती हैं। Martin Fowler ने शुरू में ही नोट किया कि “SOA” का इतनी अलग चीज़ों से मतलब था कि केवल यह शब्द आपको कम बताता है; जब कोई SOA कहे, तो पूछें कि उनका मतलब इनमें से कौन-सा लक्ष्य है।

## संरचना

```mermaid
flowchart TB
    subgraph Consumers
        AP[Agent portal]
        CP[Customer portal]
        MA[Mobile app]
    end
    ESB[[Enterprise service bus: routing, transformation, security]]
    REG[(Service registry)]
    subgraph Providers
        CS[Customer entity service] --> CRM[(CRM product)]
        PS[Policy entity service] --> MF[(Mainframe)]
        BS[Billing entity service] --> BP[(Billing package)]
        QS[Quote task service]
    end
    AP --> ESB
    CP --> ESB
    MA --> ESB
    ESB --> CS
    ESB --> PS
    ESB --> BS
    ESB --> QS
    QS --> ESB
    ESB -.-> REG
```

उपभोक्ता कैनोनिकल फ़ॉर्मेट में बस को रिक्वेस्ट भेजते हैं। बस रजिस्ट्री में प्रदाता खोजती है, सुरक्षा नीति लागू करती है, कैनोनिकल संदेश को प्रदाता के फ़ॉर्मेट में रूपांतरित करती है, और उसे रूट करती है। एंटिटी सर्विस रिकॉर्ड के सिस्टम को लपेटती हैं। कोटेशन टास्क सर्विस स्वयं एक उपभोक्ता है: यह एक बिज़नेस प्रक्रिया लागू करने के लिए बस के ज़रिए ग्राहक और पॉलिसी सर्विस को संयोजित करती है।

## उदाहरण

नीचे का TypeScript एप्लिकेशन स्तर पर मुख्य विचार दिखाता है: एक कैनोनिकल अनुबंध जिसे हर उपभोक्ता उपयोग करता है, एक प्रदाता एडैप्टर जो एक लेगेसी CRM रिकॉर्ड को उस अनुबंध में अनुवादित करता है, और बस का स्थान लेने वाली एक छोटी सर्विस रजिस्ट्री और इनवोकर। एक असली ESB ट्रांसपोर्ट, retry और नीति भी संभालेगी।

```typescript
// Canonical data model: the enterprise-wide shape of a customer.
interface CanonicalCustomer {
  customerId: string;          // enterprise identifier
  legalName: string;
  email: string | null;
  postalAddress: { line1: string; city: string; region: string; postalCode: string; country: string };
  segment: "individual" | "business";
}

// The service contract consumers depend on. Version is part of the name.
interface CustomerServiceV1 {
  getCustomer(request: { customerId: string }): Promise<CanonicalCustomer>;
  findByEmail(request: { email: string }): Promise<CanonicalCustomer[]>;
}

// What the vendor CRM actually returns.
interface CrmContactRecord {
  CONTACT_NO: string;
  NAME_1: string;
  NAME_2?: string;
  EMAIL_ADDR?: string;
  ADDR: { STREET: string; TOWN: string; STATE: string; ZIP: string; CTRY: string };
  ACCT_TYPE: "P" | "C"; // person or company
}

interface CrmClient {
  fetchContact(contactNo: string): Promise<CrmContactRecord | undefined>;
  searchContacts(field: "EMAIL_ADDR", value: string): Promise<CrmContactRecord[]>;
}

class ServiceFault extends Error {
  constructor(public readonly code: "NOT_FOUND" | "UNAVAILABLE" | "INVALID_REQUEST", message: string) {
    super(message);
    this.name = "ServiceFault";
  }
}

// Provider: implements the contract by translating to and from the CRM.
class CrmCustomerProvider implements CustomerServiceV1 {
  constructor(private readonly crm: CrmClient, private readonly idPrefix = "CRM-") {}

  async getCustomer({ customerId }: { customerId: string }): Promise<CanonicalCustomer> {
    if (!customerId.startsWith(this.idPrefix)) throw new ServiceFault("INVALID_REQUEST", "Unknown id namespace");
    const record = await this.crm.fetchContact(customerId.slice(this.idPrefix.length));
    if (!record) throw new ServiceFault("NOT_FOUND", `No customer ${customerId}`);
    return this.toCanonical(record);
  }

  async findByEmail({ email }: { email: string }): Promise<CanonicalCustomer[]> {
    const records = await this.crm.searchContacts("EMAIL_ADDR", email.trim().toLowerCase());
    return records.map((r) => this.toCanonical(r));
  }

  private toCanonical(r: CrmContactRecord): CanonicalCustomer {
    return {
      customerId: this.idPrefix + r.CONTACT_NO,
      legalName: [r.NAME_1, r.NAME_2].filter(Boolean).join(" "),
      email: r.EMAIL_ADDR?.toLowerCase() ?? null,
      postalAddress: {
        line1: r.ADDR.STREET, city: r.ADDR.TOWN, region: r.ADDR.STATE,
        postalCode: r.ADDR.ZIP, country: r.ADDR.CTRY,
      },
      segment: r.ACCT_TYPE === "C" ? "business" : "individual",
    };
  }
}
```

रजिस्ट्री उपभोक्ताओं को प्रदाता स्थान से अलग करने और सामान्य नीति लागू करने की बस की भूमिका निभाती है:

```typescript
interface ServiceContracts {
  "customer/v1": CustomerServiceV1;
}

interface CallContext { callerId: string; correlationId: string; scopes: readonly string[] }

class ServiceRegistry {
  private readonly providers = new Map<keyof ServiceContracts, ServiceContracts[keyof ServiceContracts]>();

  register<K extends keyof ServiceContracts>(name: K, provider: ServiceContracts[K]): void {
    this.providers.set(name, provider);
  }

  resolve<K extends keyof ServiceContracts>(name: K, ctx: CallContext): ServiceContracts[K] {
    if (!ctx.scopes.includes(name)) throw new ServiceFault("INVALID_REQUEST", `${ctx.callerId} may not call ${name}`);
    const provider = this.providers.get(name) as ServiceContracts[K] | undefined;
    if (!provider) throw new ServiceFault("UNAVAILABLE", `No provider registered for ${name}`);
    console.info(JSON.stringify({ event: "service-call", service: name, caller: ctx.callerId, correlationId: ctx.correlationId }));
    return provider;
  }
}

// Wiring, done once by the integration team.
declare const crmClient: CrmClient;
const registry = new ServiceRegistry();
registry.register("customer/v1", new CrmCustomerProvider(crmClient));

// A consumer: the agent portal knows the contract, not the CRM.
async function showCustomerHeader(customerId: string): Promise<string> {
  const customers = registry.resolve("customer/v1", {
    callerId: "agent-portal",
    correlationId: crypto.randomUUID(),
    scopes: ["customer/v1"],
  });
  const c = await customers.getCustomer({ customerId });
  return `${c.legalName} (${c.segment}), ${c.postalAddress.city}, ${c.postalAddress.region}`;
}
```

अगर कंपनी बाद में ग्राहकों को CRM से एक नए प्लेटफ़ॉर्म पर ले जाती है, तो वह `customer/v1` के लिए एक नया प्रदाता लिखती है और एक पंजीकरण बदलती है। कोई पोर्टल नहीं बदलता। वह बदलने की क्षमता, साथ ही सुरक्षा और ऑडिटिंग के लिए एक जगह, SOA ख़रीदता है।

## कब उपयोग करें

- आपको कई मौजूदा, विषम सिस्टम (पैकेज्ड सॉफ़्टवेयर, मेनफ़्रेम, अधिग्रहीत कंपनियों के प्लेटफ़ॉर्म) एकीकृत करने हैं जिन्हें आप फिर से नहीं लिख सकते।
- एक ही बिज़नेस क्षमता एप्लिकेशन में दोहराई गई है और आप एक अकेला, शासित कार्यान्वयन चाहते हैं।
- कई चैनल (वेब, मोबाइल, पार्टनर, कॉल सेंटर) को एक ही क्षमताएँ चाहिए।
- आपको सुसंगत क्रॉस-कटिंग नीति चाहिए: सिस्टम में प्रमाणीकरण, ऑडिटिंग, संदेश-स्तरीय सुरक्षा, और नियामक लॉगिंग।
- पार्टनर या दूसरे विभाग आपकी क्षमताओं का उपभोग करते हैं और उन्हें स्थिर, प्रलेखित, वर्ज़न किए गए अनुबंध चाहिए, एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के साथ एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/)।

## कब उपयोग न करें

- आप मुट्ठी भर टीमों के साथ एक प्रोडक्ट बना रहे हैं जो स्वतंत्र रूप से डिप्लॉय करना चाहती हैं। केंद्रीय इंटीग्रेशन इन्फ्रास्ट्रक्चर के बिना, [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) या एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) बेहतर फ़िट होता है।
- इंटीग्रेशन परत वह जगह बन जाएगी जहाँ बिज़नेस लॉजिक रहता है। orchestration स्क्रिप्ट और रूपांतरणों से भरी एक बस एक टीम के स्वामित्व वाली एक बाधा और विफलता का एक अकेला बिंदु बन जाती है।
- एक उद्यम-व्यापी कैनोनिकल मॉडल को एक साथ हर विभाग को संतुष्ट करना होगा। बिक्री, दावों और बिलिंग के लिए एक “ग्राहक” पर सहमति एक कार्यक्रम को वर्षों तक रोक सकती है; [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) मैपिंग अक्सर सस्ती होती है।
- पुनः उपयोग अटकलबाज़ी है। उन उपभोक्ताओं के लिए सामान्य एंटिटी सर्विस डिज़ाइन करना जो अभी मौजूद नहीं, बेकार में अनुबंध और शासन जोड़ता है।
- कम विलंब मायने रखता है और सर्विस को एक केंद्रीय हब के ज़रिए लंबी सिंक्रोनस श्रृंखलाओं में कॉल किया जाएगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लेगेसी और पैकेज्ड सिस्टम को फिर से लिखे बिना एकीकृत करता है | केंद्रीय बस और शासन एक डिलीवरी बाधा बन सकते हैं |
| हर बिज़नेस क्षमता का एक कार्यान्वयन, व्यापक रूप से पुनः उपयोग | साझा सर्विस अपने उपभोक्ताओं के रिलीज़ शेड्यूल और उपलब्धता को जोड़ती हैं |
| उपभोक्ता प्रदाता तकनीक और स्थान से अलग रहते हैं | कैनोनिकल मॉडल पर सहमति धीमी है और वे न्यूनतम सामान्य भाजक बन जाते हैं |
| इंटीग्रेशन परत पर एक समान सुरक्षा, ऑडिटिंग और निगरानी | भारी मानक और टूलिंग (ऐतिहासिक रूप से SOAP और WS-*) लागत और विलंब जोड़ते हैं |
| अनुबंध क्षमताओं को व्यापक संगठन के लिए खोज योग्य बनाते हैं | बस में लॉजिक को टेस्ट, वर्ज़न और स्वामित्व देना कठिन है |

केंद्रीय तनाव पुनः उपयोग और स्वायत्तता के बीच है। SOA दाँव लगाता है कि पूरे उद्यम में क्षमताओं और मॉडल को साझा करना दोहराव और असंगति घटाता है, जो वह करता है। लागत यह है कि हर साझा सर्विस और हर साझा स्कीमा समन्वय का एक बिंदु बन जाता है: उसे बदलने का मतलब उसके सभी उपभोक्ताओं से बातचीत करना है। कई SOA पहलों ने तकनीक से कम और इस समन्वय लागत से अधिक संघर्ष किया, और माइक्रोसर्विस आंशिक रूप से इसकी प्रतिक्रिया थीं। SOA वहाँ चुनें जहाँ संगठनात्मक सीमाओं के पार इंटीग्रेशन असली समस्या है, बस को पतला रखें (रूटिंग, रूपांतरण और सुरक्षा, बिज़नेस नियम नहीं), और साझा डेटाबेस के बजाय अनुबंधों को कपलिंग ढोने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले अनुबंध डिज़ाइन करें।** प्रदाता लागू करने से पहले अनुबंध, उसकी त्रुटियों और उसके वर्ज़निंग पर सहमत हों। अनुबंध-पहले डिज़ाइन प्रदाता के आंतरिक हिस्सों को लीक होने से रोकता है।
- **स्पष्ट रूप से वर्ज़न बनाएँ।** वर्ज़न को सर्विस नाम या namespace में रखें, पुराने और नए वर्ज़न साथ-साथ चलाएँ, और पुराने को एक प्रकाशित शेड्यूल पर सेवानिवृत्त करें ([API वर्ज़निंग](../api-वर्ज़निंग/) और [API डेप्रिकेशन](../api-डेप्रिकेशन/) देखें)।
- **जहाँ हो सके बस को “मूक” रखें।** रूटिंग, प्रोटोकॉल ब्रिजिंग, और फ़ॉर्मेट अनुवाद इंटीग्रेशन परत में होते हैं; मूल्य निर्धारण नियम और अनुमोदन वर्कफ़्लो नहीं। जब एक प्रक्रिया को समन्वय चाहिए, तो उसे अपने मालिक और टेस्ट के साथ एक स्पष्ट टास्क सर्विस या [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) बनाएँ।
- **सूक्ष्मता पर नज़र रखें।** लंबी सिंक्रोनस श्रृंखलाओं में कॉल की जाने वाली सूक्ष्म सर्विस विलंब और विफलता को गुणा करती हैं। स्थूल, दस्तावेज़-शैली ऑपरेशन (“ग्राहक सारांश पाओ”) बातूनी वालों से बेहतर यात्रा करते हैं।
- **सर्विस के पीछे डेटाबेस साझा न करें।** अगर दो सर्विस एक ही टेबल पढ़ती हैं, तो अनुबंध सजावटी है और आपके पास अतिरिक्त चरणों के साथ एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) है।
- **शासन के लिए बजट रखें।** एक रजिस्ट्री जिसे कोई बनाए नहीं रखता और अनुबंध जिनकी कोई समीक्षा नहीं करता, जल्दी क्षय होते हैं। हर सर्विस को मालिक सौंपें।

## ज्ञात उपयोग

- SOA इंटीग्रेशन के लिए कई एंटरप्राइज़ सर्विस बस प्रोडक्ट बने थे, जैसे व्यावसायिक MuleSoft Anypoint, IBM App Connect (पहले Integration Bus) और Oracle Service Bus, और ओपन-सोर्स Apache ServiceMix और WSO2 Enterprise Integrator।
- बैंकों, बीमाकर्ताओं, दूरसंचार कंपनियों और सरकारी एजेंसियों ने 2000 के दशक में मुख्य सिस्टम एकीकृत करने के लिए व्यापक रूप से SOA अपनाया।
- 2000 के दशक की शुरुआत में Amazon का यह अनिवार्य करना कि टीमें कार्यक्षमता केवल सर्विस इंटरफ़ेस के ज़रिए उजागर करें, जैसा Steve Yegge के व्यापक रूप से प्रसारित 2011 “platforms” मेमो में वर्णित है, अक्सर एक प्रभावशाली सेवा-उन्मुख आदेश के रूप में उद्धृत किया जाता है।

## संबंधित पैटर्न

- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): उत्तराधिकारी शैली; अपने डेटा और हल्के इन्फ्रास्ट्रक्चर के साथ छोटी, स्वतंत्र रूप से डिप्लॉय योग्य सर्विस।
- [मैसेज बस](../मैसेज-बस/): इंटीग्रेशन रीढ़ जिसे एक ESB लागू करती है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): साझा संदेश फ़ॉर्मेट जिसे SOA कार्यक्रम आमतौर पर अपनाते हैं।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): केंद्रीय रूटिंग और रूपांतरण, ESB के कामों में से एक।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) और [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक सुपरिभाषित सर्विस अनुबंध का domain-driven design दृष्टिकोण।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): टास्क सर्विस एंटिटी सर्विस को कैसे संयोजित करती हैं।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): SOA क्या बन जाता है जब सर्विस डेटाबेस साझा करती हैं या उन्हें एक साथ रिलीज़ करना पड़ता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): वह अनुवाद जो एक प्रदाता एडैप्टर एक लेगेसी सिस्टम के आसपास करता है।

## संदर्भ और आगे पढ़ने के लिए

- Thomas Erl, *SOA Design Patterns*, Prentice Hall, 2009। <https://www.informit.com/store/soa-design-patterns-9780136135166>
- Thomas Erl, *Service-Oriented Architecture: Concepts, Technology, and Design*, Prentice Hall, 2005।
- Thomas Erl, *SOA Principles of Service Design*, Prentice Hall, 2007। ऊपर सारांशित service-orientation सिद्धांतों का स्रोत।
- OASIS, “Reference Model for Service Oriented Architecture 1.0”, OASIS Standard, 2006। <https://docs.oasis-open.org/soa-rm/v1.0/soa-rm.pdf>
- Martin Fowler, “ServiceOrientedAmbiguity”, martinfowler.com, 2005। <https://martinfowler.com/bliki/ServiceOrientedAmbiguity.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/>
- Mark Richards और Neal Ford, *Fundamentals of Software Architecture*, O'Reilly Media, 2020। orchestration-संचालित सेवा-उन्मुख आर्किटेक्चर पर एक अध्याय शामिल है।
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। चर्चा करता है कि माइक्रोसर्विस SOA से कैसे संबंधित हैं। <https://martinfowler.com/articles/microservices.html>
- Wikipedia, “Service-oriented architecture”। <https://en.wikipedia.org/wiki/Service-oriented_architecture>
