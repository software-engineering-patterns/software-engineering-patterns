---
title: स्ट्रक्चर्ड आउटपुट
slug: स्ट्रक्चर्ड-आउटपुट
category: ai-and-ml
kind: pattern
summary: एक language model से ऐसा data लौटवाएँ जो एक घोषित schema के अनुरूप हो, फिर इसे parse और सत्यापित करें, ताकि कोड model output को उतनी ही विश्वसनीयता से उपभोग कर सके जितना एक API प्रतिक्रिया।
aliases:
  - संरचित आउटपुट
  - जेसन मोड
  - बाधित डिकोडिंग
  - स्कीमा-निर्देशित उत्पादन
  - Structured Output
  - JSON Mode
  - Constrained Decoding
  - Schema-Guided Generation
tags:
  - llm
  - json-schema
  - data-extraction
  - validation
related:
  - टूल-उपयोग
  - गार्डरेल
  - पार्स-करें-वैलिडेट-नहीं
  - फ़्यू-शॉट-प्रॉम्प्टिंग
  - चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
  - टॉलरेंट-रीडर
  - इनपुट-वैलिडेशन
  - डिज़ाइन-बाय-कॉन्ट्रैक्ट
---
# स्ट्रक्चर्ड आउटपुट

## सारांश

Structured Output एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) से machine-पठनीय data उत्पन्न करवाता है, आमतौर पर [JSON](https://en.wikipedia.org/wiki/JSON), जो आपके घोषित schema से मेल खाता है। आधुनिक model APIs generation के दौरान schema लागू कर सकते हैं; आप अभी भी परिणाम को typed मानों में parse करते हैं और उन व्यावसायिक नियमों को जाँचते हैं जिन्हें एक schema व्यक्त नहीं कर सकता। model text के एक स्रोत के बजाय एक अनुबंध वाला घटक बन जाता है जिसे आपको खुरचना पड़ता है।

## अन्य नाम

जेसन मोड (JSON Mode), बाधित डिकोडिंग (Constrained Decoding), स्कीमा-निर्देशित उत्पादन (Schema-Guided Generation)। विक्रेता “structured outputs”, “response format”, और “JSON schema mode” जैसे नाम उपयोग करते हैं। tool calling (function calling) एक निकट संबंधित तंत्र है जो schema-आकार के arguments भी उत्पन्न करता है।

## उद्देश्य

मुक्त-रूप model output को typed data में बदलें जिसे नीचे का कोड भंगुर text parsing के बिना उपभोग कर सके, और उस data के आकार को एक समीक्षित, versioned अनुबंध बनाएँ।

## समस्या

आपकी accounts-payable टीम आपूर्तिकर्ता invoices को PDFs और emails के रूप में प्राप्त करती है। आप चाहते हैं कि एक model आपूर्तिकर्ता, invoice number, तारीख़ें, मुद्रा, line items, और कुल निकाले, ताकि data भुगतान सिस्टम में बह सके।

पहला संस्करण model से “fields को JSON के रूप में लौटाने” को कहता है। यह ज़्यादातर काम करता है। फिर विफलताएँ शुरू होती हैं। कभी-कभी JSON एक Markdown code fence में लिपटा होता है। कभी-कभी model इससे पहले एक मैत्रीपूर्ण वाक्य जोड़ता है। एक प्रतिक्रिया `invoiceNumber` के बजाय `invoice_no` उपयोग करती है। दूसरी कुल को एक संख्या के बजाय `"1,250.00 EUR"` के रूप में लिखती है। एक लंबा invoice बीच-array में कट जाता है क्योंकि यह token सीमा से टकराया, अमान्य JSON छोड़ते हुए। हर सुधार एक और regular expression या prompt में एक और वाक्य है, और हर model upgrade कुछ अलग तोड़ता है।

बदतर वे outputs हैं जो ठीक parse होते हैं और ग़लत हैं: जारी तारीख़ से पहले एक देय तारीख़, line items जो कुल तक नहीं जुड़ते, एक मुद्रा code जो मौजूद नहीं। data जैसा दिखने वाला text तब तक data नहीं जब तक किसी चीज़ ने इसे जाँचा नहीं।

## संदर्भ और प्रभावी कारक

- **कोड को सटीक आकार चाहिए।** एक भुगतान सिस्टम “लगभग इन keys वाला एक object” स्वीकार नहीं कर सकता।
- **models गद्य में मददगार होने के लिए प्रशिक्षित हैं।** बाधाओं के बिना वे टिप्पणी, formatting, और नामकरण में विविधताएँ जोड़ते हैं।
- **schemas एक परिचित अनुबंध हैं।** [JSON Schema](https://json-schema.org/) और type परिभाषाएँ पहले से वह तरीका हैं जिससे सर्विसें एक-दूसरे को data का वर्णन करती हैं।
- **बाधाएँ गुणवत्ता खर्च कर सकती हैं।** Tam और सहयोगियों (2024) ने रिपोर्ट किया कि सख़्त प्रारूप प्रतिबंध कुछ कार्यों पर तर्क प्रदर्शन घटा सकते हैं।
- **एक schema हर नियम नहीं पकड़ सकता।** cross-field बाधाओं (कुल line items से मेल खाते हैं, तारीख़ें क्रम में) को कोड चाहिए।
- **schema समर्थन भिन्न होता है।** प्रदाता JSON Schema के अलग उपसमूहों का समर्थन करते हैं, और बाधित modes की recursion या कुछ keywords जैसी सुविधाओं पर अपनी सीमाएँ हैं।

## समाधान

output आकार को एक बार, कोड में घोषित करें, और इसे तीन जगहों पर उपयोग करें: model को यह बताने के लिए कि क्या उत्पन्न करना है, जहाँ API समर्थन करता है वहाँ generation को बाधित करने के लिए, और जो वापस आता है उसे सत्यापित करने के लिए।

प्रवर्तन के स्तर, सबसे कमज़ोर से सबसे मज़बूत तक:

1. **Prompted प्रारूप**: prompt में schema का वर्णन करें, शायद [फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/) उदाहरणों के साथ। कुछ न होने से बेहतर; कोई गारंटी नहीं।
2. **JSON mode**: API वाक्यविन्यास रूप से वैध JSON की गारंटी देता है, लेकिन आपके schema की नहीं।
3. **Schema-बाधित decoding**: API एक JSON Schema स्वीकार करता है और token sampling को प्रतिबंधित करता है ताकि output को अनुरूप होना पड़े। अंदर, schema एक grammar या state machine में compile होता है, और हर चरण पर वे tokens जो इसका उल्लंघन करेंगे mask कर दिए जाते हैं (Willard और Louf, 2023, [regular expressions](https://en.wikipedia.org/wiki/Regular_expression) और [context-free grammars](https://en.wikipedia.org/wiki/Context-free_grammar) पर आधारित एक ऐसे दृष्टिकोण का वर्णन करते हैं)।
4. **Tool calling**: एक tool परिभाषित करें जिसका input schema आपका output आकार है और model से इसे call करवाएँ। arguments संरचित data के रूप में वापस आते हैं।

स्तर जो भी हो, हमेशा एक parse चरण के साथ समाप्त करें: typed मानों में decode करें, अर्थ संबंधी जाँचें लागू करें, और अमान्य परिणामों को अस्वीकार या मरम्मत करें। यह model output पर लागू [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) है: एक बार data सीमा पार कर ले, आपका बाक़ी कोड एक सटीक type संभालता है और कभी कच्चा text नहीं देखता।

प्रतिभागी हैं:

- **Schema**: सत्य का एकमात्र स्रोत, एक schema library में या JSON Schema के रूप में लिखा, और versioned।
- **Model call**: prompt और, जहाँ समर्थित हो, बाधित decoding के लिए schema भेजती है।
- **Parser**: प्रतिक्रिया को एक typed मान या सटीक त्रुटियों की एक सूची में बदलता है।
- **अर्थ संबंधी सत्यापक**: fields में फैले व्यावसायिक नियम जाँचता है।
- **मरम्मत नीति**: विफलता पर, model को त्रुटियाँ वापस खिलाकर retry करें, एक व्यक्ति पर लौटें, या अस्वीकार करें।

## संरचना

```mermaid
flowchart LR
    S[Schema in code] --> JS[JSON Schema]
    JS --> C[Model call with response format]
    D[Document] --> C
    C --> R[Raw JSON]
    R --> P[Parse into typed value]
    S --> P
    P -- invalid --> RP{Repair policy}
    P -- valid --> V[Semantic checks]
    V -- fail --> RP
    V -- pass --> O[Typed result to downstream system]
    RP -- retry with errors --> C
    RP -- give up --> H[Manual review queue]
```

एक schema model को भेजा JSON Schema उत्पन्न करता है और parser को भी चलाता है, इसलिए दोनों अलग नहीं भटक सकते। प्रतिक्रिया parse होती है, फिर उन नियमों के विरुद्ध जाँची जाती है जिन्हें schema व्यक्त नहीं कर सकता। विफलताएँ एक मरम्मत नीति को जाती हैं, जो prompt में शामिल विशिष्ट त्रुटियों के साथ एक बार retry कर सकती है, या दस्तावेज़ को एक व्यक्ति को भेज सकती है।

## उदाहरण

schema के लिए Zod 4, model API के लिए JSON Schema में रूपांतरण, और प्रतिक्रिया के सत्यापन का उपयोग करने वाला एक invoice extractor। model client एक पतला interface है इसलिए पैटर्न एक विक्रेता पर निर्भर नहीं।

```typescript
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

const LineItem = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceMinor: z.number().int().describe("Unit price in minor units, for example cents"),
  amountMinor: z.number().int(),
});

const Invoice = z.object({
  supplierName: z.string().min(1),
  invoiceNumber: z.string().min(1),
  issueDate: isoDate,
  dueDate: isoDate.nullable().describe("null if the invoice states no due date"),
  currency: z.enum(["EUR", "USD", "GBP", "CHF"]),
  lineItems: z.array(LineItem).min(1),
  totalMinor: z.number().int().describe("Grand total including tax, in minor units"),
  taxMinor: z.number().int(),
});
type Invoice = z.infer<typeof Invoice>;

interface StructuredModel {
  // Sends a JSON Schema as the required response format; returns the raw JSON text.
  generate(args: { system: string; user: string; schemaName: string; schema: object }): Promise<{ text: string; stopReason: "end" | "max_tokens" }>;
}

type ExtractionResult = { ok: true; invoice: Invoice } | { ok: false; errors: string[] };

function semanticErrors(inv: Invoice): string[] {
  const errors: string[] = [];
  const lineSum = inv.lineItems.reduce((sum, li) => sum + li.amountMinor, 0);
  if (lineSum + inv.taxMinor !== inv.totalMinor) {
    errors.push(`line items (${lineSum}) plus tax (${inv.taxMinor}) do not equal total (${inv.totalMinor})`);
  }
  inv.lineItems.forEach((li, i) => {
    if (Math.round(li.quantity * li.unitPriceMinor) !== li.amountMinor) errors.push(`lineItems[${i}]: quantity times unit price does not equal amount`);
  });
  if (inv.dueDate && inv.dueDate < inv.issueDate) errors.push("dueDate is before issueDate");
  return errors;
}

function parseInvoice(text: string): ExtractionResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["response is not valid JSON"] };
  }
  const parsed = Invoice.safeParse(json);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const errors = semanticErrors(parsed.data);
  return errors.length ? { ok: false, errors } : { ok: true, invoice: parsed.data };
}

const SYSTEM = `Extract the invoice into the provided schema.
Use amounts in minor units (cents). Use null for fields the document does not state.
Never guess an invoice number or a date that is not printed on the document.`;

export async function extractInvoice(model: StructuredModel, documentText: string, maxAttempts = 2): Promise<ExtractionResult> {
  const schema = z.toJSONSchema(Invoice);
  let user = `<document>\n${documentText}\n</document>`;
  let last: ExtractionResult = { ok: false, errors: ["not attempted"] };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await model.generate({ system: SYSTEM, user, schemaName: "invoice_v3", schema });
    if (response.stopReason === "max_tokens") {
      return { ok: false, errors: ["response truncated; split the document or raise the token limit"] };
    }
    last = parseInvoice(response.text);
    if (last.ok) return last;
    // Feed the specific problems back once, then give up.
    user += `\n\nYour previous extraction had these problems:\n- ${last.errors.join("\n- ")}\nRe-read the document and correct them.`;
  }
  return last;
}

// Usage
declare const model: StructuredModel;
declare function sendToManualReview(documentId: string, errors: string[]): Promise<void>;
declare function createPayable(invoice: Invoice): Promise<void>;

const documentId = "inv-2026-11-0457";
const result = await extractInvoice(model, "ACME Industrial GmbH\nInvoice 2026-1183\nDate: 2026-11-28 ...");
if (result.ok) await createPayable(result.invoice);
else await sendToManualReview(documentId, result.errors);
```

Zod schema अनुबंध है: वही object JSON Schema उत्पन्न करता है, प्रतिक्रिया सत्यापित करता है, और TypeScript type प्रदान करता है। पैसा पूर्णांक छोटी इकाइयाँ उपयोग करता है, floating-point पूर्णांकन और `"1,250.00 EUR"` जैसे string प्रारूपों से बचते हुए। अनुपस्थित मान छोड़ी keys के बजाय स्पष्ट `null` हैं, जो उन सख़्त बाधित modes के अनुकूल है जिन्हें हर property चाहिए। अर्थ संबंधी जाँचें वह पकड़ती हैं जो कोई schema नहीं कर सकता: कुल जो नहीं जुड़ते। और truncation को एक JSON parse त्रुटि के रूप में खोजे जाने के बजाय stop कारण से पता लगाया जाता है।

## कब उपयोग करें

- model output कोड को खिलाता है: एक database insert, एक API call, एक workflow निर्णय, एक user interface जो fields प्रस्तुत करता है।
- आप दस्तावेज़ों, emails, transcripts, या web पृष्ठों से data निकालते हैं।
- आप वर्गीकृत करते हैं या अंक देते हैं और label और आत्मविश्वास को अलग, typed fields के रूप में चाहते हैं।
- एक evaluator को machine-पठनीय निर्णय लौटाने होंगे, जैसे [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) में।
- एक agent की कार्रवाइयाँ arguments द्वारा वर्णित हैं, [टूल उपयोग](../टूल-उपयोग/) का मूल।

## कब उपयोग न करें

- output एक व्यक्ति के पढ़ने के लिए गद्य है, जैसे एक email मसौदा या एक स्पष्टीकरण। इसे JSON में मजबूर करना escaping समस्याएँ और कोई मूल्य नहीं जोड़ता।
- भारी तर्क आवश्यक है और schema इसे निचोड़ देगा। model को पहले तर्क करने दें, फिर एक दूसरे चरण या एक समर्पित field में संरचित output उत्पन्न करें ([चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/) देखें)।
- एक अकेला label ही आपको चाहिए और API कोई schema समर्थन नहीं देता। एक allow-list के विरुद्ध सत्यापित एक छोटा enum उत्तर सरल है।
- एक सुरक्षा नियंत्रण के रूप में। एक schema आकार की गारंटी देता है, सत्य या उपयुक्तता की नहीं; सामग्री नीतियाँ [गार्डरेल](../गार्डरेल/) में आती हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भंगुर text खुरचना और अधिकांश प्रारूप त्रुटियाँ समाप्त करता है | बाधित decoding JSON Schema के केवल एक उपसमूह का समर्थन करती है, प्रदाता द्वारा भिन्न |
| एक schema prompt, बाधा, parser, और type के रूप में काम करता है | सख़्त प्रारूप तर्क-भारी कार्यों पर गुणवत्ता घटा सकते हैं |
| typed परिणाम सामान्य कोड और परीक्षणों के साथ एकीकृत होते हैं | वैध आकार ग़लत सामग्री छिपा सकता है; अर्थ संबंधी जाँचें अभी भी चाहिए |
| schema versions output बदलावों को समीक्षा योग्य बनाते हैं | बड़े या गहरे nested schemas tokens खर्च करते हैं और पहली प्रतिक्रियाएँ धीमी कर सकते हैं |
| स्पष्ट nulls और enums गढ़े मानों को घटाते हैं | मरम्मत के लिए retries लागत और latency जोड़ते हैं |

केंद्रीय तनाव नियंत्रण और अभिव्यंजकता के बीच है। schema जितना कसा, कोड परिणाम को उतनी ही विश्वसनीयता से उपभोग कर सकता है, और model के पास अनिश्चितता व्यक्त करने, समझाने, या उस मामले को संभालने की उतनी ही कम जगह है जिसकी आपने अपेक्षा नहीं की। नियंत्रित निकास द्वार छोड़ें: “बताया नहीं” के लिए nullable fields, उन मामलों के लिए एक `unreadable` enum मान या एक `notes` field जो फ़िट नहीं होते, और एक आत्मविश्वास field जब नीचे का कोड इस पर कार्य कर सके। फिर सब कुछ सत्यापित करें और जो विफल हो उसे एक व्यक्ति के पास route करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **schema को कोड में परिभाषित करें, बाक़ी उत्पन्न करें।** सत्य का एक स्रोत रखें और उससे API के लिए JSON Schema, सत्यापक, और types व्युत्पन्न करें।
- **वैकल्पिक fields पर स्पष्ट nulls पसंद करें।** सख़्त modes को अक्सर हर property मौजूद चाहिए, और `null` model को चुपचाप एक key छोड़ने के बजाय “बताया नहीं” तय करने के लिए मजबूर करता है।
- **fields को सोच-समझकर क्रमित करें।** models fields को क्रम में उत्पन्न करते हैं। अगर आप चाहते हैं कि निर्णय तर्क से सूचित हो तो एक `decision` field से पहले एक `reasoning` field रखें।
- **enums और पूर्णांक इकाइयाँ उपयोग करें।** गणनाएँ गढ़ी श्रेणियों को रोकती हैं, और पूर्णांक छोटी इकाइयाँ formatting और पूर्णांकन समस्याओं से बचती हैं।
- **fields का वर्णन करें।** schema `description` text prompt का हिस्सा है; इकाइयाँ, प्रारूप, और किनारे-के-मामले नियम बताने के लिए इसका उपयोग करें।
- **schema को version करें।** इसे नाम दें (`invoice_v3`), हर परिणाम के साथ version संग्रहीत करें, और बदलावों को API बदलावों की तरह मानें। नीचे के उपभोक्ता [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) आदतों से लाभान्वित होते हैं।
- **गंदे inputs के साथ परीक्षण करें।** लापता fields, कई मुद्राओं, घूमे scans, और output प्रारूप बदलने की कोशिश करने वाले प्रतिकूल text वाले दस्तावेज़ शामिल करें।

## ज्ञात उपयोग

- ओपनएआई की Structured Outputs सुविधा एक JSON Schema स्वीकार करती है और strict mode में अनुरूप प्रतिक्रियाओं की गारंटी देती है।
- एंथ्रोपिक का Claude API JSON Schema के साथ structured outputs, और input schemas के साथ tool use प्रदान करता है।
- ओपन-सोर्स libraries जैसे Outlines स्थानीय रूप से hosted models के लिए बाधित generation लागू करती हैं।
- इंस्ट्रक्टर (Python) और Vercel AI SDK (TypeScript) जैसी libraries model calls को schema-आधारित parsing और सत्यापन के साथ लपेटती हैं।
- इन्फ़रेंस servers जैसे llama.cpp grammar-बाधित sampling का समर्थन करते हैं।

## संबंधित पैटर्न

- [टूल उपयोग](../टूल-उपयोग/): tool arguments एक data record के बजाय एक कार्रवाई की ओर लक्षित संरचित output हैं।
- [गार्डरेल](../गार्डरेल/): संरचित output आकार की गारंटी देता है; guardrails सामग्री और नीति जाँचती हैं।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): सीमा पर कच्चे model text को एक सटीक type में बदलने के पीछे का सिद्धांत।
- [फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/): जब API एक प्रारूप लागू नहीं कर सकता तब उदाहरण इसे प्रोत्साहित करते हैं।
- [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/): तर्क को उत्तर से पहले रखें, एक अलग field या एक अलग चरण में।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): schema के विकसित होने के साथ उपभोक्ताओं को सामना करने में मदद करता है।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): model output अगले घटक के लिए अविश्वसनीय input है और उसी व्यवहार का पात्र है।
- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): schema और अर्थ संबंधी जाँचें model call की postcondition बनाती हैं।

## संदर्भ और आगे पढ़ने के लिए

- JSON Schema विनिर्देश और दस्तावेज़ीकरण। <https://json-schema.org/>
- Tim Bray (संपादक), “The JavaScript Object Notation (JSON) Data Interchange Format”, RFC 8259, IETF, 2017। <https://www.rfc-editor.org/rfc/rfc8259>
- OpenAI, “Structured Outputs”, API दस्तावेज़ीकरण। <https://platform.openai.com/docs/guides/structured-outputs>
- OpenAI, “Introducing Structured Outputs in the API”, 2024। <https://openai.com/index/introducing-structured-outputs-in-the-api/>
- Anthropic, “Structured outputs”, Claude दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
- Brandon T. Willard और Rémi Louf, “Efficient Guided Generation for Large Language Models”, 2023। <https://arxiv.org/abs/2307.09702>
- Zhi Rui Tam और अन्य, “Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of Large Language Models”, 2024। <https://arxiv.org/abs/2408.02442>
- Alexis King, “Parse, don't validate”, 2019। <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Zod दस्तावेज़ीकरण। <https://zod.dev/>
