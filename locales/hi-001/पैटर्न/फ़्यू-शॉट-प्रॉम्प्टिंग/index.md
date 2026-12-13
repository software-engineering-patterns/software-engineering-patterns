---
title: फ़्यू-शॉट प्रॉम्प्टिंग
slug: फ़्यू-शॉट-प्रॉम्प्टिंग
category: ai-and-ml
kind: pattern
summary: prompt में एक language model को कुछ हल किए input-output उदाहरण दिखाएँ ताकि यह बिना किसी training के आपके चाहे कार्य, प्रारूप, और निर्णय का अनुमान लगाए।
aliases:
  - फ़्यू-शॉट प्रॉम्प्टिंग
  - अल्प-उदाहरण प्रॉम्प्टिंग
  - संदर्भ-में सीखना
  - बहु-शॉट प्रॉम्प्टिंग
  - उदाहरण द्वारा प्रॉम्प्टिंग
  - Few-Shot Prompting
  - In-Context Learning
  - Multishot Prompting
  - Prompting by Example
tags:
  - llm
  - prompt-engineering
  - in-context-learning
related:
  - चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
  - स्ट्रक्चर्ड-आउटपुट
  - रिट्रीवल-ऑगमेंटेड-जनरेशन
  - एम्बेडिंग
  - ट्रांसफ़र-लर्निंग
  - कॉन्टेक्स्ट-विंडो-प्रबंधन
  - llm-ऐज़-ए-जज
  - प्रॉम्प्ट-चेनिंग
---
# फ़्यू-शॉट प्रॉम्प्टिंग

## सारांश

few-shot prompting वास्तविक input से पहले, prompt में कुछ उदाहरण inputs और उनके वांछित outputs रखती है। model उदाहरणों से pattern (labels, प्रारूप, विवरण का स्तर, किनारे-के-मामले संचालन) पकड़ता है और इसे नए मामले पर लागू करता है। यह एक model को एक विशिष्ट व्यवहार की ओर ले जाने का सबसे तेज़ तरीका है, और अक्सर सबसे प्रभावी, इसे प्रशिक्षित करने से कम।

## अन्य नाम

संदर्भ-में सीखना (In-Context Learning), बहु-शॉट प्रॉम्प्टिंग (Multishot Prompting), उदाहरण द्वारा प्रॉम्प्टिंग (Prompting by Example)। “Zero-shot” का मतलब कोई उदाहरण नहीं, “one-shot” का मतलब एक, और “few-shot” का आमतौर पर मतलब दो से कुछ दर्जन।

## उद्देश्य

एक कार्य को केवल विवरण के बजाय प्रदर्शन द्वारा संप्रेषित करें, ताकि एक सामान्य-उद्देश्य [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) ऐसे outputs उत्पन्न करे जो आपके labels, प्रारूप, और निर्णयों से मेल खाते हों, इसके weights में बिना किसी बदलाव के।

## समस्या

आप एक online store चलाते हैं और चाहते हैं कि एक model आने वाले support emails को पाँच queues में से एक में route करे: `shipping`, `returns`, `billing`, `product-question`, और `account`। आप queues और हर एक में क्या आता है सूचीबद्ध करते हुए एक सावधान निर्देश लिखते हैं। यह स्पष्ट मामलों के लिए काम करता है और बाक़ी पर डगमगाता है।

“मेरा package delivered कहता है लेकिन मुझे कभी नहीं मिला, क्या मुझे मेरा पैसा वापस मिल सकता है?” `shipping` के बजाय `billing` में जाता है, क्योंकि आपकी टीम लापता packages को shipping में संभालती है भले ही ग्राहक पैसे का उल्लेख करे। “क्या मैं अपने order पर email बदल सकता हूँ?” `account` में जाता है, हालाँकि आपकी टीम order बदलावों को `shipping` पर route करती है। कभी-कभी model बड़े अक्षर के साथ “Shipping” उत्तर देता है, या स्पष्टीकरण का एक वाक्य जोड़ता है, और आपका parser अटक जाता है।

आप निर्देश में नियम जोड़ते रह सकते हैं, लेकिन हर नियम नई अस्पष्टताएँ उत्पन्न करता है, और prompt एक नीति manual बन जाता है जिसे कोई बनाए नहीं रख सकता। ये निर्णय दिखाने में आसान और वर्णन करने में कठिन हैं। आपके support प्रमुख दस मिनट में बीस सीमांत emails को label कर सकते हैं, और वे बीस उदाहरण नियमों के दो पृष्ठों से अधिक आपकी परिपाटियों के बारे में जानकारी वहन करते हैं।

## संदर्भ और प्रभावी कारक

- **कुछ परिपाटियाँ बताने से दिखाने में आसान हैं।** लहजा, विवरण का स्तर, और अस्पष्ट श्रेणी सीमाएँ कहाँ खींचनी हैं सटीक विवरण का विरोध करते हैं।
- **training धीमी और महँगी है।** fine-tuning, [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/) का एक रूप, सैकड़ों या हज़ारों labeled उदाहरण, एक training pipeline, और model hosting निर्णय चाहता है। आपके पास अभी वह data नहीं हो सकता।
- **context सीमित है और मुफ़्त नहीं।** हर उदाहरण हर अनुरोध पर tokens उपयोग करता है, लागत और latency जोड़ते हुए और [कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/) के लिए अन्य सामग्री से प्रतिस्पर्धा करते हुए।
- **models उदाहरणों की बहुत ईमानदारी से नकल करते हैं।** वे सतही विशेषताओं (लंबाई, वाक्यांश, label वितरण) की नकल करते हैं, केवल इच्छित नियम की नहीं।
- **क्रम और चयन मायने रखते हैं।** अनुसंधान ने दिखाया है कि उदाहरणों का चयन और क्रम सटीकता को पर्याप्त रूप से झुला सकता है।
- **उदाहरण सड़ते हैं।** product बदलाव पुराने उदाहरणों को ग़लत बनाते हैं, और कोई तब तक नोटिस नहीं करता जब तक outputs ख़राब नहीं होते।

## समाधान

उच्च-गुणवत्ता, प्रतिनिधि input-output जोड़ों का एक समूह इकट्ठा करें और उनमें से कुछ को prompt में शामिल करें, ठीक वैसे प्रारूपित जैसे आप model का output दिखना चाहते हैं। पहले निर्देश रखें, फिर उदाहरण, फिर वास्तविक input, और model को pattern पूरा करने दें।

Brown और सहयोगियों (2020) ने GPT-3 के साथ दिखाया कि पर्याप्त बड़े models इस प्रकार का [in-context learning](https://en.wikipedia.org/wiki/In-context_learning) करते हैं: कुछ प्रदर्शन दिए जाने पर, वे ऐसे कार्य करते हैं जिन पर उन्हें कभी स्पष्ट रूप से प्रशिक्षित नहीं किया गया, कभी-कभी fine-tuned सिस्टमों के साथ प्रतिस्पर्धी रूप से। बाद के काम ने पाया कि अधिकांश लाभ label क्षेत्र, input वितरण, और प्रारूप दिखाने से आता है, केवल हर अलग जोड़ी की सटीकता से नहीं (Min और सहयोगी, 2022)। दूसरे शब्दों में, उदाहरण ज़्यादातर model को सिखाते हैं *कि यह किस प्रकार का कार्य है और उत्तर कैसा दिखता है*, जो ठीक वही है जिससे विवरण संघर्ष करते हैं।

प्रतिभागी हैं:

- **निर्देश**: कार्य और इसकी बाधाओं का एक छोटा कथन। उदाहरण इसे प्रतिस्थापित नहीं करते; वे इसे तीक्ष्ण करते हैं।
- **उदाहरण बैंक**: labeled जोड़ों का एक संकलित, versioned संग्रह, जानबूझकर किनारे के मामलों सहित।
- **Selector**: चुनता है कि कौन से उदाहरण एक विशेष prompt में जाते हैं। स्थिर चयन एक निश्चित समूह उपयोग करता है; गतिशील चयन वर्तमान input के सबसे समान उदाहरण retrieve करता है।
- **Formatter**: उदाहरणों को सुसंगत रूप से प्रस्तुत करता है, या तो बारी-बारी user और assistant turns के रूप में या एक message के अंदर सीमांकित खंडों के रूप में।
- **Model**: नए input के लिए pattern पूरा करता है।

गतिशील चयन retrieval का एक रूप है: हर उदाहरण को एक [एम्बेडिंग](../एम्बेडिंग/) model से embed करें, आने वाले input को embed करें, और निकटतम पड़ोसी चुनें। Liu और सहयोगियों (2021) ने पाया कि शब्दार्थ रूप से समान उदाहरण यादृच्छिक वालों से बेहतर प्रदर्शन करते हैं। यह [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/) जैसा ही तंत्र है, लेकिन आप जो retrieve करते हैं वह कार्य के प्रदर्शन हैं, उत्तर देने के लिए तथ्य नहीं।

## संरचना

```mermaid
flowchart LR
    I[New input] --> S[Selector]
    B[(Example bank)] --> S
    S --> F[Formatter]
    T[Instruction] --> F
    I --> F
    F --> P[Prompt: instruction, examples, input]
    P --> M[LLM]
    M --> O[Output in the demonstrated format]
```

selector बैंक से उदाहरण चुनता है, या तो निश्चित या नए input के आधार पर। formatter निर्देश, उदाहरणों, और नए input को एक prompt में इकट्ठा करता है, हर उदाहरण को ठीक उस output प्रारूप में प्रस्तुत करते हुए जिसकी आप अपेक्षा करते हैं। model अंत में एक अंतराल के साथ एक pattern देखता है और इसे भरता है।

## उदाहरण

गतिशील उदाहरण चयन के साथ एक ticket router। यह सबसे समान labeled emails चुनता है, प्रति queue कम से कम एक उदाहरण रखता है ताकि model पूरा label क्षेत्र देखे, और उदाहरणों को पूर्व बातचीत turns के रूप में प्रारूपित करता है।

```typescript
const QUEUES = ["shipping", "returns", "billing", "product-question", "account"] as const;
type Queue = (typeof QUEUES)[number];

interface LabeledEmail {
  id: string;
  subject: string;
  body: string;
  queue: Queue;
  embedding: number[];
}

type Message = { role: "user" | "assistant"; content: string };

interface ChatModel {
  complete(args: { system: string; messages: Message[]; maxTokens: number; temperature: number }): Promise<string>;
}

interface Embedder {
  embed(text: string): Promise<number[]>;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// Nearest neighbors, plus the best example of any queue not yet covered.
function selectExamples(bank: LabeledEmail[], query: number[], k: number): LabeledEmail[] {
  const ranked = bank
    .map((example) => ({ example, score: cosine(example.embedding, query) }))
    .sort((a, b) => b.score - a.score);

  const chosen = ranked.slice(0, k);
  for (const queue of QUEUES) {
    if (!chosen.some((c) => c.example.queue === queue)) {
      const best = ranked.find((r) => r.example.queue === queue);
      if (best) chosen.push(best);
    }
  }
  // Most similar last, closest to the real input.
  return chosen.sort((a, b) => a.score - b.score).map((c) => c.example);
}

const formatEmail = (subject: string, body: string) => `<email>\nSubject: ${subject}\n\n${body}\n</email>`;

const SYSTEM = `You route customer emails for an online store to one support queue.
Queues: ${QUEUES.join(", ")}.
Missing, late, or damaged deliveries go to shipping, even if the customer asks for money back.
Changes to an order that has not shipped go to shipping.
Answer with the queue name only.`;

export class TicketRouter {
  constructor(
    private readonly model: ChatModel,
    private readonly embedder: Embedder,
    private readonly bank: LabeledEmail[],
    private readonly k = 6,
  ) {}

  async route(subject: string, body: string): Promise<Queue> {
    const query = await this.embedder.embed(`${subject}\n${body}`);
    const examples = selectExamples(this.bank, query, this.k);

    const messages: Message[] = examples.flatMap((ex): Message[] => [
      { role: "user", content: formatEmail(ex.subject, ex.body) },
      { role: "assistant", content: ex.queue },
    ]);
    messages.push({ role: "user", content: formatEmail(subject, body) });

    const answer = (await this.model.complete({ system: SYSTEM, messages, maxTokens: 5, temperature: 0 })).trim();
    const queue = QUEUES.find((q) => q === answer.toLowerCase());
    if (!queue) throw new Error(`Unexpected routing answer: ${JSON.stringify(answer)}`);
    return queue;
  }
}

// Usage
declare const model: ChatModel;
declare const embedder: Embedder;
declare function loadExampleBank(version: string): Promise<LabeledEmail[]>;

const router = new TicketRouter(model, embedder, await loadExampleBank("2026-11"));
const queue = await router.route(
  "Where is my order?",
  "Tracking says delivered yesterday but there is nothing at my door. I'd like a refund.",
);
console.log(queue); // "shipping", following the demonstrated convention
```

निर्देश अभी भी उन दो नीतियों को बताता है जिन्होंने परेशानी पैदा की, और उदाहरण उन्हें प्रदर्शित करते हैं। उदाहरण बैंक version द्वारा load होता है, इसलिए आप एक routing regression को उस बैंक बदलाव से जोड़ सकते हैं जिसने इसे पैदा किया। output पर भरोसा करने के बजाय अनुमत labels के विरुद्ध सत्यापित किया जाता है; एक अकेले label से समृद्ध किसी भी चीज़ के लिए, few-shot prompting को [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) के साथ जोड़ें।

## कब उपयोग करें

- कार्य उन परिपाटियों पर निर्भर है जो वर्णन करने से प्रदर्शित करने में आसान हैं: श्रेणी सीमाएँ, घरेलू शैली, लहजा, विवरण का स्तर।
- आपको एक विशिष्ट output प्रारूप चाहिए और model इससे भटकता रहता है।
- आपके पास कुछ दर्जन अच्छे उदाहरण हैं लेकिन वे हज़ारों नहीं जो fine-tuning चाहता है।
- आप जल्दी पुनरावृत्ति करना चाहते हैं: उदाहरण संपादित करने में मिनट लगते हैं, फिर से प्रशिक्षित करने में दिन।
- inputs व्यापक रूप से भिन्न होते हैं, और समान पिछले मामलों को retrieve करना model को सीधे प्रासंगिक मिसाल देता है।

## कब उपयोग न करें

- एक स्पष्ट निर्देश पहले से वह व्यवहार पाता है जो आप चाहते हैं। Zero-shot prompts छोटे, सस्ते हैं, और outputs को उदाहरण सतही विशेषताओं की ओर पक्षपाती नहीं करते।
- आपके पास हज़ारों labeled उदाहरण और उच्च मात्रा है। एक छोटे model को fine-tune करना हर अनुरोध पर लंबे prompts के लिए भुगतान करने से सस्ता और अधिक सटीक हो सकता है।
- कार्य को रचनात्मक विविधता चाहिए। उदाहरण outputs को अपने वाक्यांश और लंबाई की ओर खींचते हैं।
- context पहले से retrieved दस्तावेज़ों या बातचीत इतिहास से तंग है; उदाहरण उसी budget के लिए प्रतिस्पर्धा करते हैं।
- आपको प्रारूप से अधिक चरण-दर-चरण तर्क चाहिए। [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/) पर विचार करें, संभवतः कुछ तर्क उदाहरणों के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई training नहीं, कोई नया model नहीं, बदलाव तुरंत प्रभावी होते हैं | उदाहरण हर अनुरोध पर tokens, latency, और पैसा खर्च करते हैं |
| वे अस्पष्ट परिपाटियाँ संप्रेषित करता है जो निर्देश नहीं कर सकते | model सतही विशेषताओं की नकल करता है: लंबाई, शब्द, label आवृत्तियाँ |
| छोटी data आवश्यकता: मुट्ठी भर से कुछ दर्जन उदाहरण | इसके प्रति संवेदनशील कि कौन से उदाहरण और किस क्रम में चुने गए |
| उदाहरण दस्तावेज़ीकरण और परीक्षण मामलों के रूप में भी काम करते हैं | product बदलने के साथ उदाहरण बैंक को संकलन और versioning चाहिए |
| गतिशील चयन हर input के अनुकूल होता है | गतिशील चयन एक embedding call और एक retrieval index जोड़ता है |

केंद्रीय तनाव मार्गदर्शन और पक्षपात के बीच है। हर उदाहरण model को बताता है कि आप क्या चाहते हैं और इसे उस उदाहरण की विशेष विशेषताओं की ओर भी धकेलता है। तीन उदाहरण जो सभी संयोग से छोटे हैं और `shipping` labeled हैं outputs को छोटे उत्तरों और `shipping` की ओर धकेलेंगे। labels, लंबाइयों, और कठिनाई में विविधता के लिए उदाहरण चुनें; उन कठिन मामलों को शामिल करें जिनकी आप परवाह करते हैं; और हर बदलाव के प्रभाव को उन मामलों के बजाय एक अलग रखे मूल्यांकन समूह पर मापें जिन्हें आप घूर रहे थे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उदाहरणों को ठीक अपेक्षित output की तरह प्रारूपित करें।** अगर आप खाली labels चाहते हैं, तो खाली labels दिखाएँ। अगर आप JSON चाहते हैं, तो उसी क्रम में उन्हीं keys के साथ JSON दिखाएँ।
- **labels संतुलित करें।** Zhao और सहयोगियों (2021) ने बहुमत-label और हालिया पक्षपातों का दस्तावेज़ीकरण किया: models उन labels का पक्ष लेते हैं जो prompt में अक्सर या अंत में दिखते हैं।
- **क्रम संवेदनशीलता का परीक्षण करें।** Lu और सहयोगियों (2022) ने दिखाया कि उन्हीं उदाहरणों को क्रमपरिवर्तित करना सटीकता को पर्याप्त रूप से खिसका सकता है। कुछ क्रमों का मूल्यांकन करें, या सबसे समान उदाहरणों को अंत में रखें और उस नियम को निश्चित रखें।
- **स्पष्ट रूप से सीमांकित करें।** उदाहरणों को tags में लपेटें या अलग बातचीत turns उपयोग करें ताकि model उदाहरणों को वास्तविक input से अलग बता सके।
- **परीक्षण समूह अलग रखें।** उन emails पर मूल्यांकन न करें जो उदाहरण बैंक में भी हैं।
- **बैंक को version करें।** उदाहरणों को IDs और एक version के साथ संग्रहीत करें, log करें कि हर अनुरोध ने कौन से उदाहरण उपयोग किए, और नीतियाँ बदलने पर बैंक की समीक्षा करें।
- **निजी data के रिसाव का ध्यान रखें।** वास्तविक ग्राहक messages से लिए उदाहरणों को किसी अन्य संग्रहीत personal data जैसा ही redaction चाहिए।

## ज्ञात उपयोग

- जीपीटी-3 पेपर, “Language Models are Few-Shot Learners”, ने few-shot prompting को अनुवाद, प्रश्न उत्तर, और अंकगणित में एक सामान्य तकनीक के रूप में स्थापित किया।
- एंथ्रोपिक और OpenAI की prompting मार्गदर्शिकाएँ प्रारूप और शैली को संचालित करने के लिए उदाहरण अनुशंसित करती हैं।
- प्रॉम्प्ट frameworks जैसे LangChain example selectors प्रदान करते हैं जो शब्दार्थ समानता द्वारा प्रदर्शन चुनते हैं।
- डीएसपाई एक training समूह से एक prompt के लिए प्रदर्शनों को चुनना और bootstrap करना स्वचालित करता है।

## संबंधित पैटर्न

- [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/): तर्क चरणों वाले few-shot उदाहरण वह तरीका थे जिससे chain-of-thought पहली बार प्रदर्शित हुआ।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): वह प्रारूप लागू करता है जिसे उदाहरण केवल प्रोत्साहित करते हैं।
- [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/): retrieval तंत्र साझा करता है, लेकिन प्रदर्शनों के बजाय तथ्य retrieve करता है।
- [एम्बेडिंग](../एम्बेडिंग/): गतिशील उदाहरण चयन को शक्ति देते हैं।
- [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/): fine-tuning व्यवहार को weights में पकाता है; few-shot इसे अनुरोध समय पर प्रदान करता है।
- [कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/): तय करता है कि बाक़ी सब के साथ कितने उदाहरण फ़िट होते हैं।
- [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/): judges अक्सर अपने अंकन को स्थिर करने के लिए कुछ graded उदाहरणों का उपयोग करते हैं।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): एक chain में हर चरण अपना छोटा उदाहरण समूह वहन कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Tom B. Brown और अन्य, “Language Models are Few-Shot Learners”, NeurIPS 2020। <https://arxiv.org/abs/2005.14165>
- Jiachang Liu और अन्य, “What Makes Good In-Context Examples for GPT-3?”, 2021। <https://arxiv.org/abs/2101.06804>
- Tony Z. Zhao, Eric Wallace, Shi Feng, Dan Klein, और Sameer Singh, “Calibrate Before Use: Improving Few-Shot Performance of Language Models”, ICML 2021। <https://arxiv.org/abs/2102.09690>
- Yao Lu और अन्य, “Fantastically Ordered Prompts and Where to Find Them: Overcoming Few-Shot Prompt Order Sensitivity”, ACL 2022। <https://arxiv.org/abs/2104.08786>
- Sewon Min और अन्य, “Rethinking the Role of Demonstrations: What Makes In-Context Learning Work?”, EMNLP 2022। <https://arxiv.org/abs/2202.12837>
- Anthropic, “Prompting best practices”, Claude दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia, “Prompt engineering”। <https://en.wikipedia.org/wiki/Prompt_engineering>
- Wikipedia, “Few-shot learning”। <https://en.wikipedia.org/wiki/Few-shot_learning>
