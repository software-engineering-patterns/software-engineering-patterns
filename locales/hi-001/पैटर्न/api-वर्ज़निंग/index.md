---
title: API वर्ज़निंग
slug: api-वर्ज़निंग
category: api-design
kind: pattern
summary: एक API को एक स्पष्ट संस्करण पहचानकर्ता दें ताकि breaking बदलाव एक नए संस्करण के तहत ship हों जबकि मौजूदा clients वह अनुबंध रखें जिसके विरुद्ध वे बने थे।
aliases:
  - एपीआई वर्ज़निंग
  - एपीआई संस्करणीकरण
  - संस्करण पहचानकर्ता
  - संस्करणित एपीआई
  - API Versioning
  - Version Identifier
  - Versioned API
tags:
  - api
  - compatibility
  - evolution
  - http
related:
  - api-डेप्रिकेशन
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - टॉलरेंट-रीडर
  - कंटेंट-नेगोशिएशन
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - रिसोर्स-ओरिएंटेड-डिज़ाइन
  - hateoas
  - अडैप्टर
---
# API वर्ज़निंग

## सारांश

API versioning हर अनुरोध से एक स्पष्ट संस्करण जोड़ता है, URL पथ, एक header, एक query parameter, या media type में, ताकि server जाने कि client किस अनुबंध की अपेक्षा करता है। संगत बदलाव एक संस्करण के भीतर ship होते हैं; असंगत वाले एक नए संस्करण के तहत ship होते हैं, और पुराना सेवानिवृत्त होने तक काम करता रहता है। यह वह तंत्र है जो एक API को उन clients को तोड़े बिना अपना मन बदलने देता है जो पहले से इस पर निर्भर हैं।

## अन्य नाम

संस्करण पहचानकर्ता (Version Identifier, Zimmermann और सहयोगियों की *Patterns for API Design* में नाम)। रूपांतरों को अक्सर इस बात से नाम दिया जाता है कि संस्करण कहाँ रहता है: URI versioning, header versioning, media type versioning, और तिथि-आधारित versioning।

## उद्देश्य

एक API को विकसित होने दें, असंगत बदलावों सहित, जबकि हर मौजूदा client को एक स्थिर अनुबंध और नए तक एक पूर्वानुमेय, घोषित पथ दें।

## समस्या

एक logistics कंपनी का shipment API वज़न को kilograms की एक संख्या के रूप में लौटाता है: `"weight": 12.5`। संयुक्त राज्य में एक बड़ा ग्राहक pounds माँगता है, और product टीम तय करती है कि साफ़ डिज़ाइन एक object है: `"weight": { "value": 12.5, "unit": "KG" }`। बदलाव एक मंगलवार को merge होता है। बुधवार सुबह तक, तीन partner गोदामों ने labels print करना बंद कर दिया है, क्योंकि उनके integrations `weight` को एक संख्या के रूप में पढ़ते हैं और अब `[object Object]` पाते हैं। उनमें से एक स्थिर-कार्य label printer है जिसका firmware साल में दो बार अद्यतन होता है।

टीम पलटती है और पुराने के बगल में एक नए field, `weightDetail`, के साथ फिर से कोशिश करती है। वह काम करता है, लेकिन अगला अनुरोध कठिन है: `status` enum को `IN_TRANSIT` को तीन मानों में बाँटना है, एक सत्यापन नियम सख़्त होना है, और `createShipment` कॉल को अंतरराष्ट्रीय parcels के लिए एक customs घोषणा की माँग करनी चाहिए। इनमें से किसी को fields जोड़कर संगत नहीं बनाया जा सकता। टीम को नए clients के लिए अनुबंध बदलने का एक तरीक़ा चाहिए जबकि label printers पुराना रखें।

## संदर्भ और प्रभावी कारक

- **आप client upgrade schedules नियंत्रित नहीं करते।** partners, mobile apps, और embedded devices अपनी समय-सीमाओं पर upgrade होते हैं, कभी-कभी कभी नहीं।
- **अधिकांश बदलाव संगत हो सकते हैं।** वैकल्पिक fields, नए संसाधन, और नए enum मान (सहनशील clients के लिए) जोड़ने के लिए कोई नया संस्करण नहीं चाहिए, और आपके बनाए हर नए संस्करण की एक लागत है।
- **कुछ बदलाव संगत नहीं हो सकते।** fields का नाम बदलना या हटाना, types बदलना, सत्यापन सख़्त करना, और default व्यवहार बदलना सभी किसी को तोड़ते हैं।
- **हर live संस्करण पैसा लेता है।** हर एक को परीक्षण, दस्तावेज़ीकरण, support, और सुरक्षा patches चाहिए।
- **संस्करण असंदिग्ध होना चाहिए।** एक अनुरोध जो नहीं कहता कि यह किस अनुबंध की अपेक्षा करता है अंततः ग़लत वाला serve होगा।
- **infrastructure को इसे देखना होता है।** gateways, caches, और routing सरल हैं अगर संस्करण URL में दृश्य हो।

## समाधान

संस्करण पहचानकर्ता के लिए एक जगह चुनें, सटीक रूप से परिभाषित करें कि breaking बदलाव क्या गिना जाता है, और हर समर्थित संस्करण को एक codebase से serve करें।

1. **एक संस्करण योजना चुनें।** आम विकल्प:
   - **पथ में मुख्य संस्करण**: `/v1/shipments`, `/v2/shipments`। दृश्य, cache-अनुकूल, route करने में आसान। Google का AIP-185 इस रूप की माँग करता है, केवल मुख्य संस्करण उजागर करते हुए।
   - **Header या query parameter**: `Api-Version: 2025-06-01` या `?api-version=2025-06-01`। संस्करणों में URLs स्थिर रखता है। Azure के REST API दिशानिर्देश एक तिथि वहन करने वाला एक आवश्यक `api-version` query parameter उपयोग करते हैं।
   - **Media type**: `Accept: application/vnd.example.shipment.v2+json`, [कंटेंट नेगोशिएशन](../कंटेंट-नेगोशिएशन/) के ज़रिए तय। सटीक, लेकिन मनुष्यों और tooling के लिए अटपटा।
   - **तिथि-पिन किए खाते**: हर client उस API संस्करण पर पिन है जो इसके पहली बार integrate होने पर वर्तमान था और इसे प्रति अनुरोध override कर सकता है। Stripe ने इस दृष्टिकोण को लोकप्रिय बनाया।
2. **संगतता नीति परिभाषित करें।** लिखें कि एक संस्करण के भीतर क्या बदल सकता है (योगात्मक बदलाव) और किसके लिए एक नया चाहिए। Google का AIP-180 ऐसी एक नीति का एक विस्तृत उदाहरण है।
3. **संस्करणों को रूपांतरणों के रूप में लागू करें, forks के रूप में नहीं।** एक वर्तमान domain मॉडल और एक वर्तमान handler रखें। पुराने संस्करण पतली [अडैप्टर](../अडैप्टर/) परतें हैं जो अनुरोधों को वर्तमान आकार तक ऊपर और responses को पुराने आकार तक वापस नीचे अनुवाद करती हैं।
4. **जीवनचक्रों की घोषणा करें।** हर संस्करण की एक support खिड़की है। सेवानिवृत्ति [API डेप्रिकेशन](../api-डेप्रिकेशन/) में वर्णित प्रक्रिया का पालन करती है, `Deprecation` (RFC 9745) और `Sunset` (RFC 8594) response headers जैसे संकेतों का उपयोग करते हुए।

प्रतिभागी हैं:

- **Version identifier**: वह token जिसे client भेजता है और जिस पर server route करता है।
- **Current contract**: सबसे नया प्रतिनिधित्व और व्यवहार, वास्तविक handler द्वारा लागू।
- **Version transformers**: छोटे, क्रमबद्ध फ़ंक्शन जो आसन्न संस्करणों के बीच परिवर्तित करते हैं।
- **Version resolver**: पहचानकर्ता (या client का पिन किया default) पढ़ता है और transformer शृंखला चुनता है।
- **Compatibility policy**: लिखित नियम जो तय करते हैं कि एक बदलाव को नए संस्करण की ज़रूरत है भी या नहीं।

## संरचना

```mermaid
flowchart LR
    C1["Client pinned to 2024-03-01"] --> R["Version resolver"]
    C2["Client on 2025-06-01"] --> R
    R --> H["Current handler (latest contract)"]
    H --> T2["Transformer: 2025-06-01 to 2024-09-15"]
    T2 --> T1["Transformer: 2024-09-15 to 2024-03-01"]
    T1 --> C1
    H --> C2
```

handler हमेशा नवीनतम प्रतिनिधित्व उत्पन्न करता है। एक पुराने client के लिए एक response नवीनतम संस्करण और client के संस्करण के बीच के transformers से होकर गुज़रता है, सबसे नया पहले, हर एक ठीक एक breaking बदलाव को पलटता है। अनुरोध उलटे रूपांतरणों से होकर दूसरी दिशा में बहते हैं। एक संस्करण जोड़ने का मतलब एक transformer जोड़ना है, और एक संस्करण सेवानिवृत्त करने का मतलब एक को हटाना है। पुराने संस्करणों के समर्थन की लागत breaking बदलावों की संख्या के अनुपात में रहती है, endpoints गुणा संस्करणों की संख्या के नहीं।

## उदाहरण

shipment API एक `Api-Version` header में भेजे तिथि-आधारित संस्करण उपयोग करता है, एक प्रति-खाता default के साथ। सबसे पुराने समर्थित संस्करण के बाद से दो breaking बदलाव हुए हैं: `weight` एक object बन गया, और `IN_TRANSIT` को महीन statuses में बाँटा गया।

```typescript
type ApiVersion = "2024-03-01" | "2024-09-15" | "2025-06-01";

const VERSIONS: readonly ApiVersion[] = ["2024-03-01", "2024-09-15", "2025-06-01"];
const LATEST: ApiVersion = "2025-06-01";

type ShipmentStatus = "CREATED" | "PICKED_UP" | "IN_LINEHAUL" | "OUT_FOR_DELIVERY" | "DELIVERED";

// The current (latest) representation.
interface Shipment {
  id: string;
  status: ShipmentStatus;
  weight: { value: number; unit: "KG" | "LB" };
  destinationCountry: string;
}

type Json = Record<string, unknown>;

interface VersionChange {
  // The version that introduced the change; responses for older clients are downgraded.
  introducedIn: ApiVersion;
  description: string;
  downgradeShipment(shipment: Json): Json;
}

const CHANGES: readonly VersionChange[] = [
  {
    introducedIn: "2024-09-15",
    description: "weight became an object with value and unit",
    downgradeShipment(shipment) {
      const weight = shipment.weight as Shipment["weight"];
      const kilograms = weight.unit === "KG" ? weight.value : Math.round(weight.value * 0.45359237 * 1000) / 1000;
      return { ...shipment, weight: kilograms };
    },
  },
  {
    introducedIn: "2025-06-01",
    description: "IN_TRANSIT split into PICKED_UP, IN_LINEHAUL, and OUT_FOR_DELIVERY",
    downgradeShipment(shipment) {
      const inTransit: readonly string[] = ["PICKED_UP", "IN_LINEHAUL", "OUT_FOR_DELIVERY"];
      return inTransit.includes(shipment.status as string) ? { ...shipment, status: "IN_TRANSIT" } : shipment;
    },
  },
];

export class UnsupportedVersionError extends Error {
  readonly status = 400;
  constructor(requested: string) {
    super(`Unsupported Api-Version "${requested}". Supported: ${VERSIONS.join(", ")}`);
  }
}

export function resolveVersion(header: string | null, accountDefault: ApiVersion): ApiVersion {
  if (header === null) return accountDefault;
  if ((VERSIONS as readonly string[]).includes(header)) return header as ApiVersion;
  throw new UnsupportedVersionError(header);
}

export function renderShipment(shipment: Shipment, version: ApiVersion): Json {
  let body: Json = { ...shipment };
  // Apply downgrades newest first, stopping at the client's version.
  for (const change of [...CHANGES].reverse()) {
    if (change.introducedIn > version) body = change.downgradeShipment(body);
  }
  return body;
}
```

handler एक बार लिखा जाता है, नवीनतम मॉडल के विरुद्ध, और संस्करण केवल किनारे पर मायने रखता है:

```typescript
interface Account {
  id: string;
  pinnedVersion: ApiVersion; // set when the account first called the API
}

declare function authenticate(request: Request): Promise<Account>;
declare function loadShipment(accountId: string, id: string): Promise<Shipment | undefined>;

export async function getShipment(request: Request, shipmentId: string): Promise<Response> {
  const account = await authenticate(request);
  let version: ApiVersion;
  try {
    version = resolveVersion(request.headers.get("api-version"), account.pinnedVersion);
  } catch (error) {
    if (error instanceof UnsupportedVersionError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }

  const shipment = await loadShipment(account.id, shipmentId);
  if (!shipment) return Response.json({ error: "Shipment not found" }, { status: 404 });

  const headers = new Headers({ "api-version": version, vary: "Api-Version" });
  if (version === "2024-03-01") {
    headers.set("deprecation", "@1796083200"); // RFC 9745 date: 2026-12-01
    headers.set("sunset", "Tue, 01 Jun 2027 00:00:00 GMT");
  }
  return Response.json(renderShipment(shipment, version), { headers });
}

// A label printer pinned to 2024-03-01 receives:
//   { "id": "shp_81", "status": "IN_TRANSIT", "weight": 12.5, "destinationCountry": "DE" }
// A client sending Api-Version: 2025-06-01 receives:
//   { "id": "shp_81", "status": "IN_LINEHAUL", "weight": { "value": 12.5, "unit": "KG" }, "destinationCountry": "DE" }
```

हर `VersionChange` छोटा है, अलग-थलग परखने योग्य है, और `description` के ज़रिए स्वयं को दस्तावेज़ित करता है, जो एक changelog को खिला सकता है। response वास्तव में उपयोग किए संस्करण को दोहराता है, ताकि clients और support कर्मचारी देख सकें कि कौन सा अनुबंध लागू हुआ। `Vary` header caches को बताता है कि वही URL प्रति संस्करण अलग bodies उत्पन्न करता है।

## कब उपयोग करें

- API के बाहरी या स्वतंत्र रूप से deploy किए clients हैं जिन्हें आप एक साथ upgrade नहीं कर सकते।
- आप API के जीवन में असंगत बदलावों की अपेक्षा करते हैं, जो सार्वजनिक APIs के लिए लगभग हमेशा सच है।
- अनुबंध या service-level agreements ग्राहकों को एक परिभाषित अवधि के लिए स्थिरता का वादा करते हैं।
- कई client पीढ़ियों को सह-अस्तित्व में रहना है, जैसे mobile apps जिन्हें उपयोगकर्ता अद्यतन नहीं करते।
- आपको “इस client को कौन सा अनुबंध मिला?” का एक स्पष्ट, auditable उत्तर चाहिए।

## कब उपयोग न करें

- आपके नियोजित हर बदलाव को योगात्मक रूप से किया जा सकता है। संस्करण गढ़ने पर [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) और [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) clients को प्राथमिकता दें।
- server और clients एक टीम द्वारा एक साथ deploy किए जाते हैं। इसके बजाय दोनों को एक release में बदलें।
- डिज़ाइन के विकल्प के रूप में। हर तिमाही `v2` पर उछलना क्योंकि पहला डिज़ाइन जल्दबाज़ी में था clients को कई संस्करणों में फैलाता है और support लागत गुणा करता है।
- आंतरिक service-to-service कॉलें जहाँ [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) आपको ठीक बता सकते हैं कि एक बदलाव किन उपभोक्ताओं को तोड़ता है, ताकि आप उन्हें सीधे ठीक कर सकें।
- उन व्यवहार बदलावों को छिपाने के लिए जिन्हें clients वैसे भी नोटिस नहीं करेंगे, जैसे प्रदर्शन सुधार। संस्करण अनुबंध बदलावों के लिए हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मौजूदा clients असंगत बदलावों के बावजूद काम करते रहते हैं | हर समर्थित संस्करण परखने, दस्तावेज़ित करने, और सुरक्षित करने का कोड है |
| breaking बदलाव स्पष्ट, नियोजित घटनाएँ बनते हैं | सक्रिय deprecation के बिना clients पुराने संस्करणों पर भटकते और जमा होते हैं |
| संस्करण प्रति अनुरोध एक स्पष्ट, अवलोकनीय अनुबंध है | पथ संस्करण URL स्थान दोहराते हैं; header संस्करण caches और logs से छिपते हैं |
| transformer शृंखलाएँ पुराने संस्करणों को सस्ता रखती हैं | कुछ बदलाव (हटाई क्षमताएँ, नए आवश्यक इनपुट) पूरी तरह रूपांतरित नहीं हो सकते |
| तिथियों और headers के साथ deprecation सक्षम करता है | ऐसे breaking बदलावों को प्रोत्साहित करता है जिनसे योगात्मक डिज़ाइन बच सकता था |

केंद्रीय तनाव बदलने की स्वतंत्रता और सह-अस्तित्व की लागत के बीच है। versioning breaking बदलाव करने की स्वतंत्रता ख़रीदता है, और आपका जोड़ा हर संस्करण एक वादा है जिसे आपको सेवानिवृत्ति तक निभाना होगा। जो टीमें यह अच्छी तरह करती हैं वे एक नए संस्करण को अंतिम उपाय मानती हैं: वे default रूप से योगात्मक बदलाव करती हैं, एक लिखित संगतता नीति रखती हैं, पुराने संस्करणों को एक codebase पर रूपांतरणों के रूप में लागू करती हैं, और versioning को एक दृढ़ [API डेप्रिकेशन](../api-डेप्रिकेशन/) प्रक्रिया के साथ जोड़ती हैं ताकि पुराने संस्करण वास्तव में चले जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पथों में केवल मुख्य संस्करण उजागर करें।** [semantic versioning](https://en.wikipedia.org/wiki/Semantic_versioning) के अर्थ में minor और patch स्तर परिभाषा से संगत हैं और clients से URLs बदलवाने नहीं चाहिए।
- **लिखें कि “breaking” का क्या मतलब है।** व्यवहार बदलाव शामिल करें: सख़्त सत्यापन, नए आवश्यक fields, बदले defaults, अलग त्रुटि codes, और सख़्त होने के लिए ज्ञात clients के लिए नए enum मान।
- **असंस्करणित अनुरोधों को जानबूझकर default करें।** या तो उन्हें अस्वीकार करें या उन्हें एक संग्रहीत प्रति-client संस्करण पर पिन करें। असंस्करणित clients को चुपचाप “नवीनतम” serve करना ही वह तरीक़ा है जिससे breaking बदलाव लीक होते हैं।
- **हर समर्थित संस्करण परखें।** हर संस्करण के विरुद्ध contract test suite चलाएँ; transformer शृंखलाएँ इसे सस्ता बनाती हैं।
- **webhooks और events को भी version करें।** clients को धकेले payloads को उसी pinning की ज़रूरत है, वरना एक webhook बदलाव उन integrations को तोड़ता है जिन्होंने कभी API नहीं बुलाया।
- **संस्करण उपयोग ट्रैक करें।** प्रति संस्करण और प्रति client metrics बताते हैं कि एक sunset से पहले किससे संपर्क करना है, और कब एक संस्करण हटाना सुरक्षित है।
- **hypermedia कुछ बदलावों में मदद करता है।** अगर clients URLs बनाने के बजाय links का पालन करते हैं, तो संसाधनों को खिसकाने के लिए संस्करण की ज़रूरत ही नहीं; [HATEOAS](../hateoas/) देखें।
- **संसाधन नाम prefix में संस्करण उपयोग करें।** [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/) के साथ, `/v1/` संसाधन नाम से पहले बैठता है और संसाधन की पहचान का हिस्सा नहीं है।

## ज्ञात उपयोग

- गूगल क्लाउड एपीआई पथ में मुख्य संस्करण (`v1`, `v2`) उजागर करते हैं और pre-release सतहों के लिए `v1beta1` जैसे channels उपयोग करते हैं, जैसा AIP-185 में वर्णित है।
- एज़्योर REST APIs हर अनुरोध पर एक तिथि मान के साथ एक `api-version` query parameter की माँग करते हैं।
- स्ट्राइप हर खाते को एक दिनांकित API संस्करण पर पिन करता है, इसे override करने के लिए एक `Stripe-Version` header स्वीकार करता है, और पुराने संस्करणों को पीछे की ओर रूपांतरणों के रूप में लागू करता है।
- गिटहब का REST API `X-GitHub-Api-Version` header से चुने तिथि-आधारित संस्करण उपयोग करता है।
- कुबेरनेटीज़ हर संसाधन प्रकार के कई संस्करण (उदाहरण के लिए `v1beta1` और `v1`) serve करता है और server पर उनके बीच परिवर्तित करता है।

## संबंधित पैटर्न

- [API डेप्रिकेशन](../api-डेप्रिकेशन/): पुराने संस्करणों की घोषणा और सेवानिवृत्ति की प्रक्रिया; deprecation के बिना versioning केवल जमा करता है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): कई बदलावों को चरणों में संगत बनाता है, नए संस्करण से पूरी तरह बचते हुए।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): अज्ञात fields अनदेखा करने वाले clients एक संस्करण के भीतर योगात्मक बदलावों को सुरक्षित बनाते हैं।
- [कंटेंट नेगोशिएशन](../कंटेंट-नेगोशिएशन/): media type versioning के पीछे का तंत्र।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): बताता है कि एक बदलाव किन उपभोक्ताओं को तोड़ेगा, अक्सर दिखाते हुए कि एक नया संस्करण अनावश्यक है।
- [अडैप्टर](../अडैप्टर/): हर संस्करण transformer आसन्न अनुबंधों के बीच एक adapter है।
- [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/) और [HATEOAS](../hateoas/): डिज़ाइन जो घटाते हैं कि आपको कितनी बार एक नए संस्करण की ज़रूरत है।

## संदर्भ और आगे पढ़ने के लिए

- Google, “AIP-185: API Versioning”, API Improvement Proposals। <https://google.aip.dev/185>
- Google, “AIP-180: Backwards compatibility”, API Improvement Proposals। <https://google.aip.dev/180>
- Microsoft, “Microsoft REST API Guidelines” (Azure REST API दिशानिर्देशों सहित)। <https://github.com/microsoft/api-guidelines>
- Brandur Leach, “APIs as infrastructure: future-proofing Stripe with versioning”, Stripe blog, 2017। <https://stripe.com/blog/api-versioning>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022। <https://api-patterns.org/>
- JJ Geewax, *API Design Patterns*, Manning, 2021। <https://www.manning.com/books/api-design-patterns>
- Erik Wilde, “The Sunset HTTP Header Field”, RFC 8594, IETF, 2019। <https://www.rfc-editor.org/rfc/rfc8594>
- “The Deprecation HTTP Response Header Field”, RFC 9745, IETF, 2025। <https://www.rfc-editor.org/rfc/rfc9745>
- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia, “Software versioning”। <https://en.wikipedia.org/wiki/Software_versioning>
