---
title: LLM रूटिंग
slug: llm-रूटिंग
category: ai-and-ml
kind: pattern
summary: पहले हर input को वर्गीकृत करें, फिर इसे उस prompt, tool समूह, या model को भेजें जो उस प्रकार के input के लिए सबसे उपयुक्त है।
aliases:
  - एलएलएम रूटिंग
  - रूटिंग वर्कफ़्लो
  - मॉडल रूटिंग
  - इरादा रूटिंग
  - LLM Routing
  - Routing Workflow
  - Model Routing
  - Intent Routing
tags:
  - llm
  - workflows
  - classification
  - cost-optimization
related:
  - प्रॉम्प्ट-चेनिंग
  - कंटेंट-आधारित-राउटर
  - स्ट्रैटेजी
  - कैस्केड
  - ऑगमेंटेड-llm
  - ऑर्केस्ट्रेटर-वर्कर
  - स्ट्रक्चर्ड-आउटपुट
  - फ़ॉलबैक
---
# LLM रूटिंग

## सारांश

LLM routing आपकी model calls के सामने एक वर्गीकरण चरण रखती है। एक router (एक छोटा model, एक embedding classifier, या सादे नियम) तय करता है कि यह किस प्रकार का input देख रहा है, और input फिर उस प्रकार के लिए विशेषीकृत एक नीचे के पथ द्वारा संभाला जाता है: इसका अपना prompt, इसके अपने tools, या एक सस्ता या मज़बूत model। “यह क्या है?” को “मैं इसे कैसे संभालूँ?” से अलग करना हर पथ को दूसरों को ख़राब किए बिना tune करने देता है।

## अन्य नाम

रूटिंग वर्कफ़्लो (Routing Workflow), मॉडल रूटिंग (Model Routing, जब पथ मुख्य रूप से model द्वारा भिन्न होते हैं), इरादा रूटिंग (Intent Routing, बातचीत सिस्टमों में)।

## उद्देश्य

विशिष्ट श्रेणियों को पहले पहचानकर और हर एक को उसके लिए अनुकूलित एक handler को भेजकर inputs की एक मिश्रित धारा को अच्छी तरह संभालें, ताकि एक श्रेणी सुधारना कभी चुपचाप दूसरी को न तोड़े और महँगी क्षमता केवल वहाँ खर्च हो जहाँ इसकी ज़रूरत है।

## समस्या

एक software कंपनी का support inbox प्रति दिन लगभग 8,000 messages प्राप्त करता है। लगभग आधे password और login समस्याएँ हैं, एक चौथाई billing प्रश्न हैं, कुछ bug reports हैं, और कुछ क़ानूनी या सुरक्षा मामले हैं जिन्हें एक घंटे के भीतर एक मनुष्य तक पहुँचना होगा।

टीम अपने सबसे सक्षम model पर चलते, सब कुछ के लिए एक prompt से शुरू करती है। यह काम करता है, लेकिन यह बहुत खर्च करता है, क्योंकि एक password reset उत्तर को एक frontier model की ज़रूरत नहीं। इससे बदतर, हर सुधार किसी और चीज़ से टकराता है। billing के लिए विस्तृत refund नियम जोड़ना model को bugs रिपोर्ट करने वाले लोगों को refunds देने पर मजबूर करता है। bugs के लिए “reproduction चरण पूछें” जोड़ना इसे एक locked-out user से reproduce करने के चरण पूछवाता है। prompt “अगर user X के बारे में पूछ रहा है, तो...” clauses की एक फैली सूची बन जाता है, और model उनमें से कुछ का कुछ समय पालन करता है।

श्रेणियाँ वास्तविक और विशिष्ट हैं, और हर एक अलग निर्देश, tools, और model गुणवत्ता चाहती है। एक prompt उन सबकी अच्छी तरह सेवा नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **inputs विशिष्ट श्रेणियों में आते हैं।** हर श्रेणी के अलग निर्देश, ज्ञान, और tools हैं।
- **निर्देश हस्तक्षेप करते हैं।** एक श्रेणी के लिए एक साझा prompt को अनुकूलित करना दूसरों पर प्रदर्शन घटाता है।
- **क्षमता पैसे खर्च करती है।** मज़बूत models धीमे और महँगे हैं; कई inputs एक छोटे model के लिए पर्याप्त आसान हैं।
- **वर्गीकरण ग़लत हो सकता है।** एक ग़लत route किया input ग़लत प्रश्न का एक आत्मविश्वासी उत्तर पाता है।
- **कुछ श्रेणियाँ उच्च जोखिम हैं।** सुरक्षा reports या क़ानूनी धमकियों को कभी स्वचालित रूप से नहीं संभाला जाना चाहिए, भले ही classifier अनिश्चित हो।
- **routing एक hop जोड़ती है।** classifier की latency और लागत हर अनुरोध के सामने बैठती है।

## समाधान

काम को एक router और routes के एक समूह में बाँटें।

प्रतिभागी हैं:

- **Router**: input को श्रेणियों के एक निश्चित समूह में से एक में वर्गीकृत करता है। यह [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) द्वारा सीमित एक LLM call, labeled उदाहरणों पर प्रशिक्षित एक पारंपरिक [statistical classifier](https://en.wikipedia.org/wiki/Statistical_classification), एक embedding समानता lookup, या सरल नियम हो सकता है। इसे label के साथ एक आत्मविश्वास या कारण लौटाना चाहिए।
- **Routes**: नीचे के handlers, प्रति श्रेणी एक। हर एक आमतौर पर अपने system prompt, tools, retrieval index, और model विकल्प के साथ एक [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/), या एक [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) workflow, या एक गैर-LLM पथ जैसे एक मानव queue है।
- **नीति**: वे नियम जो एक वर्गीकरण को एक निर्णय में बदलते हैं, आत्मविश्वास सीमाओं, अज्ञात inputs के लिए एक default route, और कुछ श्रेणियों को मनुष्यों के पास मजबूर करने वाले overrides सहित।

दो सामान्य स्वाद हैं। **कार्य routing** विभिन्न प्रकार के अनुरोध को विभिन्न prompts और tools को भेजती है (billing बनाम तकनीकी support)। **Model routing** आसान अनुरोधों को एक छोटे, तेज़ model को और कठिन अनुरोधों को एक बड़े को भेजती है; RouteLLM और FrugalGPT जैसे अनुसंधान दिखाते हैं कि यह गुणवत्ता को हमेशा सबसे मज़बूत उपयोग करने के निकट रखते हुए लागत में पर्याप्त कटौती कर सकता है।

LLM routing messaging [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) का एक विशेषीकरण है: routing निर्णय message सामग्री पर निर्भर है। अंतर यह है कि सामग्री प्राकृतिक भाषा है, इसलिए router स्वयं संभाव्य है और किसी अन्य model की तरह सीमाएँ, fallbacks, और मूल्यांकन चाहता है। यह [स्ट्रैटेजी](../स्ट्रैटेजी/) से भी मिलता-जुलता है, इस मोड़ के साथ कि एक model, न कि caller, strategy चुनता है। इसे [कैस्केड](../कैस्केड/) से भ्रमित न करें, जो पहले एक सस्ता model आज़माता है और केवल तभी escalate करता है जब इसका उत्तर पर्याप्त अच्छा नहीं; एक router किसी भी handler के चलने से पहले तय करता है।

## संरचना

```mermaid
flowchart LR
    In[Support message] --> R{Router}
    R -- account_access --> A[Account route: small model + reset tool]
    R -- billing --> B[Billing route: large model + invoices tool]
    R -- bug_report --> C[Bug route: chain that files a ticket]
    R -- security_or_legal --> H[Human queue]
    R -- low confidence --> D[General route: large model]
    A --> Out[Reply]
    B --> Out
    C --> Out
    D --> Out
```

router message पढ़ता है और एक श्रेणी, एक आत्मविश्वास, और एक-पंक्ति कारण लौटाता है। नीति पहले overrides लागू करती है (सुरक्षा और क़ानूनी हमेशा लोगों के पास जाते हैं), फिर आत्मविश्वास सीमा, फिर मेल खाते route को भेजती है। हर route अपने prompt और tools का स्वामी है और कभी दूसरों के लिए लिखे निर्देश नहीं देखता।

## उदाहरण

router एक सख़्त JSON उत्तर के साथ एक छोटा model उपयोग करता है। routes श्रेणी द्वारा keyed एक map में पंजीकृत हैं, इसलिए एक श्रेणी जोड़ना एक compile-time-जाँचा बदलाव है।

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean }): Promise<string>;
}

const CATEGORIES = ["account_access", "billing", "bug_report", "security_or_legal", "other"] as const;
type Category = (typeof CATEGORIES)[number];

interface Classification { category: Category; confidence: number; reason: string }

interface SupportMessage { id: string; customerId: string; subject: string; body: string }
type RouteResult = { kind: "reply"; text: string } | { kind: "escalated"; queue: string };
type Route = (message: SupportMessage) => Promise<RouteResult>;

const ROUTER_SYSTEM = [
  "Classify the support message into exactly one category:",
  "account_access: login, password, two-factor, locked accounts.",
  "billing: invoices, charges, refunds, plan changes.",
  "bug_report: the product behaves incorrectly.",
  "security_or_legal: vulnerabilities, data breaches, legal threats, law enforcement.",
  "other: anything else.",
  'Reply with JSON: {"category": string, "confidence": number between 0 and 1, "reason": string}.',
].join("\n");

export class SupportRouter {
  constructor(
    private readonly model: ModelClient,
    private readonly routes: Record<Category, Route>,
    private readonly fallback: Route,
    private readonly minConfidence = 0.7,
    private readonly onRouted: (id: string, c: Classification, routed: string) => void = () => {},
  ) {}

  async classify(message: SupportMessage): Promise<Classification> {
    const raw = await this.model.complete({
      model: "small-fast",
      system: ROUTER_SYSTEM,
      prompt: `Subject: ${message.subject}\n\n${message.body.slice(0, 4000)}`,
      json: true,
    });
    try {
      const parsed = JSON.parse(raw) as Partial<Classification>;
      const category = CATEGORIES.find((c) => c === parsed.category) ?? "other";
      const confidence = typeof parsed.confidence === "number" ? Math.min(1, Math.max(0, parsed.confidence)) : 0;
      return { category, confidence, reason: String(parsed.reason ?? "") };
    } catch {
      return { category: "other", confidence: 0, reason: "unparseable router output" };
    }
  }

  async handle(message: SupportMessage): Promise<RouteResult> {
    // Cheap keyword override runs before the model: some risks are not worth a probabilistic call.
    if (/\b(breach|subpoena|vulnerability|lawsuit)\b/i.test(message.body)) {
      this.onRouted(message.id, { category: "security_or_legal", confidence: 1, reason: "keyword" }, "security_or_legal");
      return this.routes.security_or_legal(message);
    }

    const c = await this.classify(message);
    const routed = c.category === "security_or_legal" || c.confidence >= this.minConfidence ? c.category : "fallback";
    this.onRouted(message.id, c, routed);
    return routed === "fallback" ? this.fallback(message) : this.routes[c.category](message);
  }
}
```

routes को जोड़ना। हर route एक अलग model, prompt, और tool समूह उपयोग करने के लिए स्वतंत्र है।

```typescript
declare const model: ModelClient;
declare function lookupInvoices(customerId: string): Promise<string>;
declare function fileBugTicket(message: SupportMessage, summary: string): Promise<string>;
declare function enqueueForHumans(queue: string, message: SupportMessage): Promise<void>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const reply = (text: string): RouteResult => ({ kind: "reply", text });

const routes: Record<Category, Route> = {
  account_access: async (m) => reply(await model.complete({
    model: "small-fast",
    system: "You help users regain account access. Link to the reset page; never ask for passwords.",
    prompt: m.body,
  })),
  billing: async (m) => reply(await model.complete({
    model: "large-careful",
    system: "You answer billing questions using only the invoice data provided. Refunds over $100 need approval; say so.",
    prompt: `Invoices:\n${await lookupInvoices(m.customerId)}\n\nMessage:\n${m.body}`,
  })),
  bug_report: async (m) => {
    const summary = await model.complete({ model: "small-fast", system: "Summarize this bug report in three lines.", prompt: m.body });
    const ticket = await fileBugTicket(m, summary);
    return reply(`Thanks for the report. We filed it as ${ticket} and will update you there.`);
  },
  security_or_legal: async (m) => {
    await enqueueForHumans("security-legal", m);
    return { kind: "escalated", queue: "security-legal" };
  },
  other: async (m) => reply(await model.complete({ model: "large-careful", system: "You are a helpful support agent.", prompt: m.body })),
};

const router = new SupportRouter(model, routes, routes.other, 0.7, (id, c, routed) =>
  metrics.increment("support.routed", { category: c.category, routed }),
);

const result = await router.handle({
  id: "msg_501",
  customerId: "cust_77",
  subject: "Charged twice",
  body: "My card was charged twice for the Pro plan this month.",
});
console.log(result);
```

`Record<Category, Route>` उपयोग करने का मतलब है कि अगर किसी श्रेणी में route नहीं है तो compiler build करने से मना करता है। router metric, पूर्वानुमानित श्रेणी और वास्तव में लिए route दोनों से tagged, वह है जिसे आप सीमा tune करने के लिए देखेंगे।

## कब उपयोग करें

- inputs उन श्रेणियों में आते हैं जिन्हें स्पष्ट रूप से अलग निर्देश, tools, या ज्ञान चाहिए।
- एक अकेले prompt ने सशर्त निर्देश जमा किए हैं जो एक-दूसरे में हस्तक्षेप करते हैं।
- कई अनुरोध आसान हैं और एक छोटा model उन्हें संभाल सकता है, इसलिए routing लागत और latency में कटौती करेगी।
- कुछ श्रेणियों को स्वचालन को पूरी तरह दरकिनार करना होगा, और आपको उन्हें मोड़ने के लिए एक विश्वसनीय gate चाहिए।
- वर्गीकरण सटीक रूप से किया जा सकता है, या तो एक model द्वारा या आपके ऐतिहासिक data पर प्रशिक्षित एक पारंपरिक classifier द्वारा।

## कब उपयोग न करें

- सभी inputs को समान संचालन चाहिए। एक router बिना लाभ के एक hop और एक विफलता मोड जोड़ता है।
- श्रेणियाँ इतनी अतिव्याप्त हैं कि router उन्हें विश्वसनीय रूप से अलग नहीं बता सकता; आप अपना समय ग़लत routes debug करने में बिताएँगे।
- एक अकेले input को एक साथ कई handlers चाहिए (एक message जो billing प्रश्न और bug report दोनों है)। कई पहलुओं को कवर करने के लिए [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) या [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/) उपयोग करें।
- आप कोशिश करने से पहले कठिनाई का न्याय नहीं कर सकते। निम्न-गुणवत्ता output पर escalate करने वाला एक [कैस्केड](../कैस्केड/) पहले से कठिनाई की भविष्यवाणी करने से बेहतर फ़िट हो सकता है।
- मात्रा इतनी कम है कि हमेशा सबसे मज़बूत model उपयोग करना router बनाने और बनाए रखने से कम खर्च करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर route का एक केंद्रित prompt है, इसलिए एक को tune करना दूसरों को नहीं तोड़ता | ग़लत वर्गीकरण inputs को एक आत्मविश्वासी रूप से ग़लत handler को भेजता है |
| सस्ते inputs सस्ते models को जाते हैं, अक्सर एक बड़ी लागत बचत | हर अनुरोध में एक वर्गीकरण call (latency और लागत) जोड़ता है |
| उच्च-जोखिम श्रेणियों को मनुष्यों के पास मजबूर किया जा सकता है | version और मूल्यांकन करने के लिए अधिक prompts, models, और routes |
| स्पष्ट श्रेणी labels analytics और reporting सुधारते हैं | products और users के बदलने के साथ श्रेणी सीमाएँ भटकती हैं |
| routes विभिन्न टीमों द्वारा विकसित और स्वामित्व में हो सकते हैं | श्रेणियों में फैले अनुरोध ख़राब फ़िट होते हैं |

केंद्रीय तनाव विशेषीकरण और ग़लत routing के बीच है। अधिक, बारीक routes हर handler को एक तीक्ष्ण prompt देते हैं, लेकिन अधिक सीमाओं का मतलब है classifier के ग़लत होने की अधिक जगहें, और एक ग़लत route अक्सर एक चमकदार, अप्रासंगिक उत्तर उत्पन्न करता है जिसे एक सामान्य वाले से पहचानना कठिन है। श्रेणी समूह को छोटा रखें, labeled data पर प्रति श्रेणी router की [precision and recall](https://en.wikipedia.org/wiki/Precision_and_recall) मापें, और अनिश्चित inputs को एक सर्वोत्तम अनुमान के बजाय एक सक्षम सामान्य route दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक default रखें।** अज्ञात और कम-आत्मविश्वास inputs को एक सुरक्षित, सामान्य handler चाहिए। इसे router विफलताओं और timeouts के लिए एक [फ़ॉलबैक](../फ़ॉलबैक/) के साथ जोड़ें।
- **स्व-रिपोर्ट आत्मविश्वास पर अंधाधुंध भरोसा न करें।** model-रिपोर्ट आत्मविश्वास ख़राब रूप से calibrated है। labeled data के विरुद्ध सीमा calibrate करें, या जब आप कर सकें log probabilities या एक प्रशिक्षित classifier उपयोग करें।
- **model से पहले overrides।** उच्च-जोखिम मामलों के लिए सस्ते नियतात्मक नियम किसी भी classifier से अधिक भरोसेमंद हैं।
- **श्रेणी, आत्मविश्वास, और route log करें।** साप्ताहिक ग़लत routes का नमूना लें और उन्हें router के मूल्यांकन समूह में जोड़ें।
- **गैर-LLM routers पर विचार करें।** एक embedding nearest-neighbor या एक fine-tuned छोटा classifier अक्सर एक model को prompt करने से तेज़, सस्ता, और अधिक स्थिर है, जब आपके पास labeled data हो।
- **routes को वापस सौंपने दें।** एक route जो पाता है कि इसे ग़लत प्रकार का input मिला उसे “मेरा नहीं” लौटाने और सुधार करने के बजाय fallback शुरू करने में सक्षम होना चाहिए।

## ज्ञात उपयोग

- एंथ्रोपिक का “Building effective agents” ग्राहक सेवा प्रश्नों (सामान्य प्रश्न, refunds, तकनीकी support) के लिए और आसान प्रश्नों को छोटे models और कठिन वालों को अधिक सक्षम models को भेजने के लिए routing का वर्णन करता है।
- रूटएलएलएम, LMSYS और सहयोगियों से, एक open-source framework है जो preference data उपयोग करके एक मज़बूत और एक कमज़ोर model के बीच routers प्रशिक्षित करता है।
- फ़्रुगलजीपीटी ने सबसे मज़बूत अकेले model की गुणवत्ता से मेल खाते हुए लागत में कटौती के लिए LLM cascades और संबंधित रणनीतियों का अध्ययन किया।
- कई मॉडल gateways और API aggregators स्वचालित model चयन प्रदान करते हैं जो हर prompt को पूर्वानुमानित कठिनाई या लागत के आधार पर एक model को route करता है।

## संबंधित पैटर्न

- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): वह messaging पैटर्न जिसका यह विशेषीकरण है; LLM routing नियमों को एक संभाव्य classifier से बदलती है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): हर route एक strategy है; router run time पर एक चुनता है।
- [कैस्केड](../कैस्केड/): पहले सस्ता आज़माता है और तथ्य के बाद escalate करता है, जहाँ routing पहले तय करती है।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): routing अक्सर एक chain का पहला चरण है, और हर route स्वयं एक chain हो सकता है।
- [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/): हर route के लिए सामान्य निर्माण खंड।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): जब एक input को एक के बजाय कई handlers चाहिए।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): router के उत्तर को parse योग्य और इसके labels को अनुमत समूह के भीतर रखता है।
- [फ़ॉलबैक](../फ़ॉलबैक/): अनिश्चित या विफल वर्गीकरण के लिए default route।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic Engineering, दिसंबर 2024। <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, GitHub पर claude-cookbooks repository, “patterns/agents” निर्देशिका, जिसमें एक routing उदाहरण शामिल है। <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Isaac Ong और अन्य, “RouteLLM: Learning to Route LLMs with Preference Data”, 2024। <https://arxiv.org/abs/2406.18665>
- Lingjiao Chen, Matei Zaharia, और James Zou, “FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance”, 2023। <https://arxiv.org/abs/2305.05176>
- Yongliang Shen और अन्य, “HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face”, NeurIPS 2023। उप-कार्यों के लिए विशेषज्ञ models चुनने के लिए एक model उपयोग करता है। <https://arxiv.org/abs/2303.17580>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Content-Based Router” देखें। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Microsoft, “AI agent orchestration patterns”, Azure Architecture Center। handoff orchestration कवर करता है, agents के बीच routing का एक संबंधित रूप। <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025।
