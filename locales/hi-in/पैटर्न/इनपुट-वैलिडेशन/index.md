---
title: इनपुट वैलिडेशन
slug: इनपुट-वैलिडेशन
category: security
kind: pattern
summary: एक भरोसे की सीमा पार करने वाले डेटा के हर टुकड़े को इस बात के एक सख़्त, सकारात्मक विवरण के विरुद्ध जाँचें कि क्या अनुमत है, और आपके कोड के उस पर कार्य करने से पहले बाक़ी सब अस्वीकार करें।
aliases:
  - इनपुट सत्यापन
  - इनपुट वैलिडेशन
  - अनुमति-सूची सत्यापन
  - डेटा सत्यापन
  - Input Validation
  - Allowlist Validation
  - Data Validation
tags:
  - injection
  - owasp
  - trust-boundary
  - robustness
related:
  - पार्स-करें-वैलिडेट-नहीं
  - आउटपुट-एन्कोडिंग
  - पैरामीटराइज़्ड-क्वेरी
  - डिफ़ेंस-इन-डेप्थ
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - पूर्ण-मध्यस्थता
  - वैल्यू-ऑब्जेक्ट
  - अमान्य-मैसेज-चैनल
---
# इनपुट वैलिडेशन

## सारांश

Input validation डेटा को उस बिंदु पर जाँचता है जहाँ यह आपके सिस्टम में प्रवेश करता है (एक HTTP अनुरोध, एक queue से एक संदेश, एक file upload, एक webhook), इस बात के एक सटीक विवरण के विरुद्ध कि क्या स्वीकार्य है: प्रकार, लंबाई, सीमा, स्वरूप, और अनुमत मान। जो कुछ भी मेल नहीं खाता उसे व्यावसायिक तर्क के देखने से पहले अस्वीकार कर दिया जाता है। यह एक शुरुआती, सस्ता filter है जो bugs और हमलों के पूरे वर्गों को हटाता है, लेकिन यह output को encode करने या queries को parameterize करने का प्रतिस्थापन नहीं है।

## अन्य नाम

अनुमति-सूची सत्यापन (allowlist validation; पुराने पाठ “whitelist validation” कहते हैं), डेटा सत्यापन (data validation), सकारात्मक सत्यापन (positive validation)।

## उद्देश्य

सुनिश्चित करें कि केवल सुगठित, अर्थपूर्ण रूप से संभावित डेटा सिस्टम में प्रवेश करे, ताकि downstream कोड इसके आकार पर भरोसा कर सके और हमलावरों के पास अप्रत्याशित मानों को चोरी से अंदर लाने के लिए जितना हो सके कम स्थान हो।

## समस्या

एक online store के लिए एक order API की कल्पना करें। endpoint एक SKU, एक मात्रा, एक shipping देश, एक coupon code, और एक वैकल्पिक gift note के साथ JSON स्वीकार करता है। पहला कार्यान्वयन `req.body` पढ़ता है और fields आगे पास करता है।

एक महीने के भीतर, अजीब चीज़ें होती हैं। कोई `-3` की मात्रा post करता है, और ऑर्डर का कुल नकारात्मक हो जाता है, जो एक ऐसे card पर refund जारी करता है जिससे कभी शुल्क नहीं लिया गया। कोई एक string के रूप में `"10"` की मात्रा भेजता है, और inventory सर्विस जोड़ने के बजाय concatenate करती है। एक 4 MB gift note एक डेटाबेस column भरता है और packing-slip renderer को रेंगने तक धीमा कर देता है। body में `"isStaff": true` वाला एक अनुरोध सीधे order record में कॉपी हुआ निकलता है, जो एक staff छूट देता है; यह एक [mass assignment vulnerability](https://en.wikipedia.org/wiki/Mass_assignment_vulnerability) है। एक अकेले उद्धरण चिह्न वाला एक coupon code एक हाथ से बनी SQL string तोड़ देता है।

हर bug एक अलग जगह रहता है, और हर सुधार व्यावसायिक कोड में गहरा एक बिखरा `if` है। कोई नहीं कह सकता कि API वास्तव में क्या स्वीकार करती है, क्योंकि उत्तर है “जो कुछ भी संयोग से बच जाए”।

## संदर्भ और प्रभावी कारक

- **हर सीमा एक हमला सतह है।** अनुरोध, headers, cookies, query strings, files, संदेश, और third-party APIs से प्रतिक्रियाएँ सभी शत्रुतापूर्ण या विकृत डेटा ले जा सकते हैं।
- **व्यावसायिक कोड अपने इनपुट पर भरोसा करना चाहता है।** हर फ़ंक्शन में प्रकार और सीमाएँ जाँचना कोड को शोरगुल वाला बनाता है और फिर भी मामले छोड़ देता है।
- **अनुमति-सूचियाँ सख़्त हैं; निषेध-सूचियाँ रिसती हैं।** जो अनुमत है उसे सूचीबद्ध करना सटीक है। जो निषिद्ध है उसे सूचीबद्ध करना हमेशा एक encoding, एक Unicode रूपांतर, या एक नया हमला छोड़ देता है।
- **उपयोगकर्ता ईमानदार ग़लतियाँ करते हैं।** सत्यापन को ख़राब डेटा को ऐसे संदेशों के साथ अस्वीकार करना चाहिए जिन पर एक वैध client कार्य कर सके।
- **वैधता अर्थ पर निर्भर है, केवल वाक्य-रचना पर नहीं।** 999 की मात्रा एक वैध integer और एक संदिग्ध ऑर्डर है। अतीत की एक डिलीवरी तिथि ठीक parse होती है और कोई अर्थ नहीं रखती।
- **डेटा कई output संदर्भों में उपयोग होता है।** एक string जो SQL में सुरक्षित है ज़रूरी नहीं कि HTML या एक shell command में सुरक्षित हो, इसलिए अकेला सत्यापन downstream सुरक्षा की गारंटी नहीं दे सकता।

## समाधान

हर इनपुट के लिए, जो अनुमत है उसका एक सकारात्मक विनिर्देश परिभाषित करें, और डेटा के व्यावसायिक तर्क तक पहुँचने से पहले इसे भरोसे की सीमा पर लागू करें। जो अनुरूप नहीं है उसे अस्वीकार करें; इसकी मरम्मत करने की कोशिश न करें।

सत्यापन दो परतों में होता है:

- **वाक्य-रचनात्मक सत्यापन** रूप जाँचता है: सही प्रकार, लंबाई सीमाएँ, वर्ण समूह, ISO 8601 तिथि जैसा एक स्वरूप, और एक निश्चित समूह में सदस्यता (देश codes, मुद्रा codes)।
- **अर्थगत सत्यापन** संदर्भ में अर्थ जाँचता है: मात्रा 1 और प्रति-ऑर्डर सीमा के बीच है, आरंभ तिथि अंत तिथि से पहले है, coupon मौजूद है और समाप्त नहीं हुआ, संदर्भित ऑर्डर कॉलर का है।

प्रतिभागी हैं:

- **भरोसे की सीमा**: वह जगह जहाँ कम भरोसेमंद स्रोत से डेटा प्रवेश करता है, जैसे एक HTTP handler, एक संदेश उपभोक्ता, या एक file importer।
- **Schema**: स्वीकार्य इनपुट का घोषणात्मक, सकारात्मक विवरण, सीमाओं और अनुमत मानों सहित।
- **Validator**: schema लागू करता है, हर उल्लंघन एकत्र करता है, और या तो एक typed, भरोसेमंद मान या एक संरचित अस्वीकृति लौटाता है।
- **व्यावसायिक तर्क**: केवल सत्यापित मान प्राप्त करता है और कभी कच्चे इनपुट को नहीं छूता।

आदर्श रूप से validator केवल हाँ या ना नहीं कहता, बल्कि एक अधिक सटीक प्रकार के साथ एक नया मान लौटाता है। उस विचार की अपनी प्रविष्टि है, [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): सत्यापन तय करता है कि इनपुट स्वीकार्य है या नहीं, और parsing कॉलर को प्रमाण देता है कि इसे जाँचा गया।

सत्यापन जोखिम घटाता है, लेकिन यह [injection](https://en.wikipedia.org/wiki/Code_injection) के विरुद्ध प्राथमिक बचाव नहीं है। O'Brien जैसे एक वैध उपनाम में एक उद्धरण चिह्न होता है, और एक वैध उत्पाद समीक्षा में कोण कोष्ठक हो सकते हैं। डेटा को वहाँ सुरक्षित रखें जहाँ यह उपयोग होता है: डेटाबेस के लिए [पैरामीटराइज़्ड क्वेरी](../पैरामीटराइज़्ड-क्वेरी/) और HTML और दूसरे interpreters के लिए [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/)।

## संरचना

```mermaid
flowchart LR
    Client -- raw JSON --> Handler[HTTP handler]
    Handler --> Size{Size and content type OK?}
    Size -- no --> Reject[400 or 413 with problem details]
    Size -- yes --> Syntax{Matches schema?}
    Syntax -- no --> Reject
    Syntax -- yes --> Semantic{Makes sense in context?}
    Semantic -- no --> Reject422[422 with field errors]
    Semantic -- yes --> Domain[Business logic with typed value]
```

सस्ती जाँचें पहले चलती हैं: अनुरोध आकार और content प्रकार, body के parse होने से भी पहले। फिर schema संरचना जाँचता है और अज्ञात fields को हटाता या अस्वीकार करता है। अर्थगत जाँचें जिन्हें एक डेटाबेस lookup चाहिए अंत में चलती हैं, उस डेटा पर जो पहले से सुगठित ज्ञात है। व्यावसायिक तर्क एक typed object प्राप्त करता है और कभी कच्ची body नहीं।

## उदाहरण

यह TypeScript उदाहरण समस्या से order अनुरोध को एक library के बिना सत्यापित करता है, ताकि आप यांत्रिकी देख सकें। एक वास्तविक codebase में आप संभवतः एक schema library उपयोग करेंगे, लेकिन आकार वही है।

```typescript
type Issue = { path: string; message: string };
type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

const COUNTRIES = new Set(["US", "CA", "GB", "DE", "FR", "JP", "AU"]);

export interface OrderRequest {
  readonly sku: string;
  readonly quantity: number;
  readonly shipToCountry: string;
  readonly couponCode?: string;
  readonly giftNote?: string;
}

const ALLOWED_KEYS = new Set(["sku", "quantity", "shipToCountry", "couponCode", "giftNote"]);

export function validateOrderRequest(input: unknown): Result<OrderRequest> {
  const issues: Issue[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, issues: [{ path: "", message: "Expected a JSON object" }] };
  }
  const body = input as Record<string, unknown>;

  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) issues.push({ path: key, message: "Unknown field" });
  }

  const { sku, quantity, shipToCountry, couponCode, giftNote } = body;

  if (typeof sku !== "string" || !/^[A-Z0-9]{3,12}(-[A-Z0-9]{1,6})?$/.test(sku)) {
    issues.push({ path: "sku", message: "Must be an uppercase SKU like KETTLE-01" });
  }
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    issues.push({ path: "quantity", message: "Must be a whole number from 1 to 50" });
  }
  if (typeof shipToCountry !== "string" || !COUNTRIES.has(shipToCountry)) {
    issues.push({ path: "shipToCountry", message: "Unsupported country code" });
  }
  if (couponCode !== undefined && (typeof couponCode !== "string" || !/^[A-Z0-9]{4,16}$/.test(couponCode))) {
    issues.push({ path: "couponCode", message: "Must be 4 to 16 letters or digits" });
  }
  if (giftNote !== undefined) {
    if (typeof giftNote !== "string") {
      issues.push({ path: "giftNote", message: "Must be text" });
    } else {
      const normalized = giftNote.normalize("NFC");
      // Allow letters, marks, numbers, punctuation, symbols, spaces, and newlines; no control characters.
      if (normalized.length > 280 || !/^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n]*$/u.test(normalized)) {
        issues.push({ path: "giftNote", message: "At most 280 printable characters" });
      }
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: {
      sku: sku as string,
      quantity: quantity as number,
      shipToCountry: shipToCountry as string,
      ...(couponCode !== undefined && { couponCode: couponCode as string }),
      ...(giftNote !== undefined && { giftNote: (giftNote as string).normalize("NFC") }),
    },
  };
}
```

अर्थगत जाँचों को catalog और coupon table चाहिए, इसलिए वे वाक्य-रचनात्मक पास के बाद चलती हैं, उस मान पर जो पहले से सुगठित ज्ञात है:

```typescript
interface Catalog { find(sku: string): Promise<{ sku: string; maxPerOrder: number; shipsTo: string[] } | undefined> }
interface Coupons { find(code: string): Promise<{ code: string; expiresAt: Date } | undefined> }

async function checkSemantics(order: OrderRequest, catalog: Catalog, coupons: Coupons, now = new Date()): Promise<Issue[]> {
  const issues: Issue[] = [];
  const product = await catalog.find(order.sku);
  if (!product) issues.push({ path: "sku", message: "No such product" });
  else {
    if (order.quantity > product.maxPerOrder) issues.push({ path: "quantity", message: `Limit is ${product.maxPerOrder} per order` });
    if (!product.shipsTo.includes(order.shipToCountry)) issues.push({ path: "shipToCountry", message: "Product does not ship there" });
  }
  if (order.couponCode) {
    const coupon = await coupons.find(order.couponCode);
    if (!coupon || coupon.expiresAt <= now) issues.push({ path: "couponCode", message: "Coupon is invalid or expired" });
  }
  return issues;
}

// At the boundary: the handler is the only code that sees the raw body.
async function handleCreateOrder(rawBody: string, deps: { catalog: Catalog; coupons: Coupons; place(o: OrderRequest): Promise<string> }) {
  if (rawBody.length > 16_384) return { status: 413, body: { title: "Request body too large" } };

  let json: unknown;
  try { json = JSON.parse(rawBody); } catch { return { status: 400, body: { title: "Malformed JSON" } }; }

  const parsed = validateOrderRequest(json);
  if (!parsed.ok) return { status: 400, body: { title: "Invalid order", issues: parsed.issues } };

  const semantic = await checkSemantics(parsed.value, deps.catalog, deps.coupons);
  if (semantic.length > 0) return { status: 422, body: { title: "Order cannot be placed", issues: semantic } };

  const orderId = await deps.place(parsed.value); // typed, checked, no extra fields
  return { status: 201, body: { orderId } };
}
```

ध्यान दें कि validator क्या नहीं करता। यह coupon code से उद्धरण चिह्न या gift note से कोण कोष्ठक उन्हें “सुरक्षित” बनाने के लिए नहीं हटाता। coupon पैटर्न संयोग से उद्धरण चिह्नों को बाहर रखता है क्योंकि वास्तविक coupon codes में वे कभी नहीं होते, जो एक व्यावसायिक नियम है। gift note में `<3` हो सकता है, और यह ठीक है: packing-slip renderer इसे HTML के लिए encode करेगा, और डेटाबेस परत इसे एक parameter के रूप में bind करेगी।

## कब उपयोग करें

- हर भरोसे की सीमा पर: सार्वजनिक APIs, form handlers, संदेश उपभोक्ता, file और CSV importers, webhook receivers, और command-line उपकरण जो उपयोगकर्ता files पढ़ते हैं।
- third-party सर्विसों की प्रतिक्रियाओं पर, जो आकार बदल सकती हैं या समझौता की जा सकती हैं।
- जब मान संवेदनशील operations में जाते हैं: पैसा, मात्राएँ, file paths, redirects, और प्राधिकरण lookups के लिए उपयोग किए पहचानकर्ता।
- जब वैध मानों का समूह ज्ञात और छोटा है (enums, देश codes, मुद्राएँ)। तब एक अनुमति-सूची आसान और वायुरोधी दोनों है।
- जब आप वैध clients के लिए स्पष्ट, सुसंगत त्रुटि संदेश और API के लिए एक प्रलेखित अनुबंध चाहते हैं।

## कब उपयोग न करें

- SQL injection, cross-site scripting, या command injection के विरुद्ध अपने एकमात्र बचाव के रूप में। उपयोग के बिंदु पर [पैरामीटराइज़्ड क्वेरी](../पैरामीटराइज़्ड-क्वेरी/) और [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/) उपयोग करें।
- आते समय वर्णों को हटाकर या escape करके मुक्त पाठ को “sanitize” करने के लिए। आप वैध डेटा को दूषित करेंगे और फिर भी वे संदर्भ छोड़ देंगे जिनकी आपने अपेक्षा नहीं की।
- domain के गहरे अंदर उन मानों पर जो पहले से एक सीमा पार कर चुके हैं और एक सत्यापित प्रकार रखते हैं। हर जगह वही जाँचें दोहराना शोर है; इसके बजाय एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) या एक parsed प्रकार उपयोग करें।
- मानव डेटा पर अत्यधिक सख़्त नियमों के साथ। apostrophes, hyphens, या गैर-Latin लिपियों वाले नामों को, या plus चिह्नों वाले email पतों को अस्वीकार करना सत्यापन को एक bug में बदल देता है।
- ज्ञात-ख़राब पैटर्नों की एक निषेध-सूची के रूप में। हमलावर वह encoding खोज लेंगे जिसे आपने सूचीबद्ध नहीं किया।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विकृत और शत्रुतापूर्ण डेटा को व्यावसायिक तर्क तक पहुँचने से पहले अस्वीकार करता है | नियम वास्तविक व्यावसायिक नियमों से भटक सकते हैं जब तक उनके क़रीब न रखे जाएँ |
| API को एक स्पष्ट, प्रलेखित अनुबंध देता है | अत्यधिक सख़्त नियम वैध उपयोगकर्ताओं को अस्वीकार करते हैं |
| injection, overflow, और mass assignment के लिए हमला सतह घटाता है | अगर एकमात्र बचाव माना जाए तो सुरक्षा का झूठा भाव देता है |
| downstream कोड सरल है क्योंकि यह आकारों और सीमाओं पर भरोसा कर सकता है | अर्थगत जाँचों को डेटाबेस lookups चाहिए हो सकते हैं, latency जोड़ते हुए |
| स्पष्ट त्रुटियाँ ईमानदार clients को अपने अनुरोध ठीक करने में मदद करती हैं | client और server में दोहराया सत्यापन असहमत हो सकता है |

केंद्रीय तनाव सख़्ती और सहनशीलता के बीच है। एक सख़्त validator अधिक हमलों और अधिक bugs को रोकता है, और असामान्य नामों, पतों, और लिपियों वाले अधिक वैध उपयोगकर्ताओं को भी। एक सहनशील validator वास्तविक दुनिया का अधिक और अधिक कचरा अंदर आने देता है। इसे संरचना (प्रकार, लंबाई, enums, अज्ञात fields) के बारे में सख़्त होकर और मुक्त पाठ के बारे में सावधान होकर हल करें, जहाँ आप लंबाई और नियंत्रण वर्णों को सीमित करते हैं लेकिन सामग्री को छोड़ देते हैं, उन संदर्भ-विशिष्ट बचावों पर निर्भर करते हुए जहाँ पाठ उपयोग होता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **server पर सत्यापित करें।** client-side जाँचें उपयोगकर्ता अनुभव सुधारती हैं और कुछ भी सुरक्षित नहीं करतीं, क्योंकि एक हमलावर client को पूरी तरह छोड़ सकता है।
- **पहले आकार सीमित करें।** parsing से पहले अनुरोध bodies, header आकार, array लंबाइयाँ, और nesting गहराई सीमित करें, अन्यथा एक विशाल payload एक denial-of-service हमला बन जाता है।
- **अज्ञात fields अस्वीकार करें** या उन्हें स्पष्ट रूप से हटाएँ। कच्ची अनुरोध bodies को domain objects पर bind करना ही mass assignment का कारण है; OWASP Mass Assignment Cheat Sheet इसे कवर करता है।
- **जाँचने से पहले सामान्यीकृत करें।** [Unicode normalization](https://en.wikipedia.org/wiki/Unicode_equivalence) (NFC या NFKC) लागू करें और percent-encoding को ठीक एक बार decode करें, फिर सत्यापित करें। decoding से पहले जाँचना एक क्लासिक bypass है।
- **regular expressions से सावधान रहें।** उन्हें `^` और `$` से anchor करें, और ऐसे nested quantifiers से बचें जो [regular expression denial of service](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service) (ReDoS) सक्षम करते हैं।
- **file uploads को नाम से नहीं, सामग्री से सत्यापित करें।** आकार जाँचें, वास्तविक प्रकार सूँघें, अपने file नाम उत्पन्न करें, और uploads को web root के बाहर संग्रहीत करें।
- **वास्तविक सिस्टमों के लिए एक schema library उपयोग करें।** Ajv जैसे JSON Schema validators, या Zod जैसी TypeScript-first libraries, आपको घोषणात्मक schemas, उनसे निकाले प्रकार, और सुसंगत त्रुटि रिपोर्टें देती हैं।
- **ख़राब संदेशों को कहीं दृश्यमान जगह भेजें।** messaging सिस्टमों में, अमान्य संदेशों को छोड़ने या उपभोक्ता को crash करने के बजाय एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर भेजें।
- **बंद विफल हों।** अगर एक validator अप्रत्याशित रूप से throw करता है, तो इनपुट अस्वीकार करें; [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) देखें।

## ज्ञात उपयोग

- ओपनएपीआई और JSON Schema अनुरोध bodies का घोषणात्मक रूप से वर्णन करते हैं, और कई API gateways और frameworks उनके विरुद्ध अनुरोधों को स्वचालित रूप से सत्यापित करते हैं।
- एजेवी JavaScript में JSON Schema सत्यापित करता है; Zod, Valibot, और समान libraries TypeScript प्रकार अनुमान के साथ वही करती हैं।
- जकार्ता Bean Validation (पहले JSR 380) Java objects में annotation-आधारित सत्यापन जोड़ता है; ASP.NET Core model validation .NET के लिए वही करता है।
- रूबी ऑन रेल्स के strong parameters controllers से attributes को स्पष्ट रूप से अनुमति देने की माँग करते हैं, mass assignment का एक सीधा प्रतिउपाय।
- सीडब्ल्यूई-20, “Improper Input Validation”, MITRE की वार्षिक CWE Top 25 Most Dangerous Software Weaknesses सूची में बार-बार प्रकट हुआ है।

## संबंधित पैटर्न

- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): सत्यापन को parsing में बदलता है जो एक अधिक सटीक प्रकार लौटाती है, ताकि जाँच बाद में भुलाई न जा सके।
- [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/): बाहर जाते समय पूरक बचाव; सत्यापन इनपुट को संकीर्ण करता है, encoding इसे हर output संदर्भ के लिए निष्प्रभावी करता है।
- [पैरामीटराइज़्ड क्वेरी](../पैरामीटराइज़्ड-क्वेरी/): SQL injection के विरुद्ध वास्तविक बचाव, जिसका सत्यापन केवल समर्थन करता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): सत्यापित डेटा को domain के ज़रिए ले जाता है ताकि जाँचें एक बार, निर्माण पर हों।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): सत्यापन कई में से एक परत है, कभी एकमात्र नहीं।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): संदेह होने पर अस्वीकार करें, जब validator स्वयं विफल हो तब भी।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): हर इनपुट पथ, आंतरिक queues और admin उपकरणों सहित, वही जाँचों के योग्य है।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ messaging सिस्टम सत्यापन में विफल इनपुट रखते हैं।

## संदर्भ और आगे पढ़ने के लिए

- OWASP Cheat Sheet Series, “Input Validation Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- OWASP Cheat Sheet Series, “Mass Assignment Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html>
- OWASP, “A03:2021 Injection”, OWASP Top 10। <https://owasp.org/Top10/A03_2021-Injection/>
- MITRE, “CWE-20: Improper Input Validation”, Common Weakness Enumeration। <https://cwe.mitre.org/data/definitions/20.html>
- Michael Howard और David LeBlanc, *Writing Secure Code*, दूसरा संस्करण, Microsoft Press, 2003। अध्याय 10, “All Input Is Evil!”।
- Gary McGraw, *Software Security: Building Security In*, Addison-Wesley, 2006।
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, “Data validation”। <https://en.wikipedia.org/wiki/Data_validation>
