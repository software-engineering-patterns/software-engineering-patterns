---
title: ReAct
slug: react
category: ai-and-ml
kind: pattern
summary: एक language model को एक छोटा तर्क चरण लिखने और एक कार्रवाई करने के बीच बारी-बारी करने के लिए prompt करें, फिर से तर्क करने से पहले हर कार्रवाई का अवलोकन वापस खिलाते हुए।
aliases:
  - रीऐक्ट
  - तर्क करें और कार्य करें
  - विचार-कार्रवाई-अवलोकन लूप
  - ReAct
  - Reason and Act
  - Thought-Action-Observation Loop
tags:
  - llm
  - agents
  - prompting
  - reasoning
related:
  - ऑटोनॉमस-एजेंट
  - टूल-उपयोग
  - चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
  - रिफ़्लेक्शन-एजेंट
  - एजेंटिक-रिट्रीवल
  - स्ट्रक्चर्ड-आउटपुट
---
# ReAct

## सारांश

ReAct (“Reasoning and Acting” का संक्षिप्त रूप) एक prompting पैटर्न है जिसमें एक language model एक बुना हुआ trace उत्पन्न करता है: एक *Thought* जो स्थिति के बारे में तर्क करता है, एक *Action* जो एक tool call करता है, और एक *Observation* जिसे आपका कोड tool के वास्तविक परिणाम से भरता है। चक्र तब तक दोहराता है जब तक model एक अंतिम उत्तर नहीं लिखता। तर्क model को बताता है कि आगे कौन सी कार्रवाई करनी है; अवलोकन तर्क को model की memory के बजाय तथ्यों से जोड़े रखते हैं।

## अन्य नाम

तर्क करें और कार्य करें (Reason and Act), विचार-कार्रवाई-अवलोकन लूप (Thought-Action-Observation loop)। frameworks अक्सर इस तरह बने एक agent को “ReAct agent” कहते हैं।

## उद्देश्य

एक model के बहु-चरण tool use को अधिक सटीक और अधिक निरीक्षण योग्य दोनों बनाएँ, इससे यह बताने की माँग करके कि यह हर कार्रवाई क्यों कर रहा है, और हर बाद के चरण को एक ऐसे अवलोकन में आधारित करके जो इसने नहीं लिखा।

## समस्या

एक ग्राहक एक online store के support सहायक को लिखता है: “Order 1182 अभी भी shipped कहता है। क्या यह शुक्रवार को मेरी यात्रा से पहले पहुँचेगा?” उत्तर देने में तीन lookups लगते हैं जिनके inputs एक-दूसरे पर निर्भर हैं: order record shipment id देता है, shipment id carrier का नवीनतम scan और वादा की गई तारीख़ देता है, और वादा की गई तारीख़ की carrier के अवकाश कैलेंडर से तुलना करनी होती है।

दो भोले दृष्टिकोण शिक्षाप्रद तरीकों से विफल होते हैं। अकेले [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/) के साथ, model धाराप्रवाह और आत्मविश्वास से तर्क करता है, और एक tracking status गढ़ता है, क्योंकि इसके पास कुछ भी देखने का कोई तरीका नहीं। बिना तर्क के खाली tool calls के साथ, model shipment id के बजाय order number के साथ `track_shipment` चलाता है, एक त्रुटि पाता है, और वही call फिर से आज़माता है, क्योंकि इसके output में कुछ भी एक चरण को अगले से नहीं जोड़ता। जब यह सही उत्तर पाता भी है, तो आप logs से नहीं बता सकते कि यह वहाँ ठोस चरणों से पहुँचा या भाग्य से।

## संदर्भ और प्रभावी कारक

- **तथ्य model के बाहर रहते हैं।** order status, inventory, और कीमतें मिनट-दर-मिनट बदलती हैं; model का training data महीनों पुराना है।
- **बाद के चरण पहले के परिणामों पर निर्भर हैं।** आप सभी calls की पहले से योजना नहीं बना सकते।
- **तर्क योजना में मदद करता है।** models बेहतर कार्रवाइयाँ चुनते हैं जब वे पहले लिखते हैं कि वे क्या जानते हैं और उन्हें अभी भी क्या चाहिए।
- **अकेला तर्क भटकता है।** असत्यापित तर्क की एक लंबी शृंखला त्रुटियाँ और गढ़ंत जमा करती है।
- **operators को व्यवहार debug करना होगा।** “क्यों” के बिना tool calls का एक trace निदान करना कठिन है।
- **tokens पैसे खर्च करते हैं।** हर लिखे विचार का भुगतान होता है, और लंबे traces context window भरते हैं।

## समाधान

model को एक निश्चित textual protocol के साथ एक loop में रखें। system prompt tools और प्रारूप का वर्णन करता है, और आमतौर पर एक या दो हल किए उदाहरण शामिल करता है ([फ़्यू-शॉट प्रॉम्प्टिंग](../फ़्यू-शॉट-प्रॉम्प्टिंग/)):

```text
Thought: what I know, what I need next, and why
Action: tool_name[input]
Observation: (filled in by the runtime)
... repeat ...
Thought: I have enough to answer
Final Answer: the answer for the user
```

आपका runtime model को `Observation:` पर एक *stop sequence* के साथ call करता है ताकि model tool का output गढ़ न सके। यह `Action` पंक्ति parse करता है, tool चलाता है, वास्तविक `Observation` जोड़ता है, और model को फिर से call करता है। जब model `Final Answer` उत्सर्जित करता है, loop समाप्त होता है।

प्रतिभागी हैं:

- **Model**: विचार लिखता है, कार्रवाइयाँ चुनता है, और अंतिम उत्तर लिखता है।
- **Prompt और protocol**: tool विवरण, trace प्रारूप, और उदाहरण।
- **Parser**: model के text को एक tool नाम और input में बदलता है, और विकृत पंक्तियों को अस्वीकार करता है।
- **Tools**: वे functions जो अवलोकन उत्पन्न करते हैं।
- **Runtime**: loop चलाता है, चरण सीमा लागू करता है, और trace दर्ज करता है।

Yao और सहयोगियों ने 2022 में ReAct प्रस्तुत किया और दिखाया कि दो प्रकार के output को बुनना चीज़ें देखने की ज़रूरत वाले प्रश्न-उत्तर और तथ्य-सत्यापन कार्यों पर, और संवादात्मक text-game और web-shopping परिवेशों पर केवल-तर्क और केवल-कार्य baselines को हराता है। मुख्य अवलोकन यह था कि दोनों हिस्से एक-दूसरे की कमज़ोरियाँ ठीक करते हैं: कार्रवाइयाँ तर्क को तथ्य प्रदान करती हैं, और तर्क कार्रवाइयों को दिशा प्रदान करता है।

आज अधिकांश model APIs में देशी tool calling है ([टूल उपयोग](../टूल-उपयोग/) देखें), इसलिए आपको शायद ही कभी `Action:` पंक्तियाँ हाथ से parse करने की ज़रूरत होती है। ReAct विचार अक्षुण्ण बचता है: आप model से हर tool call से पहले या उसके साथ अपना अगला चरण समझाने को कहते हैं, या आप एक ऐसा model उपयोग करते हैं जो tool calls के बीच दृश्यमान तर्क उत्पन्न करता है, और आप हर एक के बाद वास्तविक परिणाम वापस खिलाते हैं। नीचे का text protocol अभी भी उपयोगी है जब एक model में tool calling नहीं, और यह यांत्रिकी देखना आसान बनाता है।

## संरचना

```mermaid
sequenceDiagram
    participant R as Runtime
    participant M as Model
    participant T as Tool
    R->>M: prompt + trace so far (stop at "Observation:")
    M-->>R: Thought + Action
    R->>R: parse action
    R->>T: call tool with input
    T-->>R: result
    R->>R: append "Observation: result" to trace
    R->>M: prompt + longer trace
    M-->>R: Thought + Final Answer
```

हर round trip trace में एक Thought, एक Action, और एक Observation जोड़ता है। model केवल विचार और कार्रवाइयाँ लिखता है; runtime केवल अवलोकन लिखता है। वह अलगाव ही तर्क को ईमानदार रखता है।

## उदाहरण

support मामले के लिए एक text-protocol ReAct loop। `complete` function stop sequences स्वीकार करने वाले किसी भी text-completion API के लिए खड़ा है।

```typescript
interface CompletionModel {
  complete(prompt: string, options: { stop: string[]; maxTokens: number }): Promise<string>;
}

interface ReactTool {
  name: string;
  description: string;
  run(input: string): Promise<string>;
}

type ReactResult =
  | { ok: true; answer: string; trace: string }
  | { ok: false; reason: string; trace: string };

const ACTION = /^Action:\s*([a-z_]+)\[(.*)\]\s*$/m;
const FINAL = /^Final Answer:\s*([\s\S]+)$/m;

export async function runReact(
  model: CompletionModel,
  tools: ReactTool[],
  question: string,
  maxSteps = 8,
): Promise<ReactResult> {
  const toolList = tools.map((t) => `- ${t.name}[input]: ${t.description}`).join("\n");
  const header = [
    "Answer the customer's question using the tools below. Use this exact format:",
    "Thought: your reasoning about what to do next",
    "Action: tool_name[input]",
    "Observation: the tool result (provided to you)",
    "Repeat Thought/Action/Observation as needed, then finish with:",
    "Thought: I can answer now",
    "Final Answer: the reply to the customer",
    "Never write an Observation yourself. If a tool returns an error, reason about why.",
    "",
    "Tools:",
    toolList,
    "",
    `Question: ${question}`,
  ].join("\n");

  let trace = "";
  for (let step = 0; step < maxSteps; step++) {
    const output = await model.complete(`${header}\n${trace}Thought:`, {
      stop: ["\nObservation:"],
      maxTokens: 400,
    });
    trace += `Thought:${output}\n`;

    const final = FINAL.exec(output);
    if (final) return { ok: true, answer: final[1].trim(), trace };

    const action = ACTION.exec(output);
    if (!action) {
      trace += "Observation: Invalid format. Write exactly one Action line or a Final Answer.\n";
      continue;
    }
    const [, name, input] = action;
    const tool = tools.find((t) => t.name === name);
    const observation = tool
      ? await tool.run(input.trim()).catch((e: unknown) => `Error: ${e instanceof Error ? e.message : String(e)}`)
      : `Error: unknown tool "${name}". Available: ${tools.map((t) => t.name).join(", ")}`;
    trace += `Observation: ${observation.slice(0, 2_000)}\n`;
  }
  return { ok: false, reason: `no answer after ${maxSteps} steps`, trace };
}
```

tools वास्तविक सर्विसों को लपेटते हैं और छोटी, पठनीय strings लौटाते हैं, क्योंकि अवलोकन एक model द्वारा पढ़े जाते हैं, एक JSON parser द्वारा नहीं:

```typescript
declare const model: CompletionModel;
declare const orders: { get(id: string): Promise<{ status: string; shipmentId: string | null } | null> };
declare const carrier: {
  track(shipmentId: string): Promise<{ lastScan: string; location: string; promisedDate: string }>;
  isServiceDay(isoDate: string): Promise<boolean>;
};

const tools: ReactTool[] = [
  {
    name: "get_order",
    description: "Look up an order by order number. Returns status and shipment id.",
    async run(orderId) {
      const order = await orders.get(orderId);
      return order ? `status=${order.status}, shipment_id=${order.shipmentId ?? "none"}` : "Error: no such order";
    },
  },
  {
    name: "track_shipment",
    description: "Track a shipment by shipment id (not order number). Returns last scan and promised date.",
    async run(shipmentId) {
      const t = await carrier.track(shipmentId);
      return `last_scan=${t.lastScan} at ${t.location}, promised_date=${t.promisedDate}`;
    },
  },
  {
    name: "is_service_day",
    description: "Check whether the carrier delivers on a date (YYYY-MM-DD).",
    run: async (date) => ((await carrier.isServiceDay(date)) ? "yes" : "no, carrier holiday"),
  },
];

const result = await runReact(model, tools, "Order 1182 still says shipped. Will it arrive before Friday 2026-12-18?");
if (result.ok) console.log(result.answer);
else console.error(result.reason, result.trace);
```

एक सामान्य trace ऐसे पढ़ता है: एक Thought कि इसे पहले shipment id चाहिए, `get_order[1182]`, `shipment_id=SHP-77310` के साथ एक Observation, एक Thought कि अब यह इसे track कर सकता है, `track_shipment[SHP-77310]`, 2026-12-17 की वादा की गई तारीख़ के साथ एक Observation, यह पुष्टि करने के लिए एक Thought कि 17 तारीख़ एक सेवा दिवस है, एक और call, और एक Final Answer। जब कुछ ग़लत होता है, Thought पंक्तियाँ आपको ठीक बताती हैं कि model की समझ वास्तविकता से कहाँ अलग हुई।

## कब उपयोग करें

- एक प्रश्न का उत्तर देने में कई निर्भर lookups लगते हैं, जैसे एक knowledge base पर बहु-hop प्रश्न या API calls की एक शृंखला।
- आप debugging, मूल्यांकन, या audit के लिए एक निरीक्षण योग्य record चाहते हैं कि हर tool call क्यों की गई।
- model बिना स्पष्टीकरण के tools call करते समय उनका दुरुपयोग करता है, उदाहरण के लिए ग़लत पहचानकर्ता पास करना।
- आप एक ऐसे model या API के साथ काम कर रहे हैं जिसमें देशी tool calling नहीं और आपको एक सरल, पोर्टेबल protocol चाहिए।
- आप एक [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) बना रहे हैं और इसके आंतरिक loop के लिए एक अच्छी तरह अध्ययन किया default चाहते हैं।

## कब उपयोग न करें

- एक अकेली tool call या एक अकेला retrieval प्रश्न का उत्तर देता है। अतिरिक्त विचार केवल latency और tokens जोड़ते हैं।
- calls का क्रम निश्चित है। क्रम को कोड में लिखें ([प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/)) और model का उपयोग केवल वहाँ करें जहाँ निर्णय की ज़रूरत है।
- कोई बाहरी तथ्य नहीं चाहिए और कार्य शुद्ध तर्क है। [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/) पर्याप्त है।
- आपको हर चरण पर एक सख़्त, machine-सत्यापित output चाहिए। schemas के साथ देशी tool calling ([स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/)) मुक्त text parse करने से अधिक मज़बूत है।
- latency महत्वपूर्ण है, जैसे autocomplete या voice turn-taking में, और हर अतिरिक्त model round trip चोट पहुँचाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तर्क को वास्तविक अवलोकनों में आधारित करता है, गढ़े तथ्यों को घटाते हुए | एक सीधे उत्तर से अधिक model calls और अधिक tokens |
| विचार हर कार्रवाई को समझाने योग्य और debug योग्य बनाते हैं | लिखे विचार एक विश्वसनीय कहानी हैं, model ने कैसे तय किया इसका गारंटीकृत विवरण नहीं |
| tool त्रुटियों के बारे में तर्क करके उनसे पुनर्प्राप्त होता है | text parsing भंगुर है; विकृत कार्रवाइयों को संभालना पड़ता है |
| सरल, पोर्टेबल, और model-अज्ञेयवादी | trace हर चरण बढ़ता है और context window में भीड़ कर सकता है |
| अच्छी तरह अध्ययन किया गया, प्रकाशित baselines के साथ | model loop कर सकता है, उसी input के साथ वही कार्रवाई दोहराते हुए |

केंद्रीय तनाव सोचने और करने के बीच है। प्रति चरण अधिक तर्क बेहतर-चुनी कार्रवाइयाँ और अधिक पठनीय traces उत्पन्न करता है, लेकिन tokens और latency खर्च करता है; कम तर्क सस्ता है लेकिन model को आवेग पर कार्य कराता है। विचारों को छोटा और उद्देश्यपूर्ण रखें (क्या ज्ञात है, क्या चाहिए, कौन सा tool), और अवलोकनों को भारी काम करने दें। अगर आप पाते हैं कि model कार्य किए बिना लंबा तर्क कर रहा है, तो tools शायद बहुत कमज़ोर या ख़राब रूप से वर्णित हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा `Observation:` पर रुकें।** stop sequence के बिना, models ख़ुशी से अपने अवलोकन लिखते हैं, जो पूरे पैटर्न को विफल करता है।
- **अवलोकनों को छोटा और पठनीय बनाएँ।** लंबे परिणाम काटें और सूचियों का सारांश दें। एक अवलोकन के रूप में एक 40 KB JSON blob context बर्बाद करता है और model को भ्रमित करता है।
- **त्रुटियों को संकेतों के साथ अवलोकनों में बदलें।** “Error: track_shipment को SHP-12345 जैसा एक shipment id चाहिए, एक order number नहीं” model को एक चरण में सिखाता है।
- **loops पहचानें।** अगर वही कार्रवाई और input दोहराते हैं, तो एक अवलोकन डालें जो ऐसा कहता है, या रुकें।
- **नए कोड में देशी tool calling पसंद करें।** ReAct अनुशासन (तर्क, कार्य, अवलोकन) रखें लेकिन API को syntax संभालने दें। model से tool calls से पहले एक text खंड में अपना तर्क बताने को कहें।
- **विचारों को ज़मीनी सत्य न मानें।** chain-of-thought निष्ठा पर अनुसंधान दिखाता है कि लिखा तर्क उससे भिन्न हो सकता है जो वास्तव में output को चलाता है। विचारों का उपयोग debugging और संचालन के लिए करें, और agent का न्याय परिणामों पर करें।
- **उत्तरों के साथ traces का भी मूल्यांकन करें।** प्रति कार्य चरण, अमान्य कार्रवाइयाँ, और दोहराई calls गिनें। एक prompt बदलाव के बाद बढ़ती चरण गिनती एक शुरुआती चेतावनी है।

## ज्ञात उपयोग

- मूल पेपर ने ReAct का मूल्यांकन HotpotQA और FEVER (एक Wikipedia search tool के साथ), ALFWorld, और WebShop पर किया।
- लैंगचेन और LangGraph ReAct-शैली agent constructors प्रदान करते हैं, और LlamaIndex एक `ReActAgent` ship करता है।
- अधिकांश कोडिंग और अनुसंधान agents पार्स किए text के बजाय देशी tool calls का उपयोग करके वही तर्क, कार्य, अवलोकन चक्र अपनाते हैं।

## संबंधित पैटर्न

- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): एक model-चालित loop का व्यापक पैटर्न; ReAct हर turn को संरचित करने का सबसे सामान्य तरीका है।
- [टूल उपयोग](../टूल-उपयोग/): ReAct का कार्रवाई हिस्सा; देशी tool calling text protocol को प्रतिस्थापित करती है।
- [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/): अपने आप में तर्क हिस्सा, कार्रवाइयों या अवलोकनों के बिना।
- [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/): एक पूर्ण प्रयास के बाद एक आलोचना जोड़ता है, जहाँ ReAct हर चरण से पहले तर्क करता है।
- [एजेंटिक रिट्रीवल](../एजेंटिक-रिट्रीवल/): search पर लागू ReAct, जहाँ कार्रवाइयाँ queries हैं।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): मुक्त-text कार्रवाई पंक्तियाँ parse करने का एक मज़बूत विकल्प।

## संदर्भ और आगे पढ़ने के लिए

- Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, और Yuan Cao, “ReAct: Synergizing Reasoning and Acting in Language Models”, ICLR 2023। <https://arxiv.org/abs/2210.03629>
- Jason Wei और सहयोगी, “Chain-of-Thought Prompting Elicits Reasoning in Large Language Models”, NeurIPS 2022। <https://arxiv.org/abs/2201.11903>
- Ofir Press और सहयोगी, “Measuring and Narrowing the Compositionality Gap in Language Models”, Findings of EMNLP 2023। संबंधित Self-Ask prompt प्रस्तुत करता है। <https://arxiv.org/abs/2210.03350>
- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic, 2024। <https://www.anthropic.com/research/building-effective-agents>
- Noah Shinn और सहयोगी, “Reflexion: Language Agents with Verbal Reinforcement Learning”, NeurIPS 2023। एक reflection चरण के साथ ReAct पर निर्मित। <https://arxiv.org/abs/2303.11366>
- Lilian Weng, “LLM Powered Autonomous Agents”, 2023। <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Wikipedia, “Prompt engineering”। <https://en.wikipedia.org/wiki/Prompt_engineering>
