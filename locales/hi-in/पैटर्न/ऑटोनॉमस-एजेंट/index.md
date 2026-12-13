---
title: ऑटोनॉमस एजेंट
slug: ऑटोनॉमस-एजेंट
category: ai-and-ml
kind: pattern
summary: एक language model को एक loop में अपना अगला चरण स्वयं तय करने दें, tools call करते हुए और उनके परिणाम पढ़ते हुए, जब तक यह लक्ष्य पूरा न आँके या एक budget समाप्त न हो।
aliases:
  - स्वायत्त एजेंट
  - एआई एजेंट
  - एलएलएम एजेंट
  - एजेंट लूप
  - Autonomous Agent
  - AI Agent
  - LLM Agent
  - Agent Loop
tags:
  - llm
  - agents
  - tool-use
  - planning
related:
  - react
  - टूल-उपयोग
  - ऑगमेंटेड-llm
  - ऑर्केस्ट्रेटर-वर्कर
  - प्रॉम्प्ट-चेनिंग
  - ह्यूमन-इन-द-लूप
  - गार्डरेल
  - एजेंट-मेमोरी
---
# ऑटोनॉमस एजेंट

## सारांश

एक autonomous agent एक loop में चलता [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) है: यह एक लक्ष्य और अब तक हुई हर चीज़ देखता है, एक कार्रवाई चुनता है (आमतौर पर एक tool call), परिणाम देखता है, और तब तक दोहराता है जब तक यह तय न करे कि काम हो गया। आपका कोड tools, budget, और रुकने के नियम प्रदान करता है; model नियंत्रण प्रवाह प्रदान करता है। इसे तब उपयोग करें जब आप चरणों का क्रम पहले से नहीं लिख सकते, और केवल तभी।

## अन्य नाम

एआई एजेंट (AI agent), एलएलएम एजेंट (LLM agent), एजेंट लूप (agent loop)। Anthropic का “Building effective agents” वह रेखा खींचता है जिस पर यह पृष्ठ निर्भर है: एक *workflow* में, आपका कोड LLM calls के ज़रिए पथ तय करता है; एक *agent* में, model तय करता है।

## उद्देश्य

खुले-अंत वाले, बहु-चरण कार्यों को एक ऐसे model को सौंपें जो अपना पथ चुन सके, जबकि आपका कोड इस पर कठोर सीमाएँ रखता है कि यह क्या छू सकता है, यह कितनी देर चल सकता है, और कब एक मनुष्य को हस्तक्षेप करना होगा।

## समस्या

मान लीजिए आप एक warehouse management system चलाते हैं और रात की stock गिनती मुट्ठी भर SKUs (stock keeping units) के लिए ledger से असहमत है। एक operations विश्लेषक हर एक की हाथ से जाँच करता है। SKU `WID-4410` के लिए कारण एक return था जो प्राप्त हुआ लेकिन कभी restock नहीं हुआ। `BOLT-220` के लिए यह एक purchase order पर boxes और pieces के बीच माप-की-इकाई की गड़बड़ी थी। `CAB-9` के लिए यह दो warehouses के बीच एक स्थानांतरण था जो ship हुआ लेकिन कभी पहुँचा नहीं। हर जाँच ने एक अलग क्रम में queries के एक अलग समूह का उपयोग किया, और विश्लेषक केवल पिछला उत्तर देखने के बाद जानता था कि आगे क्या देखना है।

आप इसे एक निश्चित pipeline के रूप में encode करने की कोशिश कर सकते हैं: receipts query करें, फिर स्थानांतरण, फिर समायोजन, फिर सारांश। यह उन मामलों को संभालता है जिनकी आपने अपेक्षा की और बाक़ी पर विफल होता है, और हर नया विफलता मोड एक और शाखा का मतलब है। आप एक model को एक साथ सारा data भी दे सकते हैं, लेकिन प्रासंगिक records छह सिस्टमों और लाखों पंक्तियों में फैले हैं। कोई भी दृष्टिकोण वह नहीं पकड़ता जो विश्लेषक वास्तव में करता है: एक परिकल्पना बनाएँ, कुछ देखें, संशोधित करें, कुछ और देखें, और तब रुकें जब कहानी जुड़ जाए।

## संदर्भ और प्रभावी कारक

- **पथ पहले से अज्ञात है।** चरणों की संख्या और क्रम इस पर निर्भर है कि हर चरण क्या प्रकट करता है।
- **models अगला चरण चुनने में अच्छे और विश्वसनीय होने में ख़राब हैं।** एक model एक गड़बड़ स्थिति से एक समझदार query चुन सकता है, लेकिन यह परिणामों को ग़लत भी पढ़ता है, ख़ुद को दोहराता है, और कभी-कभी तथ्य गढ़ता है ([hallucination](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)))।
- **त्रुटियाँ चक्रवृद्धि होती हैं।** एक सही चरण की 95 प्रतिशत संभावना लगातार दस सही चरणों की लगभग 60 प्रतिशत संभावना बन जाती है।
- **हर चरण पैसा और समय खर्च करता है।** लंबे loops tokens और वास्तविक समय जलाते हैं, और एक असीमित loop उन्हें हमेशा जला सकता है।
- **कार्रवाइयों के side effects हो सकते हैं।** एक ledger पढ़ना हानिरहित है; एक समायोजन post करना नहीं।
- **आपको समझाना होगा कि क्या हुआ।** auditors और on-call engineers पूछेंगे कि agent ने जो किया वह क्यों किया।

## समाधान

model को एक लक्ष्य, tools का एक समूह, और एक transcript दें, फिर एक loop चलाएँ जिसका स्वामी आपका कोड है:

1. system prompt, tool परिभाषाएँ, और transcript model को भेजें।
2. अगर model tool calls माँगता है, तो हर एक को नीति के विरुद्ध जाँचें, अनुमत वालों को निष्पादित करें, परिणामों को transcript में जोड़ें, और फिर से घूमें।
3. अगर model एक tool call के बिना उत्तर देता है, तो उसे अपना दावा मानें कि कार्य पूरा है, उत्तर सत्यापित करें, और रुकें।
4. जब एक budget (चरण, tokens, समय, या पैसा) समाप्त हो तब भी रुकें, और रिपोर्ट करें कि कार्य अधूरा है।

प्रतिभागी हैं:

- **Model**: लक्ष्य और transcript से अगली कार्रवाई चुनता है। यह कभी सीधे बाहरी दुनिया को नहीं छूता।
- **Tools**: typed functions जिन्हें model माँग सकता है, हर एक नाम, विवरण, और input schema के साथ ([टूल उपयोग](../टूल-उपयोग/) देखें)।
- **Agent runtime (harness)**: loop। यह model को call करता है, tools भेजता है, budgets लागू करता है, transcript दर्ज करता है, और तय करता है कि कब रुकना है।
- **नीति**: नियम जो हर माँगी कार्रवाई को अनुमति, अस्वीकार, या escalate करते हैं। side-effect वाली कार्रवाइयों को अक्सर [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/) स्वीकृति चाहिए।
- **परिवेश**: tools के पीछे के वास्तविक सिस्टम, जिनकी प्रतिक्रियाएँ agent का एकमात्र ज़मीनी सत्य हैं।
- **Memory**: transcript, साथ ही runs के बीच बनाए रखा कुछ भी ([एजेंट मेमोरी](../एजेंट-मेमोरी/) देखें)।

यह perceive, decide, act का शास्त्रीय [intelligent agent](https://en.wikipedia.org/wiki/Intelligent_agent) loop है, निर्णय function के रूप में एक LLM के साथ। पुराने agent architectures से अंतर यह है कि नीति एक हाथ से बने योजनाकार के बजाय प्राकृतिक भाषा द्वारा संचालित एक सामान्य-उद्देश्य model है।

## संरचना

```mermaid
flowchart TD
    Goal[Goal and system prompt] --> Model
    Model -->|tool calls| Policy{Policy check}
    Policy -->|allowed| Tools[Execute tools]
    Policy -->|needs approval| Human[Human approval]
    Human -->|approved| Tools
    Human -->|denied| Transcript
    Policy -->|denied| Transcript
    Tools --> Transcript[Append results to transcript]
    Transcript --> Budget{Budget left?}
    Budget -->|yes| Model
    Budget -->|no| Stop[Stop: report unfinished]
    Model -->|final answer| Done[Validate and return]
```

runtime transcript model को भेजता है। model या तो कार्रवाइयाँ माँगता है या ख़ुद को समाप्त घोषित करता है। माँगी कार्रवाइयाँ एक नीति gate से गुज़रती हैं: कुछ तुरंत चलती हैं, कुछ एक व्यक्ति की प्रतीक्षा करती हैं, और कुछ अस्वीकृत होती हैं, अस्वीकृति transcript में वापस लिखी जाती है ताकि model अनुकूलित हो सके। हर पुनरावृत्ति model को फिर से call करने से पहले budget जाँचती है। केवल निकास एक अंतिम उत्तर या एक समाप्त budget हैं, इसलिए loop हमेशा समाप्त होता है।

## उदाहरण

उदाहरण एक inventory विसंगति की जाँच करता है। केवल-पढ़ने वाले tools स्वतंत्र रूप से चलते हैं; एक लिखने वाले tool को स्वीकृति चाहिए। model client एक छोटा विक्रेता-तटस्थ interface है; tool calling वाला कोई भी प्रदाता SDK इसके पीछे फ़िट होता है।

```typescript
type JsonSchema = Record<string, unknown>;

type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; toolUseId: string; content: string; isError?: boolean };

interface Message { role: "user" | "assistant"; content: Block[] }

interface ModelResponse {
  content: Block[];
  stopReason: "end_turn" | "tool_use" | "max_tokens";
  usage: { inputTokens: number; outputTokens: number };
}

interface ChatModel {
  complete(request: {
    system: string;
    messages: Message[];
    tools: { name: string; description: string; inputSchema: JsonSchema }[];
    maxTokens: number;
  }): Promise<ModelResponse>;
}

interface Tool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  sideEffects: "none" | "write";
  run(input: Record<string, unknown>): Promise<unknown>;
}

interface Budget { maxSteps: number; maxTokens: number; deadline: number }

type AgentOutcome =
  | { status: "done"; answer: string; steps: number }
  | { status: "unfinished"; reason: string; steps: number; transcript: Message[] };

export class Agent {
  constructor(
    private readonly model: ChatModel,
    private readonly tools: Tool[],
    private readonly approve: (tool: Tool, input: Record<string, unknown>) => Promise<boolean>,
    private readonly system: string,
  ) {}

  async run(goal: string, budget: Budget): Promise<AgentOutcome> {
    const messages: Message[] = [{ role: "user", content: [{ type: "text", text: goal }] }];
    let tokens = 0;

    for (let step = 1; step <= budget.maxSteps; step++) {
      if (Date.now() > budget.deadline) return this.unfinished("deadline passed", step - 1, messages);
      if (tokens > budget.maxTokens) return this.unfinished("token budget spent", step - 1, messages);

      const response = await this.model.complete({
        system: this.system,
        messages,
        tools: this.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
        maxTokens: 2_000,
      });
      tokens += response.usage.inputTokens + response.usage.outputTokens;
      messages.push({ role: "assistant", content: response.content });

      const calls = response.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
      if (calls.length === 0) {
        const answer = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
        return { status: "done", answer, steps: step };
      }

      const results: Block[] = [];
      for (const call of calls) results.push(await this.dispatch(call));
      messages.push({ role: "user", content: results });
    }
    return this.unfinished("step budget spent", budget.maxSteps, messages);
  }

  private async dispatch(call: { id: string; name: string; input: Record<string, unknown> }): Promise<Block> {
    const tool = this.tools.find((t) => t.name === call.name);
    const result = (content: string, isError = false): Block =>
      ({ type: "tool_result", toolUseId: call.id, content, isError });

    if (!tool) return result(`Unknown tool "${call.name}".`, true);
    if (tool.sideEffects === "write" && !(await this.approve(tool, call.input))) {
      return result("A human reviewer declined this action. Propose an alternative or finish.", true);
    }
    try {
      return result(JSON.stringify(await tool.run(call.input)));
    } catch (error) {
      // Errors go back to the model as observations, not up the stack.
      return result(`Tool failed: ${error instanceof Error ? error.message : String(error)}`, true);
    }
  }

  private unfinished(reason: string, steps: number, transcript: Message[]): AgentOutcome {
    return { status: "unfinished", reason, steps, transcript };
  }
}
```

warehouse मामले के लिए इसे जोड़ना:

```typescript
declare const model: ChatModel;
declare const ledger: {
  movements(sku: string, sinceIso: string): Promise<unknown[]>;
  postAdjustment(sku: string, quantity: number, reason: string): Promise<{ adjustmentId: string }>;
};
declare const receiving: { returnsAwaitingRestock(sku: string): Promise<unknown[]> };
declare const transfers: { inTransit(sku: string): Promise<unknown[]> };
declare function askOperationsLead(summary: string): Promise<boolean>;

const skuInput = { type: "object", properties: { sku: { type: "string" } }, required: ["sku"] };

const tools: Tool[] = [
  {
    name: "ledger_movements",
    description: "List ledger movements for a SKU in the last 30 days, newest first.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => ledger.movements(String(sku), new Date(Date.now() - 30 * 86_400_000).toISOString()),
  },
  {
    name: "returns_awaiting_restock",
    description: "List customer returns received at the dock but not yet put back on shelves.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => receiving.returnsAwaitingRestock(String(sku)),
  },
  {
    name: "transfers_in_transit",
    description: "List inter-warehouse transfers for a SKU that shipped but have not been received.",
    inputSchema: skuInput,
    sideEffects: "none",
    run: ({ sku }) => transfers.inTransit(String(sku)),
  },
  {
    name: "post_adjustment",
    description: "Post a stock adjustment to the ledger. Requires human approval. Use only when the cause is proven.",
    inputSchema: {
      type: "object",
      properties: { sku: { type: "string" }, quantity: { type: "integer" }, reason: { type: "string" } },
      required: ["sku", "quantity", "reason"],
    },
    sideEffects: "write",
    run: ({ sku, quantity, reason }) => ledger.postAdjustment(String(sku), Number(quantity), String(reason)),
  },
];

const agent = new Agent(
  model,
  tools,
  (tool, input) => askOperationsLead(`${tool.name} ${JSON.stringify(input)}`),
  "You investigate inventory discrepancies. Gather evidence with the tools before concluding. " +
    "Finish with: cause, evidence (record ids), and recommended fix. Say 'unknown' rather than guess.",
);

const outcome = await agent.run(
  "Physical count for WID-4410 at warehouse DAL-1 is 118; the ledger says 124. Find out why.",
  { maxSteps: 12, maxTokens: 150_000, deadline: Date.now() + 5 * 60_000 },
);
console.log(outcome.status === "done" ? outcome.answer : `Escalating: ${outcome.reason}`);
```

तीन विकल्प अधिकांश सुरक्षा वहन करते हैं। tool त्रुटियाँ अवलोकन बनती हैं, इसलिए model run को crash करने के बजाय पुनर्प्राप्त कर सकता है। लिखने वाला tool एक व्यक्ति द्वारा gated है, इसलिए एक ग़लत निष्कर्ष एक भ्रष्ट ledger के बजाय एक अस्वीकृत अनुरोध की लागत रखता है। और हर निकास पथ स्पष्ट है: एक budget overrun एक मनुष्य के उठाने के लिए transcript लौटाता है।

## कब उपयोग करें

- कार्य खुले-अंत वाला है और चरणों की संख्या या क्रम मध्यवर्ती परिणामों पर निर्भर है, जैसे debugging, जाँच, अनुसंधान, या बहु-file कोड बदलावों में।
- एक व्यक्ति वर्तमान में बार-बार कुछ देखकर और तय करके कि आगे क्या देखना है, कार्य करता है।
- आप agent को एक परिवेश दे सकते हैं जो हर कार्रवाई के बाद ज़मीनी सत्य रिपोर्ट करता है: परीक्षण परिणाम, query परिणाम, compiler त्रुटियाँ।
- ग़लतियाँ पहचानने और उलटने में सस्ती हैं, या जोखिम भरी कार्रवाइयों को स्वीकृति के पीछे gated किया जा सकता है।
- एक पूर्ण कार्य का मूल्य एक अकेली model call से कई गुना अधिक लागत और latency को उचित ठहराता है।

## कब उपयोग न करें

- चरण पहले से ज्ञात हैं। [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/) या निश्चित बिंदुओं पर LLM calls के साथ साधारण कोड उपयोग करें; यह सस्ता, तेज़, और परीक्षण करने में आसान है।
- कार्य ज्ञात उप-कार्यों में विघटित होता है जो समानांतर में चल सकते हैं। [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) या [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/) आपको कम अप्रत्याशितता के साथ समानांतरता देता है।
- retrieved context के साथ एक अच्छी तरह prompted call इसे हल करती है। एक [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/) से शुरू करें।
- कार्रवाइयाँ अपरिवर्तनीय और उच्च-दाँव हैं, और आप उनके सामने एक मानव gate नहीं रख सकते।
- आपको सख़्त latency सीमाएँ या एक पूर्वानुमेय प्रति-अनुरोध लागत चाहिए।
- आपके पास सफलता का मूल्यांकन करने का कोई तरीका नहीं। एक agent जिसे आप माप नहीं सकते एक agent है जिसे आप सुधार नहीं सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उन कार्यों को संभालता है जिनका पथ पहले से नहीं लिखा जा सकता | व्यवहार अनियतात्मक है और कोड से परीक्षण करना कठिन है |
| एक सामान्य loop कई विशेष-मामले pipelines को प्रतिस्थापित करता है | लागत और latency व्यापक रूप से भिन्न होती हैं और कार्य कठिनाई के साथ बढ़ती हैं |
| त्रुटियों को पढ़कर और कुछ और आज़माकर उनसे पुनर्प्राप्त होता है | लंबे runs पर त्रुटियाँ चक्रवृद्धि होती हैं; agent भटक या loop कर सकता है |
| models के सुधरने के साथ सुधरता है, अक्सर बिना कोड बदलाव के | बड़ा हमला सतह: tool परिणामों के ज़रिए [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) कार्रवाइयों को मोड़ सकता है |
| transcript तर्क और कार्रवाइयों का एक स्वाभाविक audit trail है | लंबी transcripts context window पर दबाव डालती हैं और प्रबंधन चाहती हैं |

केंद्रीय तनाव स्वायत्तता बनाम नियंत्रण है। आप model को जो हर निर्णय सौंपते हैं वह कोड हटाता है जो आपको अन्यथा लिखना पड़ता, और एक जगह भी हटाता है जहाँ आप व्यवहार की गारंटी दे सकते थे। इसे वहाँ स्वायत्तता देकर हल करें जहाँ परिवेश तेज़, भरोसेमंद प्रतिक्रिया देता है और ग़लतियाँ उलटने योग्य हैं, और बाक़ी हर जगह नियंत्रण (निश्चित चरण, स्वीकृति gates, संकीर्ण tools) रखकर। अच्छी तरह काम करने वाले अधिकांश production सिस्टम ज़्यादातर workflow हैं जिनमें उस एक जगह एक agent loop है जिसे वास्तव में इसकी ज़रूरत है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सब कुछ budget करें।** चरण, tokens, वास्तविक समय, और पैसा। एक भागा हुआ agent एक अनंत loop का AI संस्करण है, और यह आपको प्रति पुनरावृत्ति bill करता है।
- **tools model के लिए डिज़ाइन करें, अपने API के लिए नहीं।** स्पष्ट विवरणों और सहायक त्रुटि messages के साथ कम, उच्च-स्तरीय tools हर endpoint पर एक पतले wrapper को हराते हैं। [टूल उपयोग](../टूल-उपयोग/) देखें।
- **त्रुटियों को अवलोकनों के रूप में लौटाएँ।** एक model जो “SKU नहीं मिला; क्या आपका मतलब WID-4401 था?” देखता है पुनर्प्राप्त हो सकता है। एक exception जो run रद्द करता है नहीं हो सकता।
- **side effects को gate करें।** हर tool को केवल-पढ़ने या side-effect वाले के रूप में वर्गीकृत करें। credentials पर [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) लागू करें, कोड को एक [सैंडबॉक्स](../सैंडबॉक्स/) में चलाएँ, और अपरिवर्तनीय कार्रवाइयों को [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/) स्वीकृति के ज़रिए route करें।
- **tool output को अविश्वसनीय input मानें।** agent जो web पृष्ठ या email पढ़ता है उसमें निर्देश हो सकते हैं। [गार्डरेल](../गार्डरेल/) को model के बाहर रखें, जहाँ text उन्हें उनके काम से बात करके नहीं हटा सकता।
- **context window प्रबंधित करें।** लंबे runs पर पुराने tool परिणामों का सारांश दें या हटाएँ ([कॉन्टेक्स्ट विंडो प्रबंधन](../कॉन्टेक्स्ट-विंडो-प्रबंधन/) देखें)।
- **पूरी transcript log करें।** हर prompt, tool call, और परिणाम एक run id के साथ संग्रहीत करें। [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) परिपाटियाँ अच्छी तरह काम करती हैं; आपको मूल्यांकन और घटना समीक्षा के लिए उनकी ज़रूरत होगी।
- **वास्तविक कार्यों पर मूल्यांकन करें।** ज्ञात परिणामों के साथ प्रतिनिधि कार्यों का एक समूह बनाएँ और model और prompt बदलावों में सफलता दर, चरण, और प्रति कार्य लागत ट्रैक करें। जब परिणाम machine-जाँचने योग्य नहीं तब [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/) मदद करता है।
- **रुकने की शर्त को जाँचने योग्य बनाएँ।** “जब परीक्षण पास हों तब समाप्त” “जब आपको लगे कि समाप्त है तब समाप्त” से कहीं बेहतर है। जब दूसरी नज़र वास्तविक त्रुटियाँ पकड़ती है तब [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/) या एक [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/) चरण के साथ जोड़ें।

## ज्ञात उपयोग

- कोडिंग agents जैसे Claude Code, GitHub Copilot का agent mode, और अनुसंधान प्रणाली SWE-agent इस loop को file, shell, और परीक्षण tools पर चलाते हैं।
- ओपनएआई और गूगल के “deep research” products उद्धृत reports उत्पन्न करने के लिए लंबे search-और-पढ़ो loops चलाते हैं।
- एजेंट frameworks, LangGraph, LlamaIndex, OpenAI Agents SDK, और Claude Agent SDK सहित, इस loop को अपने मुख्य abstraction के रूप में ship करते हैं।
- शुरुआती open-source प्रयोग जैसे AutoGPT और BabyAGI ने 2023 में पूरी तरह स्वायत्त loops को लोकप्रिय बनाया और यह भी प्रदर्शित किया कि बिना budget वाले agents कितनी आसानी से भटकते हैं।

## संबंधित पैटर्न

- [ReAct](../react/): agent loop के लिए एक विशिष्ट prompting प्रारूप जो लिखित तर्क को कार्रवाइयों के साथ बुनता है।
- [टूल उपयोग](../टूल-उपयोग/): वह तंत्र जिससे agent कार्य करता है; एक agent एक loop में tool use है जिसमें model चुनता है कि कब रुकना है।
- [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/): निर्माण खंड, tools, retrieval, और memory के साथ एक model, एक बार call किया गया।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): एक workflow जहाँ एक model उप-कार्यों की योजना बनाता है और उन्हें सौंपता है; अक्सर workers स्वयं agents होते हैं।
- [प्रॉम्प्ट चेनिंग](../प्रॉम्प्ट-चेनिंग/): निश्चित-पथ विकल्प जिसे तब पसंद करें जब आप चरण जानते हों।
- [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/): जोखिम भरी कार्रवाइयों के लिए स्वीकृति gate।
- [गार्डरेल](../गार्डरेल/): input, output, और कार्रवाई जाँचें जो model के बाहर बैठती हैं।
- [एजेंट मेमोरी](../एजेंट-मेमोरी/): agent एक context window या एक run से आगे क्या रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic, 2024। यहाँ उपयोग workflow बनाम agent भेद। <https://www.anthropic.com/research/building-effective-agents>
- Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, और Yuan Cao, “ReAct: Synergizing Reasoning and Acting in Language Models”, ICLR 2023। <https://arxiv.org/abs/2210.03629>
- Stuart Russell और Peter Norvig, *Artificial Intelligence: A Modern Approach*, चौथा संस्करण, Pearson, 2020। अध्याय 2, “Intelligent Agents”, perceive-act loop को परिभाषित करता है।
- Lilian Weng, “LLM Powered Autonomous Agents”, 2023। योजना, memory, और tool use का एक व्यापक रूप से उद्धृत सर्वेक्षण। <https://lilianweng.github.io/posts/2023-06-23-agent/>
- Lei Wang और सहयोगी, “A Survey on Large Language Model based Autonomous Agents”, *Frontiers of Computer Science*, 2024। <https://arxiv.org/abs/2308.11432>
- John Yang, Carlos E. Jimenez, और सहयोगी, “SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering”, NeurIPS 2024। दिखाता है कि tool डिज़ाइन कितना मायने रखता है। <https://arxiv.org/abs/2405.15793>
- Anthropic, “Effective context engineering for AI agents”, 2025। <https://www.anthropic.com/research/effective-context-engineering-for-ai-agents>
- OWASP, “Top 10 for Large Language Model Applications”। prompt injection और अत्यधिक agency कवर करता है। <https://genai.owasp.org/llm-top-10/>
- Wikipedia, “Intelligent agent”। <https://en.wikipedia.org/wiki/Intelligent_agent>
