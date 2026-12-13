---
title: ट्रैफ़िक मिररिंग
slug: ट्रैफ़िक-मिररिंग
category: devops
kind: pattern
summary: live production अनुरोधों को एक सर्विस के नए संस्करण पर copy करें, इसके responses त्यागें, और इसके व्यवहार की वर्तमान संस्करण से तुलना करें ताकि आप उपयोगकर्ताओं के कभी इसे देखे बिना वास्तविक traffic पर इसे परख सकें।
aliases:
  - ट्रैफ़िक मिररिंग
  - ट्रैफ़िक शैडोइंग
  - शैडो ट्रैफ़िक
  - अनुरोध मिररिंग
  - Traffic Mirroring
  - Traffic Shadowing
  - Shadow Traffic
  - Request Mirroring
tags:
  - deployment
  - testing-in-production
  - service-mesh
  - risk-reduction
related:
  - डार्क-लॉन्च
  - कैनरी-रिलीज़
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - सर्विस-मेश
  - साइडकार
  - आइडेम्पोटेंसी-की
  - फ़ीचर-टॉगल
  - गेटवे-रूटिंग
---
# ट्रैफ़िक मिररिंग

## सारांश

Traffic mirroring हर live अनुरोध (या उनके एक नमूने) की एक प्रति एक सर्विस के दूसरे, “shadow” deployment पर रखता है। प्राथमिक deployment उपयोगकर्ता को हमेशा की तरह उत्तर देता है; shadow के उत्तर फेंक दिए जाते हैं या केवल तुलना किए जाते हैं। आप एक नए संस्करण को वास्तविक production traffic को, वास्तविक मात्रा में, शून्य उपयोगकर्ता उजागर होने के साथ संभालते देख पाते हैं।

## अन्य नाम

ट्रैफ़िक शैडोइंग (Traffic Shadowing), शैडो ट्रैफ़िक (Shadow Traffic), अनुरोध मिररिंग (Request Mirroring)। यह विचार networking में [port mirroring](https://en.wikipedia.org/wiki/Port_mirroring) को प्रतिबिंबित करता है, जहाँ एक switch packets को एक निगरानी port पर copy करता है, एक परत ऊपर application अनुरोधों पर लागू।

## उद्देश्य

एक सर्विस के नए संस्करण को वास्तविक production अनुरोधों की पूरी विविधता और मात्रा के विरुद्ध परखें, किसी उपयोगकर्ता के इसके responses पर निर्भर होने से पहले, infrastructure परत पर traffic दोहराकर और परिणामों की band से बाहर तुलना करके।

## समस्या

एक logistics कंपनी अपनी shipping-rate सर्विस फिर से लिख रही है। पुरानी सर्विस एक दस साल पुराना monolith module है जिसमें सैकड़ों carrier-विशिष्ट नियम हैं, कई अदस्तावेज़ित। नई सर्विस में संपूर्ण unit tests हैं, लेकिन टीम जानती है कि tests नियमों की उनकी समझ को encode करते हैं, स्वयं नियमों को नहीं। सही व्यवहार का एकमात्र पूर्ण विनिर्देश वास्तविक अनुरोधों पर पुरानी सर्विस का output है।

एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) 1 प्रतिशत ग्राहकों को नई rates देखने देगा, और उनमें से कुछ ग़लत होंगी, जिसका मतलब है ग़लत कीमत वाले shipments और नाराज़ account managers। एक [डार्क लॉन्च](../डार्क-लॉन्च/) को नई सर्विस बुलाने के लिए पुराने monolith को संशोधित करना होगा, जिसे टीम न छूने की कोशिश कर रही है। वे जो चाहते हैं वह हर वास्तविक rate अनुरोध को नई सर्विस के विरुद्ध फिर से चलाना, इसके उत्तर की पुराने से तुलना करना, और दोनों के सहमत होने तक विसंगतियाँ ठीक करना है, सब ग्राहकों के देखे जाने वाले को बदले या legacy कोड संपादित किए बिना।

## संदर्भ और प्रभावी कारक

- **वास्तविक traffic ज़मीनी सच्चाई है।** production अनुरोधों में ऐसे संयोजन होते हैं जिन्हें परखने के बारे में किसी ने नहीं सोचा।
- **उपयोगकर्ता अछूते रहने चाहिए।** नए संस्करण से ग़लत उत्तर कभी एक ग्राहक तक नहीं पहुँचने चाहिए।
- **writes कठिन हिस्सा हैं।** एक read दोहराना हानिरहित है। “shipment बनाएँ” या “card charge करें” दोहराना दोहरे shipments और दोहरे charges बना सकता है।
- **mirroring में क्षमता लगती है।** shadow को mirrored हिस्सा संभालने के लिए पर्याप्त संसाधन चाहिए, और proxy को अनुरोध दोहराने के लिए गुंजाइश चाहिए।
- **प्राथमिक पथ धीमा नहीं होना चाहिए।** mirror अतुल्यकालिक होना चाहिए; एक धीमा shadow कभी वास्तविक response में देरी नहीं करना चाहिए।
- **तुलना शोरगुल वाली है।** timestamps, उत्पन्न IDs, और अनिर्धारक क्रम हर कॉल पर भिन्न होते हैं, एक ही संस्करण की दो प्रतियों के बीच भी।
- **गोपनीयता नियम फिर भी लागू होते हैं।** mirrored अनुरोध वास्तविक उपयोगकर्ता डेटा को एक नए घटक में ले जाते हैं, कभी-कभी एक नए वातावरण में।

## समाधान

सर्विस के सामने एक proxy (एक [सर्विस मेश](../सर्विस-मेश/) sidecar, एक API gateway, या एक reverse proxy) विन्यस्त करें ताकि हर अनुरोध को हमेशा की तरह प्राथमिक पर भेजे और, अतुल्यकालिक रूप से, एक प्रति shadow deployment पर। proxy केवल प्राथमिक का response लौटाता है। mirrored अनुरोधों को चिह्नित करें (Istio और Envoy Host header में `-shadow` जोड़ते हैं; आप अपना header भी जोड़ सकते हैं) ताकि shadow उन्हें पहचान सके और दुष्प्रभाव दबा सके। यह जानने के लिए कि shadow सही है, केवल स्वस्थ नहीं, दोनों responses पकड़ें और उनकी तुलना करें, भिन्न होने के लिए ज्ञात fields को अनदेखा करते हुए।

प्रतिभागी हैं:

- **Mirroring proxy**: अनुरोध दोहराता है, प्रतियाँ fire-and-forget भेजता है, कभी shadow की प्रतीक्षा नहीं करता।
- **Primary**: वर्तमान संस्करण, जिसके responses उपयोगकर्ताओं को जाते हैं।
- **Shadow**: उम्मीदवार संस्करण, प्रतियाँ पाता।
- **Side-effect guard**: shadow में कोड जो एक अनुरोध के mirrored होने पर writes और बाहरी कॉलों को no-ops में बदलता है, या उन्हें अलग test stores पर route करता है।
- **Comparator** (वैकल्पिक): एक ही अनुरोध के लिए प्राथमिक और shadow responses इकट्ठा करता है और अंतर रिपोर्ट करता है। Twitter का Diffy यह जानने के लिए प्राथमिक का एक दूसरा instance जोड़ता है कि कौन से fields एक जैसे संस्करणों के बीच भी शोरगुल वाले हैं, और उन्हें फ़िल्टर करता है।

यह अपने पड़ोसियों से कैसे भिन्न है:

- **[डार्क लॉन्च](../डार्क-लॉन्च/)** application के अंदर से नया कोड चलाता है, जो चुनता है कि क्या बुलाना है। mirroring network परत पर होती है, caller में कोई application बदलाव नहीं चाहिए, और पूरे अनुरोधों को एक पूरे अलग deployment पर दोहराती है।
- **[कैनरी रिलीज़](../कैनरी-रिलीज़/)** वास्तविक उपयोगकर्ताओं को नए संस्करण पर भेजता है और इसके responses लौटाता है। mirroring कभी shadow के responses नहीं लौटाती, इसलिए यह केवल वही पता लगा सकती है जो आप मापते हैं, लेकिन यह एक ग़लत उत्तर से उपयोगकर्ताओं को चोट नहीं पहुँचा सकती।
- **[ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/)** यह switch करने से संबंधित है कि कौन सा संस्करण live है। mirroring switch से पहले वास्तविक traffic के साथ निष्क्रिय वातावरण सत्यापित करने का एक तरीक़ा है।

## संरचना

```mermaid
flowchart LR
    Client[Client] --> Proxy{Mirroring proxy}
    Proxy -- request --> Primary[Primary v1]
    Primary -- response --> Proxy
    Proxy -- response --> Client
    Proxy -. copy, fire and forget .-> Shadow[Shadow v2]
    Shadow -. response discarded .-> Comparator[Comparator]
    Primary -. response copy .-> Comparator
    Shadow --> Guard[Side-effect guard]
```

client केवल प्राथमिक देखता है। proxy प्रतीक्षा किए बिना अनुरोध की एक प्रति shadow को भेजता है। shadow इसे अपने side-effect guard सक्रिय रहते process करता है, इसलिए यह वही उत्तर गणना करता है जो यह एक उपयोगकर्ता को देता लेकिन कुछ वास्तविक नहीं लिखता। comparator, अगर मौजूद हो, एक अनुरोध पहचानकर्ता द्वारा keyed दोनों responses पाता है और अंतर रिपोर्ट करता है।

## उदाहरण

अधिकांश सिस्टमों में mirroring स्वयं infrastructure विन्यास है। उदाहरण के लिए, एक Istio VirtualService `rates` traffic का 100 प्रतिशत `v1` पर route करती है, एक `mirror` के साथ जो `v2` की ओर इशारा करता है और 10 का एक `mirrorPercentage`। application पक्ष के अभी भी दो काम हैं: shadow को दुष्प्रभाव दबाने होंगे, और किसी चीज़ को परिणामों की तुलना करनी होगी। पहला block नई rate सर्विस में एक guard दिखाता है।

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext { requestId: string; shadow: boolean }
const context = new AsyncLocalStorage<RequestContext>();

export function isShadowRequest(headers: Record<string, string | undefined>): boolean {
  // Istio and Envoy append "-shadow" to the host; we also set an explicit header at the gateway.
  return headers["x-shadow-request"] === "true" || (headers.host ?? "").endsWith("-shadow");
}

export function withRequestContext<T>(headers: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const requestId = headers["x-request-id"] ?? crypto.randomUUID();
  return context.run({ requestId, shadow: isShadowRequest(headers) }, fn);
}

interface QuoteRepository { save(quote: RateQuote): Promise<void> }
interface RateQuote { requestId: string; carrier: string; service: string; amountCents: number; currency: string }

/** Wraps any repository so shadow requests never write to the real store. */
export class ShadowSafeQuoteRepository implements QuoteRepository {
  constructor(private readonly real: QuoteRepository, private readonly shadowSink: QuoteRepository) {}

  async save(quote: RateQuote): Promise<void> {
    const ctx = context.getStore();
    return ctx?.shadow ? this.shadowSink.save(quote) : this.real.save(quote);
  }
}
```

दूसरा block एक हल्का comparator है। दोनों संस्करण हर अनुरोध ID के लिए अपने responses एक तुलना topic पर प्रकाशित करते हैं; comparator उन्हें जोड़ता है, शोरगुल वाले fields को सामान्य करता है, और field द्वारा बेमेल गिनता है ताकि आप पहले सबसे बड़ी श्रेणियाँ ठीक कर सकें।

```typescript
interface CapturedResponse {
  requestId: string;
  role: "primary" | "shadow";
  status: number;
  body: unknown;
}

type Diff = { path: string; primary: unknown; shadow: unknown };

const NOISY_FIELDS = new Set(["quoteId", "generatedAt", "traceId"]);

export function diff(a: unknown, b: unknown, path = "$"): Diff[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return [{ path, primary: a, shadow: b }];
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Diff[] = [];
  for (const key of keys) {
    if (NOISY_FIELDS.has(key)) continue;
    out.push(...diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`));
  }
  return out;
}

export class ShadowComparator {
  private readonly pending = new Map<string, CapturedResponse>();
  readonly mismatchesByPath = new Map<string, number>();
  compared = 0;
  matched = 0;

  constructor(private readonly onMismatch: (requestId: string, diffs: Diff[]) => void) {}

  accept(response: CapturedResponse): void {
    const other = this.pending.get(response.requestId);
    if (!other) {
      this.pending.set(response.requestId, response);
      return;
    }
    this.pending.delete(response.requestId);
    const primary = response.role === "primary" ? response : other;
    const shadow = response.role === "shadow" ? response : other;

    this.compared++;
    const diffs = primary.status === shadow.status
      ? diff(primary.body, shadow.body)
      : [{ path: "$status", primary: primary.status, shadow: shadow.status }];
    if (diffs.length === 0) {
      this.matched++;
      return;
    }
    for (const d of diffs) this.mismatchesByPath.set(d.path, (this.mismatchesByPath.get(d.path) ?? 0) + 1);
    this.onMismatch(primary.requestId, diffs);
  }

  matchRate(): number {
    return this.compared === 0 ? 1 : this.matched / this.compared;
  }
}

// Usage: consume captured responses from a queue and report daily.
const comparator = new ShadowComparator((id, diffs) =>
  console.warn(`rate mismatch ${id}`, diffs.slice(0, 5)),
);
declare function subscribe(topic: string, handler: (msg: CapturedResponse) => void): void;
subscribe("rates.responses", (msg) => comparator.accept(msg));
```

एक production comparator बिना जोड़ी वाली प्रविष्टियों को भी समाप्त करता है (shadow time out हो सकता है), memory सीमित करने के लिए नमूना लेता है, और बाद की समीक्षा के लिए बेमेल संग्रहीत करता है। field-स्तरीय गिनतियाँ काम चलाती हैं: “`$.amountCents` 2.1 प्रतिशत अनुरोधों पर भिन्न है, ज़्यादातर एक carrier के लिए” पीछा करने के लिए एक ठोस bug है।

## कब उपयोग करें

- आप एक सर्विस बदल रहे या फिर से लिख रहे हैं और वास्तविक traffic पर पुरानी का व्यवहार आपके पास सबसे अच्छा विनिर्देश है।
- आपको switch करने से पहले पूर्ण production load पर एक नए संस्करण के प्रदर्शन और संसाधन उपयोग को सत्यापित करना है।
- सर्विस ज़्यादातर reads है, या इसके writes विश्वसनीय रूप से redirect या दबाए जा सकते हैं।
- आपके पास एक proxy परत (service mesh, gateway, load balancer) है जो अनुरोध दोहरा सकती है, इसलिए callers को कोई कोड बदलाव नहीं चाहिए।
- pre-production tests पास होते रहते हैं जबकि production आपको चौंकाता रहता है।

## कब उपयोग न करें

- जब अनुरोध ऐसे दुष्प्रभाव ट्रिगर करते हैं जिन्हें shadow दबा नहीं सकता: भुगतान, emails, तीसरे पक्षों को कॉलें जो प्रति अनुरोध bill करते हैं या [idempotent](https://en.wikipedia.org/wiki/Idempotence) नहीं हैं।
- जब shadow प्राथमिक के साथ एक डेटाबेस साझा करता है और इसमें लिखेगा। दोहराए writes डेटा दूषित करते हैं; shadow को अपना store या एक dry-run mode दें।
- जब आपको सीखना है कि उपयोगकर्ता कैसे प्रतिक्रिया करते हैं। वे कभी shadow नहीं देखते; [A/B टेस्टिंग](../a-b-टेस्टिंग/) उपयोग करें।
- जब क्षमता तंग है। traffic का 100 प्रतिशत mirror करना सर्विस परत और shadow द्वारा बुलाई किसी भी चीज़ पर load लगभग दोगुना करता है।
- जब नया व्यवहार केवल एक मौजूदा सर्विस के एक अकेले कोड पथ के अंदर मायने रखता है। एक [डार्क लॉन्च](../डार्क-लॉन्च/) या एक in-process प्रयोग सरल है।
- जब नियम shadow के वातावरण में व्यक्तिगत डेटा copy करने से मना करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| शून्य उपयोगकर्ता प्रभाव के साथ वास्तविक production traffic | दुष्प्रभावों को दबाना या अलग करना होगा, जिसमें वास्तविक काम लगता है |
| callers में कोई बदलाव नहीं; proxy में विन्यस्त | shadow और इसके द्वारा बुलाई किसी भी चीज़ के लिए अतिरिक्त infrastructure लागत |
| तुलना द्वारा शुद्धता सत्यापित करता है, केवल स्वास्थ्य नहीं | response तुलना शोरगुल वाली है और सामान्यीकरण चाहिए |
| वास्तविक load पर latency और संसाधन उपयोग मापता है | उपयोगकर्ता-सामने व्यवहार या दबाए writes में समस्याएँ प्रकट नहीं कर सकता |
| आपके पुनरावृत्ति करते दिनों या हफ़्तों तक चलाना सुरक्षित | stateful प्रवाह (session क्रम) सार्थक रूप से replay नहीं हो सकते |

केंद्रीय तनाव निष्ठा और अलगाव के बीच है। shadow जितना अधिक एक वास्तविक deployment की तरह व्यवहार करता है (लिखना, downstream सर्विसें बुलाना), उतना अधिक यह परखता है और उतना अधिक जोखिम कि यह वास्तविक दुनिया में रिसे। अधिकांश टीमें इसे reads को स्वतंत्र रूप से mirror करके, writes को एक स्पष्ट shadow flag से सुरक्षित करके, और यह स्वीकार करके हल करती हैं कि write पथों को पूरी तरह सत्यापित होने के लिए एक अलग तकनीक, जैसे एक canary, चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **downstream कॉलें गुणित होती हैं।** सर्विस A को एक mirrored अनुरोध B, C, और D को बुला सकता है। तय करें कि वे कॉलें वास्तविक निर्भरताओं (उनके load और दुष्प्रभावों के साथ) पर जाती हैं या stubs पर, और shadow चिह्न आगे बढ़ाएँ ताकि हर hop जाने।
- **100 प्रतिशत पर जाने से पहले नमूना लें।** कुछ प्रतिशत से शुरू करें और shadow का आकार तदनुसार रखें।
- **सीमित संसाधनों के साथ mirror करें।** shadow धीमा होने पर proxy को mirror प्रतियों को queue करने के बजाय गिराना चाहिए; Istio और Envoy इसी कारण से mirrors fire-and-forget भेजते हैं।
- **mirrored traffic को मायने रखने वाले metrics से बाहर रखें।** billing, analytics, और rate limits को shadow अनुरोध अनदेखा करने चाहिए, वरना आपके dashboards दोहरी गिनती करेंगे।
- **shadow को production की तरह सुरक्षित करें।** यह production डेटा process करता है, इसलिए वही पहुँच नियंत्रण, logging नियम, और प्रतिधारण लागू होते हैं।
- **record और replay एक विविधता है।** GoReplay जैसे उपकरण traffic को बाद में एक test वातावरण के विरुद्ध replay करने के लिए पकड़ते हैं, तात्कालिकता को पूर्ण अलगाव के बदले देते हुए।

## ज्ञात उपयोग

- इस्टियो की VirtualService traffic को दूसरे subset पर shadow करने के लिए `mirror` और `mirrorPercentage` का समर्थन करती है।
- एनवॉय का route विन्यास runtime-नियंत्रित sampling के साथ `request_mirror_policies` का समर्थन करता है।
- एनजिनएक्स एक `ngx_http_mirror_module` प्रदान करता है जो mirror subrequests भेजता है।
- ट्विटर का Diffy (अब OpenDiffy के रूप में अनुरक्षित) शोर फ़िल्टर करने के लिए वर्तमान संस्करण के एक प्राथमिक और एक द्वितीयक instance के विरुद्ध एक उम्मीदवार से responses की तुलना करता है।
- एडब्ल्यूएस VPC Traffic Mirroring elastic network interfaces से network packets copy करता है, network-परत समकक्ष।

## संबंधित पैटर्न

- [डार्क लॉन्च](../डार्क-लॉन्च/): छिपे परिणामों के साथ नए कोड का in-process आह्वान; mirroring इसका infrastructure-स्तरीय समकक्ष है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): सामान्य अगला क़दम, जहाँ वास्तविक उपयोगकर्ता नए संस्करण के responses देखते हैं।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): mirroring cutover से पहले निष्क्रिय वातावरण सत्यापित कर सकती है।
- [सर्विस मेश](../सर्विस-मेश/): mirroring विन्यस्त करने की सबसे सामान्य जगह।
- [साइडकार](../साइडकार/): traffic दोहराने वाला proxy अक्सर हर instance के बगल में एक sidecar के रूप में चलता है।
- [गेटवे रूटिंग](../गेटवे-रूटिंग/): एक API gateway किनारे पर mirroring कर सकता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): जहाँ उनसे बचा नहीं जा सकता वहाँ दोहराए writes को हानिरहित बनाने में मदद करता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): shadow-पक्ष व्यवहार switch कर सकता है, जैसे कौन से writes दबाए जाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Istio दस्तावेज़ीकरण, “Mirroring”। <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Envoy दस्तावेज़ीकरण, “Route components (proto)”, `RouteAction.RequestMirrorPolicy`। <https://www.envoyproxy.io/docs/envoy/latest/api-v3/config/route/v3/route_components.proto>
- NGINX दस्तावेज़ीकरण, “Module ngx_http_mirror_module”। <https://nginx.org/en/docs/http/ngx_http_mirror_module.html>
- OpenDiffy, Diffy source repository। <https://github.com/opendiffy/diffy>
- GoReplay source repository। <https://github.com/buger/goreplay>
- Alec Warner और Štěpán Davidovič, “Canarying Releases”, *The Site Reliability Workbook* में, O'Reilly, 2018। दो संस्करणों की तुलना के मूल्यांकन पक्ष के लिए उपयोगी। <https://sre.google/workbook/canarying-releases/>
- Martin Fowler, “DarkLaunching”, martinfowler.com, 2020। <https://martinfowler.com/bliki/DarkLaunching.html>
- Wikipedia, “Port mirroring”। <https://en.wikipedia.org/wiki/Port_mirroring>
