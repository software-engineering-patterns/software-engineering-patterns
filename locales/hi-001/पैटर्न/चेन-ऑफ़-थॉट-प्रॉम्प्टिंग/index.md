---
title: चेन-ऑफ़-थॉट प्रॉम्प्टिंग
slug: चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
category: ai-and-ml
kind: pattern
summary: एक language model से अपना उत्तर देने से पहले मध्यवर्ती तर्क चरणों से गुज़रने को कहें, ताकि बहु-चरण समस्याओं को वह गणना मिले जिसकी उन्हें ज़रूरत है।
aliases:
  - विचार-शृंखला प्रॉम्प्टिंग
  - सीओटी
  - चरण-दर-चरण प्रॉम्प्टिंग
  - स्क्रैचपैड प्रॉम्प्टिंग
  - Chain-of-Thought Prompting
  - CoT
  - Step-by-Step Prompting
  - Scratchpad Prompting
tags:
  - llm
  - prompt-engineering
  - reasoning
related:
  - फ़्यू-शॉट-प्रॉम्प्टिंग
  - react
  - प्रॉम्प्ट-चेनिंग
  - सेक्शनिंग-और-वोटिंग
  - स्ट्रक्चर्ड-आउटपुट
  - llm-ऐज़-ए-जज
  - इवैल्यूएटर-ऑप्टिमाइज़र
---
# चेन-ऑफ़-थॉट प्रॉम्प्टिंग

## सारांश

chain-of-thought (CoT) prompting एक model से अपने अंतिम उत्तर से पहले मध्यवर्ती तर्क लिखने को कहती है, या तो तर्क सहित हल किए उदाहरण दिखाकर या बस इसे चरण दर चरण सोचने का निर्देश देकर। उन समस्याओं पर जिन्हें कई निर्भर चरण चाहिए (अंकगणित, नियम अनुप्रयोग, योजना), यह विश्वसनीय रूप से सटीकता सुधारती है, क्योंकि हर उत्पन्न चरण अगले के लिए context बनता है। फिर आप अंतिम उत्तर parse करते हैं और अलग से तय करते हैं कि तर्क के साथ क्या, अगर कुछ, करना है।

## अन्य नाम

सीओटी (CoT), चरण-दर-चरण प्रॉम्प्टिंग (Step-by-Step Prompting), स्क्रैचपैड प्रॉम्प्टिंग (Scratchpad Prompting)। कई वर्तमान models में यह व्यवहार “extended thinking” या “reasoning” modes के रूप में अंतर्निहित है, जो उसी विचार का एक प्रशिक्षित रूप हैं।

## उद्देश्य

एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) को एक बहु-चरण समस्या को उन चरणों में विघटित करने की जगह दें जिन्हें यह एक समय में एक सही कर सके, इसे tokens के एक अकेले विस्फोट में सीधे एक उत्तर पर कूदने के लिए मजबूर करने के बजाय।

## समस्या

आपकी logistics टीम return पात्रता के बारे में warehouse कर्मचारियों के प्रश्नों का उत्तर देने के लिए एक model का उपयोग करती है। नियम कठिन नहीं हैं, लेकिन कई हैं: वस्तुएँ delivery के 30 दिनों के भीतर लौटाई जा सकती हैं; electronics 15 दिनों के भीतर; खोला गया software कभी नहीं; $500 से अधिक के orders को एक manager की स्वीकृति चाहिए; और 15 नवंबर और 31 दिसंबर के बीच की अवकाश ख़रीदारी 31 जनवरी तक लौटाई जा सकती है।

एक कर्मचारी पूछता है: “ग्राहक ने 3 दिसंबर को headphones ख़रीदे, 6 दिसंबर को deliver हुए। आज 12 जनवरी है। क्या वे उन्हें लौटा सकते हैं?” model उत्तर देता है “नहीं, 15-दिन की electronics खिड़की बीत चुकी है।” वह ग़लत है: यह एक अवकाश ख़रीदारी है, इसलिए 31 जनवरी की समय सीमा लागू होती है।

model के prompt में हर नियम है। इसमें जो कमी है वह उन्हें लागू करने की जगह है। एक-शब्द उत्तर माँगे जाने पर, इसे अपने पहले token के रूप में “हाँ” या “नहीं” उत्पन्न करना होगा, जिसका मतलब है कि सारी नियम जाँच, तारीख़ अंकगणित, और प्राथमिकता निर्णय एक अकेले forward pass के अंदर होने चाहिए। एक transformer प्रति token एक निश्चित मात्रा में गणना करता है; कई निर्भर चरणों वाली समस्याओं के लिए, वह अक्सर पर्याप्त नहीं। लोग भी इस प्रकार का प्रश्न अपने दिमाग़ में हल नहीं करते: वे तारीख़ें लिखते हैं।

## संदर्भ और प्रभावी कारक

- **गणना tokens से बँधी है।** एक model जो अधिक tokens लिखता है अधिक गणना करता है, और हर लिखा चरण बाद के चरणों के लिए context के रूप में उपलब्ध है।
- **कुछ कार्य एकल-चरण हैं।** स्पष्ट मामलों का वर्गीकरण, lookup, और सरल पुनर्लेखन तर्क से थोड़ा लाभ पाते हैं और फिर भी इसकी लागत चुकाते हैं।
- **तर्क tokens और latency खर्च करता है।** प्रति अनुरोध कुछ सौ तर्क tokens पैसे में और पहले उपयोगी output तक के समय में जुड़ते हैं।
- **दृश्यमान तर्क आवश्यक रूप से निष्ठावान नहीं।** Turpin और सहयोगियों (2023) ने दिखाया कि एक model का बताया तर्क उन कारकों को छोड़ सकता है जिन्होंने वास्तव में इसके उत्तर को चलाया।
- **users आमतौर पर उत्तर चाहते हैं, निबंध नहीं।** तर्क text अक्सर ग्राहकों को सीधे दिखाने के लिए अनुपयुक्त है।
- **नीचे के कोड को एक parse योग्य परिणाम चाहिए।** एक उत्तर के बाद मुक्त-रूप तर्क को विश्वसनीय रूप से बाँटना होगा।

## समाधान

model को पहले तर्क और अंत में उत्तर उत्पन्न करने के लिए prompt करें, एक ऐसे आकार में जिसे आपका कोड अलग कर सके। तीन सामान्य रूप हैं:

- **Few-shot CoT**: हल किए उदाहरण शामिल करें जिनके outputs उत्तर से पहले तर्क चरण दिखाते हैं। यह वह रूप है जिसे Wei और सहयोगियों (2022) ने प्रस्तुत किया; यह स्वाभाविक रूप से [फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/) के साथ जुड़ता है।
- **Zero-shot CoT**: “Let's think step by step” जैसा एक निर्देश जोड़ें। Kojima और सहयोगियों (2022) ने दिखाया कि यह सरल वाक्यांश बड़े models के लिए तर्क benchmarks पर प्रदर्शन को पर्याप्त रूप से सुधारता है।
- **संरचित CoT**: model को बताएँ कि कौन से चरण लेने हैं (“पहले लागू नियम सूचीबद्ध करें, फिर समय सीमा गणना करें, फिर आज की तारीख़ से तुलना करें”) और उन्हें कहाँ रखना है, उदाहरण के लिए `<reasoning>` tags के अंदर और उसके बाद एक `<answer>` tag।

अंतर्निहित तर्क modes वाले models के लिए, आप आमतौर पर चरणों के लिए prompt करने के बजाय mode चालू करते हैं और एक budget सेट करते हैं; model का प्रशिक्षित तर्क prompted तर्क से बेहतर होता है। आसपास का डिज़ाइन (तर्क को उत्तर से अलग करें, उत्तर सत्यापित करें, तय करें कि क्या दिखाना है) वही रहता है।

एक उपयोगी विस्तार **self-consistency** है (Wang और सहयोगी, 2023): एक गैर-शून्य temperature पर कई स्वतंत्र chains का नमूना लें और बहुमत उत्तर लें। अलग chains अलग ग़लतियाँ करती हैं, और सही उत्तर वह होता है जिस तक अधिकांश पथ पहुँचते हैं। यह [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/) का एक विशिष्ट मामला है।

प्रतिभागी हैं:

- **निर्देश या उदाहरण** जो चरण-दर-चरण तर्क निकालते हैं।
- **Output अनुबंध**: सीमांकक या एक schema जो तर्क को अंतिम उत्तर से अलग करते हैं।
- **Parser** जो अंतिम उत्तर निकालता और सत्यापित करता है।
- **वैकल्पिक aggregator** जो कई chains का नमूना लेता है और vote करता है।
- **तर्क गंतव्य**: एक log, एक debug view, या कहीं नहीं। तर्क नैदानिक है, एक product सुविधा नहीं, जब तक आप इसे एक के रूप में डिज़ाइन न करें।

## संरचना

```mermaid
flowchart LR
    Q[Question and rules] --> P[Prompt: reason in tags, then answer]
    P --> M1[LLM sample 1]
    P --> M2[LLM sample 2]
    P --> M3[LLM sample 3]
    M1 --> X[Parse answer]
    M2 --> X
    M3 --> X
    X --> V[Majority vote]
    V --> A[Final answer to user]
    X -. reasoning .-> L[(Debug log)]
```

prompt पहले तर्क और अंत में एक tagged उत्तर माँगता है। एक अकेले नमूने के साथ, आप उत्तर parse करते हैं और इसे लौटाते हैं। self-consistency के साथ, जैसा दिखाया गया, आप समानांतर में कई नमूने लेते हैं, हर उत्तर parse करते हैं, और बहुमत लौटाते हैं। तर्क एक log में जाता है, जहाँ यह आपको ग़लत उत्तर debug करने और नियमों को परिष्कृत करने में मदद करता है, user तक नहीं।

## उदाहरण

एक return-पात्रता जाँचक जो संरचित तर्क माँगता है, एक typed उत्तर निकालता है, और वैकल्पिक रूप से कई नमूनों में vote करता है।

```typescript
interface ChatModel {
  complete(args: { system: string; user: string; temperature: number; maxTokens: number }): Promise<string>;
}

type Eligibility = "eligible" | "needs-manager-approval" | "not-eligible";

interface EligibilityAnswer {
  decision: Eligibility;
  deadline: string | null; // ISO date
  reasoning: string;
}

const SYSTEM = `You decide whether an item can be returned, using these rules:
1. Standard items: returnable within 30 days of delivery.
2. Electronics: returnable within 15 days of delivery.
3. Opened software: never returnable.
4. Purchases made between November 15 and December 31: returnable until January 31 of the next year, if that is later than the normal deadline.
5. Orders over $500: eligible returns need manager approval.

Work through the problem inside <reasoning> tags:
- List the facts: category, purchase date, delivery date, today's date, order total, opened or not.
- List which rules apply and which take precedence.
- Compute the deadline and compare it with today's date.
Then give the result inside <answer> tags as: decision=<eligible|needs-manager-approval|not-eligible>; deadline=<YYYY-MM-DD or none>`;

const DECISIONS: readonly Eligibility[] = ["eligible", "needs-manager-approval", "not-eligible"];

function parse(raw: string): EligibilityAnswer {
  const reasoning = raw.match(/<reasoning>([\s\S]*?)<\/reasoning>/)?.[1]?.trim() ?? "";
  const answer = raw.match(/<answer>([\s\S]*?)<\/answer>/)?.[1] ?? "";
  const decision = answer.match(/decision=([a-z-]+)/)?.[1];
  const deadline = answer.match(/deadline=(\d{4}-\d{2}-\d{2}|none)/)?.[1];
  if (!decision || !DECISIONS.includes(decision as Eligibility) || !deadline) {
    throw new Error(`Unparseable answer: ${answer || raw.slice(-200)}`);
  }
  return { decision: decision as Eligibility, deadline: deadline === "none" ? null : deadline, reasoning };
}

export class ReturnEligibility {
  constructor(
    private readonly model: ChatModel,
    private readonly logReasoning: (question: string, reasoning: string) => void,
  ) {}

  async check(question: string, today: string, samples = 1): Promise<EligibilityAnswer> {
    const user = `Today is ${today}.\n${question}`;
    const temperature = samples > 1 ? 0.7 : 0;
    const settled = await Promise.allSettled(
      Array.from({ length: samples }, () =>
        this.model.complete({ system: SYSTEM, user, temperature, maxTokens: 800 }).then(parse),
      ),
    );
    const answers = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    if (answers.length === 0) throw new Error("No parseable answers from the model");

    // Self-consistency: majority vote on decision and deadline together.
    const tally = new Map<string, EligibilityAnswer[]>();
    for (const a of answers) {
      const key = `${a.decision}|${a.deadline}`;
      tally.set(key, [...(tally.get(key) ?? []), a]);
    }
    const winner = [...tally.values()].sort((x, y) => y.length - x.length)[0][0];
    this.logReasoning(question, winner.reasoning);
    return winner;
  }
}

// Usage
declare const model: ChatModel;
const checker = new ReturnEligibility(model, (q, r) => console.debug({ q, reasoning: r }));

const result = await checker.check(
  "Wireless headphones (electronics), unopened, $129. Purchased 2026-12-03, delivered 2026-12-06. Can the customer return them?",
  "2027-01-12",
  3,
);
console.log(result.decision, result.deadline); // eligible 2027-01-31
```

संरचित निर्देश उन चरणों का नाम देता है जो टीम स्वयं लेगी, जो तर्क को अधिक सटीक और audit करने में आसान दोनों बनाता है। उत्तर का एक सख़्त, tagged प्रारूप है इसलिए parsing कभी तर्क text पर निर्भर नहीं करती। caller एक नियतात्मक नमूने और तीन में एक vote के बीच चुनता है, प्रति call स्थल विश्वसनीयता के लिए लागत का व्यापार करते हुए। और user निर्णय और समय सीमा देखता है, कभी कच्चा काम नहीं।

तारीख़ अंकगणित model से पूरी तरह हटाने के लिए एक अच्छा उम्मीदवार है: इसे एक tool दें जो समय सीमा की गणना करे ([टूल उपयोग](../टूल-उपयोग/) देखें) और तर्क को तय करने दें कि कौन सा नियम लागू होता है। chain-of-thought एक model के अंकगणित को सुधारता है; यह इसे एक calculator नहीं बनाता।

## कब उपयोग करें

- कार्य को कई निर्भर चरण चाहिए: कई नियम लागू करना, अंकगणित, तारीख़ों की तुलना, योजना, बहु-hop प्रश्न।
- सटीकता कुछ सौ milliseconds और कुछ सौ tokens से अधिक मायने रखती है।
- आपको ग़लत उत्तर debug करने हैं; तर्क अक्सर ठीक दिखाता है कि model ने कौन सा नियम या तथ्य ग़लत लागू किया।
- आप एक evaluator बना रहे हैं, और निर्णय से पहले एक छोटा तर्क संगति सुधारता है ([LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) देखें)।
- आप एक उच्च-मूल्य निर्णय पर self-consistency voting चाहते हैं।

## कब उपयोग न करें

- कार्य एक एकल-चरण lookup, निष्कर्षण, या स्पष्ट मामलों का वर्गीकरण है। तर्क थोड़े लाभ के साथ लागत जोड़ता है।
- model में एक अंतर्निहित तर्क mode है। चरणों के लिए prompt करने के बजाय उसे चालू करें, और ऐसे चरण निर्धारित करने से बचें जो इसके प्रशिक्षित दृष्टिकोण से टकराते हैं।
- latency महत्वपूर्ण है, जैसे autocomplete या real-time chat में जहाँ पहला token तुरंत आना चाहिए।
- आप तर्क को निर्णय के स्पष्टीकरण के रूप में users को दिखाना चाहते हैं। बताया तर्क अनिष्ठावान हो सकता है; इसके बजाय सत्यापन योग्य तथ्यों से स्पष्टीकरण बनाएँ।
- चरण ज्ञात और निश्चित हैं। उन्हें एक [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) में अलग calls के रूप में या सादे कोड के रूप में encode करें, जिसका आप चरण दर चरण परीक्षण कर सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बहु-चरण समस्याओं पर बड़े सटीकता लाभ | अधिक output tokens: उच्च लागत और latency |
| तर्क traces आपको prompts debug करने और सुधारने में मदद करते हैं | traces उसके प्रति अनिष्ठावान हो सकते हैं जिसने वास्तव में उत्तर चलाया |
| जोड़ना सरल, अक्सर एक अकेला निर्देश | सरल कार्यों पर छोटे लाभ या हानि भी |
| आगे की विश्वसनीयता के लिए voting के साथ जुड़ता है | उत्तर निष्कर्षण को एक सख़्त output अनुबंध चाहिए |
| किसी भी सक्षम model के साथ काम करता है, कोई training आवश्यक नहीं | तर्क text में users को दिखाने के लिए अनुपयुक्त सामग्री हो सकती है |

केंद्रीय तनाव सोचने के समय और लागत के बीच है। अधिक तर्क tokens कठिन समस्याओं पर सटीकता ख़रीदते हैं और आसान वालों पर पैसा बर्बाद करते हैं। जानबूझकर route करें: chain-of-thought, या एक उच्च तर्क budget, उन अनुरोधों पर लागू करें जिन्हें इसकी ज़रूरत है, और आसान अनुरोधों को सीधे उत्तर पर जाने दें। अपने मूल्यांकन समूह पर सटीकता अंतर मापें, क्योंकि benchmark लाभ हमेशा आपके कार्य पर स्थानांतरित नहीं होते।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उत्तर अंत में।** अगर model तर्क से पहले अपना उत्तर लिखता है, तो तर्क पहले से प्रतिबद्ध उत्तर का एक औचित्य बन जाता है।
- **तर्क को उत्तर से संरचनात्मक रूप से अलग करें।** tags उपयोग करें, या `answer` field से पहले रखे एक `reasoning` field के साथ एक [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) schema। क्रम मायने रखता है: model fields को क्रम में उत्पन्न करता है।
- **traces को स्पष्टीकरण के रूप में भरोसा न करें।** Lanham और सहयोगियों (2023) और Turpin और सहयोगियों (2023) ने ऐसे मामले पाए जहाँ models के अंतिम उत्तर उनके बताए तर्क पर निर्भर नहीं थे। traces का उपयोग debugging के लिए करें, अनुपालन साक्ष्य के लिए नहीं।
- **तर्क को default रूप से user की दृष्टि से बाहर रखें।** यह आंतरिक नियमों को उद्धृत कर सकता है, बंद गलियाँ शामिल कर सकता है, या बस भ्रमित कर सकता है।
- **tokens budget करें।** एक अधिकतम सेट करें और कटे outputs संभालें जहाँ उत्तर tag कभी नहीं आता।
- **temperature का ध्यान रखें।** एक अकेली नियतात्मक chain के लिए शून्य उपयोग करें; self-consistency के लिए chains का नमूना लेते समय एक मध्यम temperature उपयोग करें, वरना हर नमूना एक जैसा होगा।
- **कठिन समस्याओं के लिए संरचित search पर विचार करें।** Tree of Thoughts (Yao और सहयोगी, 2023) कई तर्क पथों का अन्वेषण करता है और पीछे लौटता है, बहुत अधिक लागत पर।

## ज्ञात उपयोग

- वेई और सहयोगियों (2022) ने तकनीक प्रस्तुत की और अंकगणित, सामान्य ज्ञान, और प्रतीकात्मक तर्क benchmarks पर बड़े लाभ दिखाए।
- कोजिमा और सहयोगियों के पेपर “लार्ज लैंग्वेज मॉडल्स आर ज़ीरो-शॉट रीज़नर्स” ने “चलो चरण दर चरण सोचें” (Let's think step by step) वाक्यांश को लोकप्रिय बनाया।
- प्रमुख मॉडल विक्रेता तर्क modes (extended thinking, reasoning effort settings) ship करते हैं जो इस व्यवहार को model में प्रशिक्षित करते हैं।
- विक्रेता prompting मार्गदर्शिकाएँ, Anthropic की सहित, जटिल कार्यों पर model को उत्तर देने से पहले सोचने देने की अनुशंसा करती हैं।
- रीऐक्ट chain-of-thought को tool calls के साथ बुनता है, और कई agent frameworks का आधार है।

## संबंधित पैटर्न

- [फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/): तर्क के साथ हल किए उदाहरण chain-of-thought निकालने का मूल तरीका थे।
- [ReAct](../react/): तर्क चरणों को कार्रवाइयों और अवलोकनों के साथ बारी-बारी करता है; अकेला CoT कार्य किए बिना तर्क करता है।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): तर्क को आपके नियंत्रण वाली अलग calls में बाँटती है, एक call के बजाय जो आंतरिक रूप से तर्क करती है।
- [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/): self-consistency नमूना लिए तर्क chains पर voting है।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): अंतिम उत्तर को एक सख़्त आकार देता है जिस पर कोड भरोसा कर सके।
- [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/): judges आमतौर पर अपने निर्णय से पहले संक्षेप में तर्क करते हैं।
- [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/): एक बाहरी आलोचक जोड़ता है, जहाँ CoT model के अपने अकेले pass पर निर्भर है।

## संदर्भ और आगे पढ़ने के लिए

- Jason Wei और अन्य, “Chain-of-Thought Prompting Elicits Reasoning in Large Language Models”, NeurIPS 2022। <https://arxiv.org/abs/2201.11903>
- Takeshi Kojima, Shixiang Shane Gu, Machel Reid, Yutaka Matsuo, और Yusuke Iwasawa, “Large Language Models are Zero-Shot Reasoners”, NeurIPS 2022। <https://arxiv.org/abs/2205.11916>
- Xuezhi Wang और अन्य, “Self-Consistency Improves Chain of Thought Reasoning in Language Models”, ICLR 2023। <https://arxiv.org/abs/2203.11171>
- Maxwell Nye और अन्य, “Show Your Work: Scratchpads for Intermediate Computation with Language Models”, 2021। <https://arxiv.org/abs/2112.00114>
- Shunyu Yao और अन्य, “Tree of Thoughts: Deliberate Problem Solving with Large Language Models”, NeurIPS 2023। <https://arxiv.org/abs/2305.10601>
- Miles Turpin, Julian Michael, Ethan Perez, और Samuel R. Bowman, “Language Models Don't Always Say What They Think: Unfaithful Explanations in Chain-of-Thought Prompting”, NeurIPS 2023। <https://arxiv.org/abs/2305.04388>
- Tamera Lanham और अन्य, “Measuring Faithfulness in Chain-of-Thought Reasoning”, Anthropic, 2023। <https://arxiv.org/abs/2307.13702>
- Anthropic, “Prompting best practices”, Claude दस्तावेज़ीकरण। <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia, “Chain-of-thought prompting”। <https://en.wikipedia.org/wiki/Chain-of-thought_prompting>
