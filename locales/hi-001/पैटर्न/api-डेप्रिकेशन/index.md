---
title: API डेप्रिकेशन
slug: api-डेप्रिकेशन
category: api-design
kind: pattern
summary: एक API, संस्करण, endpoint, या field को बस बंद करने के बजाय एक घोषित, machine-पठनीय, मापी गई प्रक्रिया के ज़रिए सेवानिवृत्त करें।
aliases:
  - एपीआई डेप्रिकेशन
  - एपीआई अप्रचलन
  - अप्रचलन और सनसेट
  - एपीआई सेवानिवृत्ति
  - सनसेटिंग
  - API Deprecation
  - Deprecation and Sunset
  - API Retirement
  - Sunsetting
tags:
  - http
  - api-lifecycle
  - backward-compatibility
  - evolution
related:
  - api-वर्ज़निंग
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - टॉलरेंट-रीडर
  - प्रॉब्लम-डिटेल्स
  - api-गेटवे
---
# API डेप्रिकेशन

## सारांश

API deprecation एक API के हिस्से की प्रबंधित सेवानिवृत्ति है: एक endpoint, एक field, एक parameter, या एक पूरा संस्करण। आप घोषणा करते हैं कि यह अप्रचलित है, `Deprecation` और `Sunset` HTTP headers के साथ हर response में और अपने API विवरण में इसका संकेत देते हैं, मापते हैं कि कौन अभी भी इसे उपयोग करता है, उन clients को आगे बढ़ने में मदद करते हैं, और केवल तब इसे एक प्रकाशित तिथि पर हटाते हैं। लक्ष्य हटाने को उबाऊ बनाना है।

## अन्य नाम

अप्रचलन और सनसेट (Deprecation and Sunset), एपीआई सेवानिवृत्ति, सनसेटिंग। *Patterns for API Design* नामक पुस्तक आक्रामक अप्रचलन, सीमित जीवनकाल गारंटी, और उत्पादन में दो जैसे संबंधित जीवनचक्र पैटर्नों को कवर करती है।

## उद्देश्य

एक API के अप्रचलित हिस्सों को उन पर निर्भर clients को चौंकाए बिना हटाएँ, उन clients को पहले से, machine-पठनीय सूचना, एक migration पथ, और एक दृढ़ तिथि देकर, और अंतिम हटाने को आशा के बजाय देखे गए उपयोग पर आधारित करके।

## समस्या

एक logistics कंपनी के shipment API में एक endpoint है, `GET /v1/shipments/{id}/track`, जो एक carrier के पुराने web पृष्ठ को खुरचता है। carrier छह महीने में वह पृष्ठ बंद कर रहा है, और एक बेहतर endpoint, `GET /v2/shipments/{id}/events`, पहले से मौजूद है। टीम developer blog पर एक नोट post करती है और तीन महीने में पुराने endpoint को हटाने की योजना बनाती है।

हटाने के दिन, support tickets बरसते हैं। एक बड़े retailer का गोदाम सिस्टम, दो साल पहले चले गए एक contractor द्वारा बनाया, अभी भी हर कुछ मिनट पुराने endpoint को बुलाता है। retailer में कोई developer blog नहीं पढ़ता। app stores में अभी भी तीन mobile app संस्करण इसे बुलाते हैं। टीम घबराहट में endpoint बहाल करती है और अब कोई अंदाज़ा नहीं कि इसे कितने समय तक रहना होगा।

विफलता इसे हटाने का निर्णय नहीं थी। यह थी कि हटाना मनुष्यों के एक घोषणा पढ़ने पर निर्भर था, किसी ने नहीं मापा कि कौन अभी भी endpoint बुलाता है, और clients के पास अपने logs या tooling में deprecation नोटिस करने का कोई तरीक़ा नहीं था। [Hyrum's law](https://en.wikipedia.org/wiki/Hyrum%27s_law) पूरी ताक़त से लागू होता है: पर्याप्त उपयोगकर्ताओं के साथ, कोई हर अवलोकनीय व्यवहार पर निर्भर है, उन पर भी जिन्हें आपने अस्पष्ट समझा।

## संदर्भ और प्रभावी कारक

- **APIs को विकसित होना चाहिए।** सुरक्षा सुधार, नए डेटा स्रोत, और बेहतर डिज़ाइन कुछ हिस्सों को अप्रचलित बनाते हैं।
- **हर endpoint की एक वहन लागत है।** पुराने कोड पथों को tests, सुरक्षा patches, निगरानी, और on-call ध्यान चाहिए।
- **आप client release चक्र नियंत्रित नहीं करते।** partners तिमाही deploy करते हैं; mobile apps वर्षों तक devices पर टिके रहते हैं।
- **घोषणाएँ सब तक नहीं पहुँचतीं।** developers नौकरियाँ बदलते हैं, integrations contractors द्वारा बनाए जाते हैं, और emails अनिगरानी पतों पर जाते हैं।
- **हटाना एक breaking बदलाव है।** [backward compatibility](https://en.wikipedia.org/wiki/Backward_compatibility) के लिए, सबसे सुरक्षित बदलाव कोई नहीं है, जो हमेशा के लिए एक विकल्प नहीं।
- **भरोसा एक संपत्ति है।** अचानक चीज़ें हटाने वाले प्रदाता integrators खोते हैं; कभी कुछ न हटाने वाले प्रदाता कचरा जमा करते हैं।

## समाधान

deprecation को स्पष्ट चरणों वाले एक जीवनचक्र के रूप में मानें, और हर चरण को मनुष्यों और machines दोनों के लिए दृश्य बनाएँ।

1. **एक नीति तय और प्रकाशित करें।** प्रति स्थिरता स्तर न्यूनतम सूचना अवधियों के लिए पहले से प्रतिबद्ध हों (उदाहरण के लिए, सामान्य रूप से उपलब्ध APIs के लिए 12 महीने, beta के लिए 90 दिन)। clients तभी योजना बना सकते हैं जब नियम पहली deprecation से पहले ज्ञात हों।
2. **पहले प्रतिस्थापन दें।** बिना विकल्प के कुछ अप्रचलित करना केवल चिंता पैदा करता है। उत्तराधिकारी ship करें, अक्सर एक नए [API संस्करण](../api-वर्ज़निंग/) के रूप में, और migration दस्तावेज़ित करें।
3. **इसे हर जगह अप्रचलित चिह्नित करें।**
   - API विवरण में: operations, parameters, और schema properties पर OpenAPI का `deprecated: true`, ताकि उत्पन्न SDKs (software development kits) और दस्तावेज़ीकरण इसे flag करें।
   - responses में: `Deprecation` header (RFC 9745) कहता है कि संसाधन अप्रचलित है या होगा, `Deprecation: @1767225599` जैसी एक संरचित तिथि के रूप में। `Sunset` header (RFC 8594) वह HTTP तिथि देता है जिसके बाद संसाधन के उत्तर देना बंद करने की अपेक्षा है। `rel="deprecation"` या `rel="sunset"` वाला एक `Link` header मानव-पठनीय विवरण की ओर इशारा करता है।
4. **उपयोग मापें।** अप्रचलित सुविधाओं की हर कॉल को client पहचान (API key, OAuth client ID, या user agent) के साथ दर्ज करें। यह बताता है कि किससे संपर्क करना है और कब हटाना वास्तव में सुरक्षित है।
5. **शेष उपयोगकर्ताओं से सीधे संपर्क करें।** सक्रिय keys के मालिकों को email करने, support tickets खोलने, और बड़े ग्राहकों के लिए account managers तक बढ़ाने के लिए उपयोग डेटा उपयोग करें।
6. **हटाने से पहले बढ़ाएँ।** वैकल्पिक रूप से निर्धारित **brownouts** चलाएँ: छोटी, घोषित खिड़कियाँ जिनके दौरान अप्रचलित सुविधा त्रुटियाँ लौटाती है, ताकि अनदेखे integrations ज़ोर से विफल हों जब उन्हें ठीक करने का अभी भी समय हो।
7. **sunset तिथि पर हटाएँ।** एक भ्रमित करने वाले `404` या `500` के बजाय migration मार्गदर्शिका से link करती एक [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/) body के साथ `410 Gone` लौटाएँ। route हटाने से पहले कुछ समय के लिए वह response बनाए रखें।

प्रतिभागी हैं **API प्रदाता**, जो नीति और समय-रेखा का मालिक है; **deprecation registry**, अप्रचलित सुविधाओं, तिथियों, और links को सूचीबद्ध करता एक अकेला विन्यास; **signaling middleware**, अक्सर एक [API गेटवे](../api-गेटवे/) में, जो headers जोड़ता है और उपयोग दर्ज करता है; **usage analytics** जो शेष clients की पहचान करते हैं; और **clients**, जिनकी tooling को संकेत सामने लाने चाहिए।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Deprecated: replacement shipped, policy notice starts
    Deprecated --> Deprecated: Deprecation + Sunset headers, usage tracked, owners contacted
    Deprecated --> Brownout: sunset approaching, usage still above zero
    Brownout --> Deprecated: brownout window ends
    Deprecated --> Retired: sunset date reached
    Retired --> Retired: 410 Gone with migration link
    Retired --> [*]: route deleted after grace period
```

एक सुविधा तब तक **Active** है जब तक इसका प्रतिस्थापन मौजूद न हो। deprecation पर, यह पहले की तरह ही काम करती रहती है, लेकिन हर response `Deprecation`, `Sunset`, और `Link` headers वहन करता है, और हर कॉल प्रति client गिनी जाती है। जैसे-जैसे sunset तिथि क़रीब आती है, टीम शेष उपयोगकर्ताओं से संपर्क करती है और brownouts चला सकती है। sunset तिथि पर सुविधा **Retired** है: अनुरोधों को एक `410 Gone` मिलता है जो समझाता है कि कहाँ जाना है। केवल उस response के पर्याप्त समय तक रहने के बाद कोड हटाया जाता है।

## उदाहरण

shipment API अपनी deprecations एक registry में घोषित करता है। एक middleware फ़ंक्शन headers जोड़ता है, उपयोग दर्ज करता है, और brownouts और सेवानिवृत्ति लागू करता है।

```typescript
interface DeprecationPolicy {
  route: RegExp;
  deprecatedAt: Date;
  sunsetAt: Date;
  migrationGuide: string;
  replacement: string;
  brownouts: { start: Date; end: Date }[];
}

const DEPRECATIONS: DeprecationPolicy[] = [
  {
    route: /^\/v1\/shipments\/[^/]+\/track$/,
    deprecatedAt: new Date("2026-01-15T00:00:00Z"),
    sunsetAt: new Date("2027-01-15T00:00:00Z"),
    migrationGuide: "https://developer.example.com/migrations/tracking-v2",
    replacement: "/v2/shipments/{id}/events",
    brownouts: [
      { start: new Date("2026-11-10T15:00:00Z"), end: new Date("2026-11-10T15:30:00Z") },
      { start: new Date("2026-12-08T15:00:00Z"), end: new Date("2026-12-08T17:00:00Z") },
    ],
  },
];

interface UsageRecorder {
  record(event: { route: string; clientId: string; at: Date; phase: "deprecated" | "brownout" | "retired" }): void;
}

type Handler = (request: Request) => Promise<Response>;

const goneProblem = (policy: DeprecationPolicy, title: string, status: number): Response =>
  Response.json(
    {
      type: "https://api.example.com/problems/endpoint-retired",
      title,
      status,
      detail: `Use ${policy.replacement} instead.`,
      migrationGuide: policy.migrationGuide,
    },
    {
      status,
      headers: {
        "content-type": "application/problem+json",
        link: `<${policy.migrationGuide}>; rel="sunset"; type="text/html"`,
      },
    },
  );

export function withDeprecation(next: Handler, usage: UsageRecorder, now: () => Date = () => new Date()): Handler {
  return async (request) => {
    const path = new URL(request.url).pathname;
    const policy = DEPRECATIONS.find((p) => p.route.test(path));
    if (!policy) return next(request);

    const at = now();
    const clientId = request.headers.get("x-client-id") ?? "unknown";

    if (at >= policy.sunsetAt) {
      usage.record({ route: path, clientId, at, phase: "retired" });
      return goneProblem(policy, "This endpoint has been retired", 410);
    }
    if (policy.brownouts.some((b) => at >= b.start && at < b.end)) {
      usage.record({ route: path, clientId, at, phase: "brownout" });
      return goneProblem(policy, "Scheduled brownout of a deprecated endpoint", 410);
    }

    usage.record({ route: path, clientId, at, phase: "deprecated" });
    const response = await next(request);
    const headers = new Headers(response.headers);
    headers.set("deprecation", `@${Math.floor(policy.deprecatedAt.getTime() / 1000)}`); // RFC 9745
    headers.set("sunset", policy.sunsetAt.toUTCString()); // RFC 8594, HTTP-date
    headers.append("link", `<${policy.migrationGuide}>; rel="deprecation"; type="text/html"`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
```

client पक्ष पर, `fetch` के चारों ओर एक पतला wrapper headers को चेतावनियों में बदलता है जो integrator के अपने logs और dashboards में दिखती हैं, जहाँ एक व्यस्त टीम वास्तव में उन्हें नोटिस करेगी।

```typescript
interface DeprecationNotice {
  url: string;
  deprecatedSince?: Date;
  sunset?: Date;
  info?: string;
}

function parseDeprecation(value: string | null): Date | undefined {
  const match = value?.match(/^@(-?\d+)$/); // RFC 9745 structured date
  return match ? new Date(Number(match[1]) * 1000) : undefined;
}

function parseLink(header: string | null, rel: string): string | undefined {
  const pattern = new RegExp(`<([^>]+)>[^,]*rel="?${rel}"?`);
  return header?.match(pattern)?.[1];
}

export function createApiClient(report: (notice: DeprecationNotice) => void) {
  const alreadyReported = new Set<string>();
  return async (input: string, init?: RequestInit): Promise<Response> => {
    const response = await fetch(input, init);
    const deprecation = response.headers.get("deprecation");
    const sunset = response.headers.get("sunset");
    if ((deprecation || sunset) && !alreadyReported.has(new URL(input).pathname)) {
      alreadyReported.add(new URL(input).pathname);
      report({
        url: input,
        deprecatedSince: parseDeprecation(deprecation),
        sunset: sunset ? new Date(sunset) : undefined,
        info: parseLink(response.headers.get("link"), "deprecation"),
      });
    }
    return response;
  };
}

const api = createApiClient((notice) =>
  console.warn(`Deprecated API in use: ${notice.url}; sunset ${notice.sunset?.toISOString() ?? "unannounced"}; see ${notice.info ?? "provider docs"}`),
);
const tracking = await api("https://api.example.com/v1/shipments/SHP-2231/track");
```

इसके साथ, समस्या वाला retailer एक साल तक अपने logs में एक चेतावनी देखता, प्रदाता जानता कि इसकी API key अंतिम भारी उपयोगकर्ता थी, और नवंबर में एक 30-मिनट brownout जनवरी से पहले निर्भरता को चूकना असंभव बना देता।

## कब उपयोग करें

- आपको एक endpoint, field, parameter, या संस्करण हटाना या बदलना है जिसे बाहरी या cross-team clients उपयोग कर सकते हैं।
- API सार्वजनिक या partner-सामने है, और आप हर client के साथ एक समकालिक deploy का समन्वय नहीं कर सकते।
- एक सुविधा की एक वास्तविक वहन लागत है: सुरक्षा जोखिम, एक upstream निर्भरता का जाना, या महत्वपूर्ण अनुरक्षण।
- आप कई API संस्करण अनुरक्षित करते हैं और सबसे पुराने को एक schedule पर सेवानिवृत्त करना है।
- आप पूर्वानुमेय बदलाव की प्रतिष्ठा बनाना चाहते हैं जो integrators को नई सुविधाएँ अपनाने में सहज बनाती है।

## कब उपयोग न करें

- सभी clients एक codebase में हैं या एक साथ deploy होते हैं। कोड और callers को एक commit में बदलें; [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) सुरक्षित क्रम कवर करता है।
- सुविधा एक स्पष्ट रूप से प्रायोगिक या alpha चरण में है जिसकी नीति बिना सूचना हटाने की अनुमति देती है। फिर भी इसकी घोषणा करें, लेकिन एक लंबी sunset अवधि बकाया नहीं।
- एक तत्काल सुरक्षा समस्या तत्काल हटाने की माँग करती है। पहले कार्य करें, स्पष्ट रूप से संवाद करें, और टूट-फूट स्वीकार करें; deprecation प्रक्रिया नियोजित बदलाव के लिए है।
- आप केवल व्यवहार को संगत रूप से बदलना चाहते हैं, जैसे एक वैकल्पिक field जोड़ना। वह deprecation नहीं; अच्छा व्यवहार करने वाले [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) clients इसे सोख लेंगे।
- आप एक पूरे पुराने सिस्टम को क्रमिक रूप से बदल रहे हैं। वह सिस्टम स्तर पर [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) है; deprecation व्यक्तिगत interfaces के लिए इसके द्वारा उपयोग किया एक उपकरण है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients को पहले से, machine-पठनीय सूचना मिलती है | पुराने और नए पथों को महीनों तक साथ-साथ चलना होता है |
| हटाने के निर्णय मापे उपयोग पर आधारित हैं | client पहचान और उपयोग analytics चाहिए |
| पूर्वानुमेय नीति integrators के साथ भरोसा बनाती है | लंबी सूचना अवधियाँ सफ़ाई और redesign को धीमा करती हैं |
| brownouts भूले integrations को बहुत देर होने से पहले सामने लाते हैं | brownouts जानबूझकर त्रुटियाँ पैदा करते हैं और सावधान संवाद चाहिए |
| migration link के साथ `410 Gone` टूट-फूट को मार्गदर्शन में बदलता है | कुछ clients टूटने के दिन तक हर संकेत अनदेखा करते हैं |

केंद्रीय तनाव प्रदाता की आगे बढ़ने की ज़रूरत और clients की स्थिरता की ज़रूरत के बीच है। छोटी समय-रेखाएँ codebase को साफ़ रखती हैं लेकिन integrators को तोड़ती हैं और भरोसा घटाती हैं; लंबी समय-रेखाएँ clients की रक्षा करती हैं लेकिन हर ग़लती को स्थायी बनाती हैं। एक प्रकाशित नीति अधिकांश बहस को पहले ही हल कर देती है: एक बार सब नियम जानते हैं, हर deprecation एक वार्ता के बजाय एक निष्पादन समस्या बन जाती है। उपयोग डेटा बाक़ी हल करता है, क्योंकि कुछ हटाने का सही क्षण तब है जब शेष callers ज्ञात, संपर्कित, और कम हों।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तिथियाँ सुसंगत रखें।** sunset तिथि deprecation तिथि के बाद आनी चाहिए, और दोनों को आपके दस्तावेज़ीकरण और आपकी प्रकाशित नीति से मेल खाना चाहिए।
- **header प्रारूप भिन्न हैं।** `Deprecation` (RFC 9745) `@1767225599` जैसी एक संरचित तिथि उपयोग करता है; `Sunset` (RFC 8594) एक HTTP तिथि उपयोग करता है। कुछ प्रदाताओं ने पहले के drafts से एक HTTP तिथि या एक boolean के साथ `Deprecation` अपनाया, इसलिए सहनशील clients को एक से अधिक रूप संभालने चाहिए।
- **clients की पहचान करें।** उपयोग tracking केवल उतनी अच्छी है जितनी client पहचान। API keys या OAuth client IDs की माँग करें, और एक सार्थक `User-Agent` को प्रोत्साहित करें।
- **fields को अप्रचलित करें, केवल endpoints नहीं।** schema में properties को `deprecated: true` चिह्नित करें, उनका उपयोग log करें, और केवल sunset तिथि के बाद उन्हें भरना बंद करें। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) आपको ठीक बताते हैं कि कौन से उपभोक्ता अभी भी एक field पढ़ते हैं।
- **कई channels से घोषणा करें।** changelogs, key मालिकों को email, dashboard banners, SDK release notes, और स्वयं headers। कोई अकेला channel सब तक नहीं पहुँचता।
- **brownouts की सावधानी से योजना बनाएँ।** उनकी घोषणा करें, छोटे से शुरू करें, उन्हें व्यावसायिक घंटों के दौरान निर्धारित करें जब मालिक प्रतिक्रिया कर सकें, और त्रुटि संदेश को सीधे migration मार्गदर्शिका की ओर इशारा कराएँ।
- **समाधि-पत्थर रखें।** सेवानिवृत्ति के बाद, route हटाने से पहले महीनों तक एक link के साथ `410 Gone` serve करें, ताकि देर से आने वाले callers को एक रहस्य के बजाय मार्गदर्शन मिले।
- **gateway से काम कराएँ।** headers, metrics, और `410` responses को एक [API गेटवे](../api-गेटवे/) में केंद्रीकृत करना सर्विसों को जीवनचक्र तर्क से मुक्त रखता है।

## ज्ञात उपयोग

- कुबेरनेटीज़ प्रति स्थिरता स्तर न्यूनतम support अवधियों के साथ एक औपचारिक deprecation नीति प्रकाशित करता है और, संस्करण 1.19 से, clients के अप्रचलित APIs बुलाने पर एक warning header लौटाता है, जिसे `kubectl` प्रदर्शित करता है।
- गिटहब REST API हर तिथि-आधारित API संस्करण को एक नए के release होने के बाद कम से कम 24 महीने समर्थन देता है, एक संस्करण के अंत के पास आने पर `Deprecation` और `Sunset` headers भेजता है, और उसके बाद `410 Gone` लौटाता है।
- गूगल APIs AIP-181 और AIP-185 में स्थिरता स्तर और deprecation अपेक्षाएँ परिभाषित करते हैं।
- स्ट्राइप हर खाते को एक दिनांकित API संस्करण पर पिन करता है और संस्करणों के बीच upgrades दस्तावेज़ित करता है, इसलिए पुराना व्यवहार तब तक उपलब्ध रहता है जब तक integrator आगे बढ़ना न चुने।
- ओपनएपीआई का `deprecated` flag दस्तावेज़ीकरण उपकरणों द्वारा render होता है और कई code generators द्वारा सम्मानित होता है, जो उत्पन्न methods को अप्रचलित चिह्नित करते हैं।

## संबंधित पैटर्न

- [API वर्ज़निंग](../api-वर्ज़निंग/): वह उत्तराधिकारी बनाता है जिस पर clients migrate करते हैं; deprecation पूर्ववर्ती को सेवानिवृत्त करता है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): schemas और आंतरिक interfaces के लिए वही expand, migrate, remove लय जहाँ आप सभी callers नियंत्रित करते हैं।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक पूरे सिस्टम को क्रमिक रूप से बदलता है, इसके interfaces को टुकड़ा-टुकड़ा अप्रचलित करते हुए।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): प्रकट करते हैं कि कौन से उपभोक्ता किस पर निर्भर हैं, जो हटाने के निर्णयों को सुरक्षित बनाता है।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): अज्ञात fields अनदेखा करने वाले clients योगात्मक बदलाव को कष्टरहित बनाते हैं और deprecations की ज़रूरत घटाते हैं।
- [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/): `410 Gone` और brownout responses के लिए body प्रारूप।
- [API गेटवे](../api-गेटवे/): deprecation headers जोड़ने और उपयोग इकट्ठा करने की एक स्वाभाविक जगह।

## संदर्भ और आगे पढ़ने के लिए

- S. Dalal और E. Wilde, RFC 9745, “The Deprecation HTTP Response Header Field”, IETF, 2025। <https://www.rfc-editor.org/rfc/rfc9745>
- E. Wilde, RFC 8594, “The Sunset HTTP Header Field”, IETF, 2019। <https://www.rfc-editor.org/rfc/rfc8594>
- Google, “AIP-185: API Versioning”, API Improvement Proposals। <https://google.aip.dev/185>
- Google, “AIP-180: Backwards compatibility”, API Improvement Proposals। <https://google.aip.dev/180>
- Kubernetes, “Kubernetes Deprecation Policy”, Kubernetes दस्तावेज़ीकरण। <https://kubernetes.io/docs/reference/deprecation-policy/>
- Kubernetes, “Warning: Helpful Warnings Ahead”, Kubernetes blog, 2020। <https://kubernetes.io/blog/2020/09/03/warnings/>
- GitHub, “API Versions”, GitHub Docs। <https://docs.github.com/en/rest/about-the-rest-api/api-versions>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022। Aggressive Obsolescence, Limited Lifetime Guarantee, और Two in Production सहित विकास पैटर्नों को कवर करती है। <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly Media, 2020। deprecation पर एक अध्याय शामिल है।
- Hyrum Wright, “Hyrum's Law”। <https://www.hyrumslaw.com/>
